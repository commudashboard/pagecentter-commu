import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import type { AllowedImageExtension } from "@/lib/security/upload-constants";
import { resolveContainedUploadPath } from "@/lib/storage/local";

export const dynamic = "force-dynamic";

const MIME_BY_EXTENSION: Record<AllowedImageExtension, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;
  const env = getEnv();
  const resolved = resolveContainedUploadPath(env.LOCAL_UPLOAD_DIR, filename);

  if (!resolved.ok) {
    return NextResponse.json(
      { error: "ชื่อไฟล์ไม่ถูกต้อง" },
      { status: 400 },
    );
  }

  try {
    const stat = await fs.lstat(resolved.filePath);
    if (!stat.isFile()) {
      return NextResponse.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 404 });
    }

    const fileBytes = await fs.readFile(resolved.filePath);
    const contentType = MIME_BY_EXTENSION[resolved.ext];

    return new NextResponse(new Uint8Array(fileBytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(fileBytes.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return NextResponse.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 404 });
    }
    console.error("Failed to serve uploaded image:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอ่านไฟล์รูปภาพได้" },
      { status: 500 },
    );
  }
}
