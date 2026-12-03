import { getEnv } from "@/lib/env";

export type SameOriginResult = { ok: true } | { ok: false; reason: string };

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function parseHttpOrigin(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "null") {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();
  const env = getEnv();

  if (env.APP_ORIGIN) {
    const configuredOrigin = parseHttpOrigin(env.APP_ORIGIN);
    if (configuredOrigin) {
      allowed.add(configuredOrigin);
    }
  }

  const forwardedProtoRaw = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const urlProto = parseHttpOrigin(request.url)?.startsWith("https://")
    ? "https"
    : "http";
  const proto =
    forwardedProtoRaw === "http" || forwardedProtoRaw === "https"
      ? forwardedProtoRaw
      : urlProto;

  let hasExplicitHostHeader = false;

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  if (forwardedHost) {
    hasExplicitHostHeader = true;
    const origin = parseHttpOrigin(`${proto}://${forwardedHost}`);
    if (origin) {
      allowed.add(origin);
    }
  }

  const host = request.headers.get("host")?.trim();
  if (host) {
    hasExplicitHostHeader = true;
    const origin = parseHttpOrigin(`${proto}://${host}`);
    if (origin) {
      allowed.add(origin);
    }
  }

  if (!hasExplicitHostHeader) {
    const requestUrlOrigin = parseHttpOrigin(request.url);
    if (requestUrlOrigin) {
      allowed.add(requestUrlOrigin);
    }
  }

  return allowed;
}

/**
 * Validates request `Origin` (or fallback `Referer` origin) against allowed
 * host/proxy headers and configured `APP_ORIGIN` to block cross-site CSRF.
 */
export function assertSameOrigin(request: Request): SameOriginResult {
  const allowedOrigins = getAllowedOrigins(request);
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const isSafeMethod = SAFE_METHODS.has(request.method.toUpperCase());

  if (originHeader !== null) {
    const candidateOrigin = parseHttpOrigin(originHeader);
    if (!candidateOrigin) {
      return { ok: false, reason: "Invalid Origin header" };
    }
    if (!allowedOrigins.has(candidateOrigin)) {
      return { ok: false, reason: "Origin mismatch" };
    }
    return { ok: true };
  }

  if (refererHeader !== null) {
    const candidateOrigin = parseHttpOrigin(refererHeader);
    if (!candidateOrigin) {
      return { ok: false, reason: "Invalid Referer header" };
    }
    if (!allowedOrigins.has(candidateOrigin)) {
      return { ok: false, reason: "Referer origin mismatch" };
    }
    return { ok: true };
  }

  if (isSafeMethod) {
    return { ok: true };
  }

  return { ok: false, reason: "Missing Origin or Referer header" };
}
