import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  isPrismaTableMissingError,
  TEAM_MEMBER_TABLE_MISSING_MESSAGE,
} from "@/lib/db-errors";
import {
  adminJson,
  normalizeRouteId,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { MAX_UPLOAD_BYTES, validateImageUpload } from "@/lib/security/upload";
import {
  updateTeamMemberFormSchema,
  updateTeamMemberJsonSchema,
} from "@/lib/security/validation";
import {
  getStorageAdapter,
  type StorageAdapter,
  type StorageUploadResult,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

function extractOptionalUploadedBlob(formData: FormData): Blob | null {
  const entry = formData.get("file");
  if (!(entry instanceof Blob)) {
    return null;
  }

  const name =
    "name" in entry && typeof entry.name === "string" ? entry.name : "";
  if (entry.size === 0 && name.trim().length === 0) {
    return null;
  }

  return entry;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { id: rawId } = await context.params;
  const id = normalizeRouteId(rawId);
  if (!id) {
    return adminJson({ error: "รหัสสมาชิกทีมไม่ถูกต้อง" }, 400);
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  let updatePayload: {
    name?: string;
    role?: string;
    department?: string | null;
    bio?: string | null;
    isVisible?: boolean;
    sortOrder?: number;
  };
  let removePhoto = false;
  let fileBlob: Blob | null = null;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return adminJson(
        { error: "รูปแบบข้อมูล multipart/form-data ไม่ถูกต้อง" },
        400,
      );
    }

    const rawFields: Record<string, unknown> = {};
    for (const key of [
      "name",
      "role",
      "department",
      "bio",
      "isVisible",
      "removePhoto",
    ] as const) {
      if (formData.has(key)) {
        rawFields[key] = formData.get(key) ?? "";
      }
    }

    const parsed = updateTeamMemberFormSchema.safeParse(rawFields);
    if (!parsed.success) {
      return zodValidationError(parsed.error, "ข้อมูลสมาชิกทีมไม่ถูกต้อง");
    }

    fileBlob = extractOptionalUploadedBlob(formData);
    removePhoto = parsed.data.removePhoto === true;

    const { removePhoto: _ignoredRemovePhoto, ...metaFields } = parsed.data;
    void _ignoredRemovePhoto;
    updatePayload = metaFields;

    if (
      Object.keys(updatePayload).length === 0 &&
      !fileBlob &&
      !removePhoto
    ) {
      return adminJson(
        { error: "ต้องระบุข้อมูลอย่างน้อย 1 รายการสำหรับอัปเดต" },
        400,
      );
    }
  } else {
    const body = await parseJsonBody(request);
    if (!body.ok) {
      return body.response;
    }

    const parsed = updateTeamMemberJsonSchema.safeParse(body.data);
    if (!parsed.success) {
      return zodValidationError(parsed.error, "ข้อมูลสมาชิกทีมไม่ถูกต้อง");
    }

    removePhoto = parsed.data.removePhoto === true;
    const { removePhoto: _ignoredRemovePhoto, ...metaFields } = parsed.data;
    void _ignoredRemovePhoto;
    updatePayload = metaFields;
  }

  let existing;
  try {
    existing = await prisma.teamMember.findUnique({ where: { id } });
  } catch (error) {
    if (isPrismaTableMissingError(error)) {
      return adminJson({ error: TEAM_MEMBER_TABLE_MISSING_MESSAGE }, 503);
    }
    console.error("Failed to look up team member:", error);
    return adminJson(
      { error: "ไม่สามารถตรวจสอบข้อมูลสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }

  if (!existing) {
    return adminJson({ error: "ไม่พบข้อมูลสมาชิกทีมที่ต้องการ" }, 404);
  }

  let storage: StorageAdapter | null = null;
  let uploaded: StorageUploadResult | null = null;

  if (fileBlob) {
    if (fileBlob.size > MAX_UPLOAD_BYTES) {
      return adminJson({ error: "ไฟล์รูปภาพต้องมีขนาดไม่เกิน 4 MB" }, 413);
    }

    const buffer = Buffer.from(await fileBlob.arrayBuffer());
    const imageCheck = validateImageUpload(buffer);
    if (!imageCheck.ok) {
      const status = imageCheck.code === "TOO_LARGE" ? 413 : 400;
      return adminJson({ error: imageCheck.message }, status);
    }

    try {
      storage = getStorageAdapter();
      uploaded = await storage.upload(buffer, {
        mimeType: imageCheck.mimeType,
        ext: imageCheck.ext,
      });
    } catch (error) {
      console.error("Failed to upload replacement member portrait:", error);
      return adminJson(
        { error: "ไม่สามารถอัปโหลดรูปภาพใหม่ได้ กรุณาลองใหม่อีกครั้ง" },
        500,
      );
    }
  }

  const nextData: {
    name?: string;
    role?: string;
    department?: string | null;
    bio?: string | null;
    isVisible?: boolean;
    sortOrder?: number;
    imageUrl?: string | null;
    storageKey?: string | null;
  } = { ...updatePayload };

  if (uploaded) {
    nextData.imageUrl = uploaded.url;
    nextData.storageKey = uploaded.storageKey;
  } else if (removePhoto) {
    nextData.imageUrl = null;
    nextData.storageKey = null;
  }

  let member;
  try {
    member = await prisma.teamMember.update({
      where: { id },
      data: nextData,
    });
  } catch (error) {
    // Roll back the newly uploaded replacement photo if DB persistence fails.
    if (uploaded && storage) {
      try {
        await storage.delete(uploaded.storageKey);
      } catch {
        // Best-effort cleanup
      }
    }

    if (isPrismaTableMissingError(error)) {
      return adminJson({ error: TEAM_MEMBER_TABLE_MISSING_MESSAGE }, 503);
    }

    console.error("Failed to update team member:", error);
    return adminJson(
      { error: "ไม่สามารถบันทึกการแก้ไขสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }

  // Delete the previous storage object ONLY AFTER the DB update succeeds.
  const shouldDeleteOldPhoto = Boolean(
    existing.storageKey &&
      (uploaded || removePhoto) &&
      existing.storageKey !== uploaded?.storageKey,
  );
  if (shouldDeleteOldPhoto && existing.storageKey) {
    try {
      await (storage ?? getStorageAdapter()).delete(existing.storageKey);
    } catch (error) {
      console.error("Failed to delete old member portrait object:", error);
    }
  }

  return adminJson({ member }, 200);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { id: rawId } = await context.params;
  const id = normalizeRouteId(rawId);
  if (!id) {
    return adminJson({ error: "รหัสสมาชิกทีมไม่ถูกต้อง" }, 400);
  }

  try {
    const existing = await prisma.teamMember.findUnique({ where: { id } });
    if (!existing) {
      return adminJson({ error: "ไม่พบข้อมูลสมาชิกทีมที่ต้องการ" }, 404);
    }

    await prisma.teamMember.delete({ where: { id } });

    if (existing.storageKey) {
      try {
        await getStorageAdapter().delete(existing.storageKey);
      } catch (error) {
        console.error("Failed to delete team member storage object:", error);
      }
    }

    return adminJson({ ok: true, id }, 200);
  } catch (error) {
    if (isPrismaTableMissingError(error)) {
      return adminJson({ error: TEAM_MEMBER_TABLE_MISSING_MESSAGE }, 503);
    }
    console.error("Failed to delete team member:", error);
    return adminJson(
      { error: "ไม่สามารถลบข้อมูลสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }
}
