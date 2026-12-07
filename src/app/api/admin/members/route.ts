import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  isPrismaTableMissingError,
  TEAM_MEMBER_TABLE_MISSING_MESSAGE,
} from "@/lib/db-errors";
import {
  adminJson,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { MAX_UPLOAD_BYTES, validateImageUpload } from "@/lib/security/upload";
import { createTeamMemberMetaSchema } from "@/lib/security/validation";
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

  // Browsers submit an empty unnamed File when a file input is left blank.
  const name =
    "name" in entry && typeof entry.name === "string" ? entry.name : "";
  if (entry.size === 0 && name.trim().length === 0) {
    return null;
  }

  return entry;
}

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  try {
    const members = await prisma.teamMember.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return adminJson({ members }, 200);
  } catch (error) {
    if (isPrismaTableMissingError(error)) {
      return adminJson({ error: TEAM_MEMBER_TABLE_MISSING_MESSAGE }, 503);
    }
    console.error("Failed to list team members:", error);
    return adminJson(
      { error: "ไม่สามารถโหลดรายชื่อสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  let rawMeta: Record<string, unknown>;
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

    rawMeta = {
      name: formData.get("name") ?? undefined,
      role: formData.get("role") ?? undefined,
      department: formData.has("department")
        ? (formData.get("department") ?? "")
        : undefined,
      bio: formData.has("bio") ? (formData.get("bio") ?? "") : undefined,
      isVisible: formData.get("isVisible") ?? undefined,
    };
    fileBlob = extractOptionalUploadedBlob(formData);
  } else {
    const body = await parseJsonBody(request);
    if (!body.ok) {
      return body.response;
    }
    rawMeta =
      typeof body.data === "object" && body.data !== null
        ? (body.data as Record<string, unknown>)
        : {};
  }

  const metaParsed = createTeamMemberMetaSchema.safeParse(rawMeta);
  if (!metaParsed.success) {
    return zodValidationError(metaParsed.error, "ข้อมูลสมาชิกทีมไม่ถูกต้อง");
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
      console.error("Failed to upload team member portrait:", error);
      return adminJson(
        { error: "ไม่สามารถอัปโหลดรูปภาพสมาชิกได้ กรุณาลองใหม่อีกครั้ง" },
        500,
      );
    }
  }

  try {
    const agg = await prisma.teamMember.aggregate({
      _max: { sortOrder: true },
    });
    const nextSortOrder = (agg._max.sortOrder ?? 0) + 1;

    const member = await prisma.teamMember.create({
      data: {
        name: metaParsed.data.name,
        role: metaParsed.data.role,
        department: metaParsed.data.department,
        bio: metaParsed.data.bio,
        imageUrl: uploaded?.url ?? null,
        storageKey: uploaded?.storageKey ?? null,
        sortOrder: nextSortOrder,
        isVisible: metaParsed.data.isVisible,
      },
    });

    return adminJson({ member }, 201);
  } catch (error) {
    // Compensating cleanup so failed DB inserts never leave orphaned files.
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

    console.error("Failed to create team member:", error);
    return adminJson(
      { error: "ไม่สามารถบันทึกข้อมูลสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }
}
