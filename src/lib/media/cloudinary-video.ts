const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const LOCAL_VIDEO_PATH_RE =
  /^\/(?:videos|api\/uploads)\/[A-Za-z0-9][A-Za-z0-9._/-]*\.(?:mp4|webm)$/i;
const CLOUDINARY_VIDEO_PATH_RE = /^\/([A-Za-z0-9_-]+)\/video\/upload\/(.+)$/;
const SIGNED_SEGMENT_RE = /^s--[A-Za-z0-9_-]+--(?:\/|$)/;
const VIDEO_EXTENSION_RE = /\.(?:mp4|mov|webm|m4v|ogv)$/i;
const MOV_EXTENSION_RE = /\.mov$/i;
const VERSION_SEGMENT_RE = /^v\d+$/;
const TRANSFORM_TOKEN_RE = /^[a-z]{1,3}_[^,/]+$/;
const ALLOWED_IMAGE_FORMAT_TOKENS = new Set([
  "f_auto",
  "f_jpg",
  "f_jpeg",
  "f_webp",
  "f_avif",
  "f_png",
]);

interface ParsedCloudinaryVideo {
  url: URL;
  cloudName: string;
  rest: string;
  isSigned: boolean;
}

function hasPathTraversal(pathname: string): boolean {
  return (
    pathname.includes("\\") ||
    pathname.includes("//") ||
    pathname.split("/").some((segment) => segment === "..")
  );
}

function parseCloudinaryVideoUrl(raw: string): ParsedCloudinaryVideo | null {
  if (CONTROL_CHARS_RE.test(raw)) {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith("https://")) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.hostname.toLowerCase() !== "res.cloudinary.com" ||
    parsed.username.length > 0 ||
    parsed.password.length > 0 ||
    parsed.port.length > 0
  ) {
    return null;
  }

  if (hasPathTraversal(parsed.pathname)) {
    return null;
  }

  const match = CLOUDINARY_VIDEO_PATH_RE.exec(parsed.pathname);
  if (!match) {
    return null;
  }

  const cloudName = match[1];
  const rest = match[2];
  if (!rest || rest.trim().length === 0) {
    return null;
  }

  return {
    url: parsed,
    cloudName,
    rest,
    isSigned: SIGNED_SEGMENT_RE.test(rest),
  };
}

function parseLeadingTransformSegment(rest: string): {
  isTransform: boolean;
  tokens: string[];
  remainder: string;
} {
  const slashIndex = rest.indexOf("/");
  if (slashIndex === -1) {
    return { isTransform: false, tokens: [], remainder: rest };
  }

  const firstSegment = rest.slice(0, slashIndex);
  const remainder = rest.slice(slashIndex + 1);
  if (
    !firstSegment ||
    !remainder ||
    VERSION_SEGMENT_RE.test(firstSegment) ||
    firstSegment.includes(".")
  ) {
    return { isTransform: false, tokens: [], remainder: rest };
  }

  const tokens = firstSegment
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token.length > 0);

  if (tokens.length === 0 || !tokens.every((token) => TRANSFORM_TOKEN_RE.test(token))) {
    return { isTransform: false, tokens: [], remainder: rest };
  }

  return { isTransform: true, tokens, remainder };
}

function tokensHavePrefix(tokens: readonly string[], prefix: string): boolean {
  return tokens.some((token) => token.startsWith(prefix));
}

function replaceLastSegmentExtension(
  pathPart: string,
  pattern: RegExp,
  replacement: string,
  appendIfMissing: boolean,
): string {
  const slashIndex = pathPart.lastIndexOf("/");
  const dir = slashIndex === -1 ? "" : pathPart.slice(0, slashIndex + 1);
  const file = slashIndex === -1 ? pathPart : pathPart.slice(slashIndex + 1);

  if (pattern.test(file)) {
    return `${dir}${file.replace(pattern, replacement)}`;
  }

  if (appendIfMissing && !file.includes(".")) {
    return `${dir}${file}${replacement}`;
  }

  return pathPart;
}

/**
 * Validates an optional Featured Video URL:
 * - Empty string is valid (represents no configured video)
 * - Accepts HTTPS Cloudinary video URLs (`https://res.cloudinary.com/<cloud>/video/upload/...`)
 * - Accepts Stage-2 local Docker video paths (`/videos/...` or `/api/uploads/...` ending in `.mp4`/`.webm`)
 */
