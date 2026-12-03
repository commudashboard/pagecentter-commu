import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  adminJson,
  executeTransactionalReorder,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { reorderSchema } from "@/lib/security/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = reorderSchema.safeParse(body.data);
  if (!parsed.success) {
    return zodValidationError(parsed.error, "ข้อมูลการจัดลำดับไม่ถูกต้อง");
  }

  const reordered = await prisma.$transaction((tx) =>
    executeTransactionalReorder(parsed.data.ids, {
      findExistingIds: (uniqueIds) =>
        tx.showcaseItem.findMany({
          where: { id: { in: uniqueIds } },
          select: { id: true },
        }),
      updateSortOrder: (id, sortOrder) =>
        tx.showcaseItem.update({
          where: { id },
          data: { sortOrder },
        }),
      fetchOrdered: () =>
        tx.showcaseItem.findMany({
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
    }),
  );

  if (!reordered) {
    return adminJson({ error: "ไม่พบบางรายการที่ต้องการจัดลำดับ" }, 400);
  }

  return adminJson({ items: reordered }, 200);
}
