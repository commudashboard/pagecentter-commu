import { NextResponse } from "next/server";
import type { z } from "zod";

export const ADMIN_NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

export function adminJson<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, {
    status,
    headers: ADMIN_NO_STORE_HEADERS,
  });
}

export async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: adminJson({ error: "รูปแบบข้อมูล JSON ไม่ถูกต้อง" }, 400),
    };
  }
}

export function zodValidationError(
  error: z.ZodError,
  fallback = "ข้อมูลที่ส่งมาไม่ถูกต้อง",
): NextResponse {
  const message = error.issues[0]?.message ?? fallback;
  return adminJson({ error: message }, 400);
}

export function normalizeRouteId(rawId: string): string | null {
  const trimmed = rawId.trim();
  if (trimmed.length === 0 || trimmed.length > 128) {
    return null;
  }
  return trimmed;
}

/**
 * Validates all submitted IDs exist (after deduplication) and updates their
 * sequential `sortOrder` values inside the caller's Prisma transaction.
 */
export async function executeTransactionalReorder<T>(
  ids: string[],
  ops: {
    findExistingIds: (uniqueIds: string[]) => Promise<Array<{ id: string }>>;
    updateSortOrder: (id: string, sortOrder: number) => Promise<unknown>;
    fetchOrdered: () => Promise<T[]>;
  },
): Promise<T[] | null> {
  const uniqueIds = Array.from(new Set(ids));
  const existing = await ops.findExistingIds(uniqueIds);
  if (existing.length !== uniqueIds.length) {
    return null;
  }

  await Promise.all(
    uniqueIds.map((id, index) => ops.updateSortOrder(id, index + 1)),
  );

  return ops.fetchOrdered();
}
