import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  isPrismaTableMissingError,
  TEAM_MEMBER_TABLE_MISSING_MESSAGE,
} from "@/lib/db-errors";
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

  try {
    const reordered = await prisma.$transaction((tx) =>
      executeTransactionalReorder(parsed.data.ids, {
        findExistingIds: (uniqueIds) =>
          tx.teamMember.findMany({
            where: { id: { in: uniqueIds } },
            select: { id: true },
          }),
        updateSortOrder: (id, sortOrder) =>
          tx.teamMember.update({
            where: { id },
            data: { sortOrder },
          }),
        fetchOrdered: () =>
          tx.teamMember.findMany({
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          }),
      }),
    );

    if (!reordered) {
      return adminJson({ error: "ไม่พบบางรายการที่ต้องการจัดลำดับ" }, 400);
    }

    return adminJson({ members: reordered }, 200);
  } catch (error) {
    if (isPrismaTableMissingError(error)) {
      return adminJson({ error: TEAM_MEMBER_TABLE_MISSING_MESSAGE }, 503);
    }
    console.error("Failed to reorder team members:", error);
    return adminJson(
      { error: "ไม่สามารถบันทึกลำดับสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง" },
      500,
    );
  }
}
