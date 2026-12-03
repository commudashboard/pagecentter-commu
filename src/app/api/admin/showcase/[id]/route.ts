import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  adminJson,
  normalizeRouteId,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { updateShowcaseSchema } from "@/lib/security/validation";
import { getStorageAdapter } from "@/lib/storage";

export const dynamic = "force-dynamic";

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
    return adminJson({ error: "รหัสผลงานไม่ถูกต้อง" }, 400);
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = updateShowcaseSchema.safeParse(body.data);
  if (!parsed.success) {
    return zodValidationError(parsed.error, "ข้อมูลผลงานไม่ถูกต้อง");
  }

  const existing = await prisma.showcaseItem.findUnique({ where: { id } });
  if (!existing) {
    return adminJson({ error: "ไม่พบรายการผลงานที่ต้องการ" }, 404);
  }

  const item = await prisma.showcaseItem.update({
    where: { id },
    data: parsed.data,
  });

  return adminJson({ item }, 200);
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
    return adminJson({ error: "รหัสผลงานไม่ถูกต้อง" }, 400);
  }

  const existing = await prisma.showcaseItem.findUnique({ where: { id } });
  if (!existing) {
    return adminJson({ error: "ไม่พบรายการผลงานที่ต้องการ" }, 404);
  }

  await prisma.showcaseItem.delete({ where: { id } });

  if (existing.storageKey) {
    try {
      await getStorageAdapter().delete(existing.storageKey);
    } catch (error) {
      console.error("Failed to delete showcase storage object:", error);
    }
  }

  return adminJson({ ok: true, id }, 200);
}