export function isAllowedFeaturedVideoUrl(raw: string): boolean {
  if (CONTROL_CHARS_RE.test(raw)) {
    return false;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return true;
  }

  if (trimmed.startsWith("/")) {
    if (hasPathTraversal(trimmed)) {
      return false;
    }
    return LOCAL_VIDEO_PATH_RE.test(trimmed);
  }

  return parseCloudinaryVideoUrl(trimmed) !== null;
}

/**
 * Returns true only when the URL is non-empty and passes the strict Featured Video allowlist.
 */
export function hasConfiguredFeaturedVideoUrl(raw: string): boolean {
  return raw.trim().length > 0 && isAllowedFeaturedVideoUrl(raw);
}

/**
 * Normalizes an unsigned Cloudinary video URL for fast cross-browser HTML5 playback:
 * injects `f_auto,q_auto` (when not already present), converts `.mov` to `.mp4`,
 * and strips Cloudinary's `_a` analytics query parameter. Signed URLs and local paths
 * are returned intact.
 */
export function buildCloudinaryPlaybackUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const parsed = parseCloudinaryVideoUrl(trimmed);
  if (!parsed || parsed.isSigned) {
    return trimmed;
  }

  const leading = parseLeadingTransformSegment(parsed.rest);
  const missingTokens: string[] = [];
  if (!leading.isTransform || !tokensHavePrefix(leading.tokens, "f_")) {
    missingTokens.push("f_auto");
  }
  if (!leading.isTransform || !tokensHavePrefix(leading.tokens, "q_")) {
    missingTokens.push("q_auto");
  }

  const transformedRest =
    missingTokens.length > 0
      ? `${missingTokens.join(",")}/${parsed.rest}`
      : parsed.rest;

  const normalizedRest = replaceLastSegmentExtension(
    transformedRest,
    MOV_EXTENSION_RE,
    ".mp4",
    false,
  );

  const output = new URL(parsed.url.toString());
  output.pathname = `/${parsed.cloudName}/video/upload/${normalizedRest}`;
  output.searchParams.delete("_a");
  return output.toString();
}

/**
 * Derives an automatic frame-0 JPEG start-frame poster URL (`so_0,f_auto,q_auto`)
 * for unsigned Cloudinary video URLs. Returns undefined for signed URLs or local paths.
 */
export function buildCloudinaryPosterUrl(rawUrl: string): string | undefined {
  const parsed = parseCloudinaryVideoUrl(rawUrl);
  if (!parsed || parsed.isSigned) {
    return undefined;
  }

  const leading = parseLeadingTransformSegment(parsed.rest);
  let transformedRest: string;

  if (leading.isTransform) {
    const hasVideoFormatToken = leading.tokens.some(
      (token) =>
        token.startsWith("f_") && !ALLOWED_IMAGE_FORMAT_TOKENS.has(token),
    );

    if (hasVideoFormatToken) {
      const sanitized = leading.tokens.filter(
        (token) =>
          !token.startsWith("f_") || ALLOWED_IMAGE_FORMAT_TOKENS.has(token),
      );
      const merged: string[] = [];
      if (!tokensHavePrefix(sanitized, "so_")) {
        merged.push("so_0");
      }
      if (!tokensHavePrefix(sanitized, "f_")) {
        merged.push("f_auto");
      }
      if (!tokensHavePrefix(sanitized, "q_")) {
        merged.push("q_auto");
      }
      merged.push(...sanitized);
      transformedRest = `${merged.join(",")}/${leading.remainder}`;
    } else {
      const posterTokens: string[] = [];
      if (!tokensHavePrefix(leading.tokens, "so_")) {
        posterTokens.push("so_0");
      }
      if (!tokensHavePrefix(leading.tokens, "f_")) {
        posterTokens.push("f_auto");
      }
      if (!tokensHavePrefix(leading.tokens, "q_")) {
        posterTokens.push("q_auto");
      }
      transformedRest =
        posterTokens.length > 0
          ? `${posterTokens.join(",")}/${parsed.rest}`
          : parsed.rest;
    }
  } else {
    transformedRest = `so_0,f_auto,q_auto/${parsed.rest}`;
  }

  const posterRest = replaceLastSegmentExtension(
    transformedRest,
    VIDEO_EXTENSION_RE,
    ".jpg",
    true,
  );

  return `https://res.cloudinary.com/${parsed.cloudName}/video/upload/${posterRest}`;
}
