import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { GET } from "@/app/api/uploads/[filename]/route";

describe("GET /api/uploads/[filename]", () => {
  const originalEnv = { ...process.env };
  let tempUploadDir = "";

  beforeEach(async () => {
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-uploads-route-"));
    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
      STORAGE_DRIVER: "local",
      LOCAL_UPLOAD_DIR: tempUploadDir,
    };
  });

  afterEach(async () => {
    process.env = { ...originalEnv };
    if (tempUploadDir) {
      await fs.rm(tempUploadDir, { recursive: true, force: true });
    }
  });

  test("rejects traversal, non-UUID names, and disallowed extensions with 400", async () => {
    const badFilenames = [
      "../package.json",
      "..%2F.env",
      "..\\.env",
      "evil.svg",
      "not-a-uuid.jpg",
      "550E8400-E29B-41D4-A716-446655440000.png",
      "550e8400-e29b-41d4-a716-446655440000.html",
    ];

    for (const filename of badFilenames) {
      const response = await GET(
        new Request(`http://localhost:3000/api/uploads/${filename}`),
        { params: Promise.resolve({ filename }) },
      );
      expect(response.status, `Expected 400 for ${filename}`).toBe(400);
    }
  });

  test("returns 404 when valid UUID image file does not exist", async () => {
    const filename = "550e8400-e29b-41d4-a716-446655440000.png";
    const response = await GET(
      new Request(`http://localhost:3000/api/uploads/${filename}`),
      { params: Promise.resolve({ filename }) },
    );

    expect(response.status).toBe(404);
  });

  test("serves valid <uuid>.png with image/png, nosniff, and immutable cache headers", async () => {
    const filename = "550e8400-e29b-41d4-a716-446655440000.png";
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x11, 0x22,
    ]);
    await fs.writeFile(path.join(tempUploadDir, filename), pngBytes);

    const response = await GET(
      new Request(`http://localhost:3000/api/uploads/${filename}`),
      { params: Promise.resolve({ filename }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=31536000, immutable",
    );

    const body = Buffer.from(await response.arrayBuffer());
    expect(body.equals(pngBytes)).toBe(true);
  });

  test("serves valid .jpg and .webp files with exact MIME types from extension allowlist", async () => {
    const jpgName = "11111111-1111-1111-1111-111111111111.jpg";
    const webpName = "22222222-2222-2222-2222-222222222222.webp";
    await fs.writeFile(
      path.join(tempUploadDir, jpgName),
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    );
    await fs.writeFile(
      path.join(tempUploadDir, webpName),
      Buffer.from("RIFF1234WEBP"),
    );

    const jpgRes = await GET(
      new Request(`http://localhost:3000/api/uploads/${jpgName}`),
      { params: Promise.resolve({ filename: jpgName }) },
    );
    expect(jpgRes.status).toBe(200);
    expect(jpgRes.headers.get("Content-Type")).toBe("image/jpeg");
    expect(jpgRes.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const webpRes = await GET(
      new Request(`http://localhost:3000/api/uploads/${webpName}`),
      { params: Promise.resolve({ filename: webpName }) },
    );
    expect(webpRes.status).toBe(200);
    expect(webpRes.headers.get("Content-Type")).toBe("image/webp");
    expect(webpRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
