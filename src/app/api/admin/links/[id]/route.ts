import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  adminJson,
  normalizeRouteId,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { updateLinkSchema } from "@/lib/security/validation";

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
    return adminJson({ error: "รหัสลิงก์ไม่ถูกต้อง" }, 400);
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = updateLinkSchema.safeParse(body.data);
  if (!parsed.success) {
    return zodValidationError(parsed.error, "ข้อมูลลิงก์ไม่ถูกต้อง");
  }

  const existing = await prisma.projectLink.findUnique({ where: { id } });
  if (!existing) {
    return adminJson({ error: "ไม่พบลิงก์ที่ต้องการ" }, 404);
  }

  const link = await prisma.projectLink.update({
    where: { id },
    data: parsed.data,
  });

  return adminJson({ link }, 200);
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
    return adminJson({ error: "รหัสลิงก์ไม่ถูกต้อง" }, 400);
  }

  const existing = await prisma.projectLink.findUnique({ where: { id } });
  if (!existing) {
    return adminJson({ error: "ไม่พบลิงก์ที่ต้องการ" }, 404);
  }

  await prisma.projectLink.delete({ where: { id } });

  return adminJson({ ok: true, id }, 200);
}
