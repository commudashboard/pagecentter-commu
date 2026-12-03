import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { adminJson, zodValidationError } from "@/lib/http/admin-api";
import { MAX_UPLOAD_BYTES, validateImageUpload } from "@/lib/security/upload";
import { createShowcaseMetaSchema } from "@/lib/security/validation";
import {
  getStorageAdapter,
  type StorageAdapter,
  type StorageUploadResult,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const items = await prisma.showcaseItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return adminJson({ items }, 200);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return adminJson(
      { error: "รูปแบบข้อมูล multipart/form-data ไม่ถูกต้อง" },
      400,
    );
  }

  const metaParsed = createShowcaseMetaSchema.safeParse({
    title: formData.get("title") ?? undefined,
    caption: formData.get("caption") ?? undefined,
    category: formData.get("category") ?? undefined,
    isVisible: formData.get("isVisible") ?? undefined,
  });
  if (!metaParsed.success) {
    return zodValidationError(metaParsed.error, "ข้อมูลผลงานไม่ถูกต้อง");
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof Blob)) {
    return adminJson({ error: "กรุณาเลือกไฟล์รูปภาพที่ต้องการอัปโหลด" }, 400);
  }

  if (fileEntry.size > MAX_UPLOAD_BYTES) {
    return adminJson({ error: "ไฟล์รูปภาพต้องมีขนาดไม่เกิน 4 MB" }, 413);
  }

  const buffer = Buffer.from(await fileEntry.arrayBuffer());
  const imageCheck = validateImageUpload(buffer);
  if (!imageCheck.ok) {
    const status = imageCheck.code === "TOO_LARGE" ? 413 : 400;
    return adminJson({ error: imageCheck.message }, status);
  }

  let storage: StorageAdapter;
  let uploaded: StorageUploadResult;
  try {
    storage = getStorageAdapter();
    uploaded = await storage.upload(buffer, {
      mimeType: imageCheck.mimeType,
      ext: imageCheck.ext,
    });
  } catch (error) {
    console.error("Failed to upload showcase image:", error);
    return adminJson(
      { error: "ไม่สามารถอัปโหลดไฟล์รูปภาพได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }

  try {
    const agg = await prisma.showcaseItem.aggregate({
      _max: { sortOrder: true },
    });
    const nextSortOrder = (agg._max.sortOrder ?? 0) + 1;

    const item = await prisma.showcaseItem.create({
      data: {
        title: metaParsed.data.title,
        caption: metaParsed.data.caption,
        category: metaParsed.data.category,
        imageUrl: uploaded.url,
        storageKey: uploaded.storageKey,
        sortOrder: nextSortOrder,
        isVisible: metaParsed.data.isVisible,
      },
    });

    return adminJson({ item }, 201);
  } catch (error) {
    // Compensating cleanup so failed DB inserts never leave orphaned files.
    try {
      await storage.delete(uploaded.storageKey);
    } catch {
      // Best-effort cleanup
    }
    console.error("Failed to create showcase item:", error);
    return adminJson(
      { error: "ไม่สามารถบันทึกข้อมูลผลงานได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }
}
