import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  adminJson,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { createLinkSchema } from "@/lib/security/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const links = await prisma.projectLink.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return adminJson({ links }, 200);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = createLinkSchema.safeParse(body.data);
  if (!parsed.success) {
    return zodValidationError(parsed.error, "ข้อมูลลิงก์ไม่ถูกต้อง");
  }

  let nextSortOrder = parsed.data.sortOrder;
  if (nextSortOrder === undefined) {
    const agg = await prisma.projectLink.aggregate({
      _max: { sortOrder: true },
    });
    nextSortOrder = (agg._max.sortOrder ?? 0) + 1;
  }

  const link = await prisma.projectLink.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      url: parsed.data.url,
      iconKey: parsed.data.iconKey,
      badgeText: parsed.data.badgeText,
      sortOrder: nextSortOrder,
      isVisible: parsed.data.isVisible,
      openInNewTab: parsed.data.openInNewTab,
    },
  });

  return adminJson({ link }, 201);
}
