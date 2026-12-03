import { NextResponse } from "next/server";
import { getCurrentAdmin, type SessionAdmin } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/csrf";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export interface AdminApiAuthContext {
  admin: SessionAdmin;
  sessionId: string;
}

/**
 * Enforces same-origin CSRF checks (by default on all non-GET/HEAD/OPTIONS
 * requests) and authenticated Admin session verification for API routes.
 */
export async function requireAdminApi(
  request: Request,
  opts?: { checkCsrf?: boolean },
): Promise<AdminApiAuthContext | NextResponse> {
  const shouldCheckCsrf =
    opts?.checkCsrf ?? !SAFE_METHODS.has(request.method.toUpperCase());

  if (shouldCheckCsrf) {
    const csrf = assertSameOrigin(request);
    if (!csrf.ok) {
      return NextResponse.json(
        { error: "คำขอไม่ถูกต้อง (CSRF verification failed)" },
        { status: 403 },
      );
    }
  }

  const current = await getCurrentAdmin();
  if (!current) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบผู้ดูแลระบบ" },
      { status: 401 },
    );
  }

  return current;
}
