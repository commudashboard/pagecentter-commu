import { describe, expect, test } from "vitest";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/security/upload-constants";
import {
  ALLOWED_IMAGE_MIME_TYPES as REEXPORTED_MIMES,
  MAX_UPLOAD_BYTES as REEXPORTED_MAX,
  validateImageUpload,
} from "@/lib/security/upload";

describe("upload security & magic-byte validation", () => {
  test("exports 4 MB upload limit and safe raster MIME allowlist", () => {
    expect(MAX_UPLOAD_BYTES).toBe(4 * 1024 * 1024);
    expect(REEXPORTED_MAX).toBe(MAX_UPLOAD_BYTES);
    expect(ALLOWED_IMAGE_MIME_TYPES).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(REEXPORTED_MIMES).toEqual(ALLOWED_IMAGE_MIME_TYPES);
  });

  test("accepts valid JPEG (FF D8 FF), PNG (89 50 4E 47 0D 0A 1A 0A), and WebP (RIFF....WEBP) <= 4 MB", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const webp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(validateImageUpload(jpeg)).toEqual({
      ok: true,
      mimeType: "image/jpeg",
      ext: "jpg",
    });
    expect(validateImageUpload(png)).toEqual({
      ok: true,
      mimeType: "image/png",
      ext: "png",
    });
    expect(validateImageUpload(webp)).toEqual({
      ok: true,
      mimeType: "image/webp",
      ext: "webp",
    });

    const exactLimitPng = Buffer.alloc(MAX_UPLOAD_BYTES);
    png.copy(exactLimitPng, 0);
    expect(validateImageUpload(exactLimitPng)).toEqual({
      ok: true,
      mimeType: "image/png",
      ext: "png",
    });
  });

  test("rejects SVG, HTML/script, empty buffer, and non-WebP RIFF payloads", () => {
    const svgPayload = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      "utf8",
    );
    const svgWithLeadingSpace = Buffer.from(
      '  <?xml version="1.0"?><svg onload="alert(1)"/>',
      "utf8",
    );
    const htmlPayload = Buffer.from(
      "<!DOCTYPE html><html><script>alert(1)</script></html>",
      "utf8",
    );
    const wavRiff = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);

    for (const payload of [
      svgPayload,
      svgWithLeadingSpace,
      htmlPayload,
      wavRiff,
      Buffer.alloc(0),
    ]) {
      const result = validateImageUpload(payload);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("INVALID_TYPE");
      }
    }
  });

  test("rejects buffers exceeding 4 * 1024 * 1024 bytes with TOO_LARGE", () => {
    const oversizedZero = Buffer.alloc(MAX_UPLOAD_BYTES + 1);
    const oversizedPng = Buffer.alloc(MAX_UPLOAD_BYTES + 1);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(
      oversizedPng,
      0,
    );

    for (const buf of [oversizedZero, oversizedPng]) {
      const result = validateImageUpload(buf);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("TOO_LARGE");
      }
    }
  });
});
