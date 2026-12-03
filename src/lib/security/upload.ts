import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageExtension,
  type AllowedImageMimeType,
} from "./upload-constants";

export {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageExtension,
  type AllowedImageMimeType,
};

export type ImageValidationResult =
  | {
      ok: true;
      mimeType: AllowedImageMimeType;
      ext: AllowedImageExtension;
    }
  | {
      ok: false;
      code: "TOO_LARGE" | "INVALID_TYPE";
      message: string;
    };

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function isJpeg(buffer: Buffer): boolean {
  return (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  );
}

function isPng(buffer: Buffer): boolean {
  return (
    buffer.length >= PNG_MAGIC.length &&
    PNG_MAGIC.every((byte, idx) => buffer[idx] === byte)
  );
}

function isWebp(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

/**
 * Enforces the 4 MB size ceiling and inspects binary magic bytes to allow only
 * JPEG, PNG, and WebP images regardless of client-supplied filename or MIME.
 */
export function validateImageUpload(buffer: Buffer): ImageValidationResult {
  // Check size first so oversized payloads fail immediately without content parsing.
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      code: "TOO_LARGE",
      message: "ไฟล์รูปภาพต้องมีขนาดไม่เกิน 4 MB",
    };
  }

  if (isJpeg(buffer)) {
    return { ok: true, mimeType: "image/jpeg", ext: "jpg" };
  }

  if (isPng(buffer)) {
    return { ok: true, mimeType: "image/png", ext: "png" };
  }

  if (isWebp(buffer)) {
    return { ok: true, mimeType: "image/webp", ext: "webp" };
  }

  return {
    ok: false,
    code: "INVALID_TYPE",
    message: "รองรับเฉพาะไฟล์ภาพ JPG, PNG หรือ WebP เท่านั้น",
  };
}
