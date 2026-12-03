import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  revokeSessionByToken,
} from "@/lib/auth/session";
import { adminJson } from "@/lib/http/admin-api";
import { assertSameOrigin } from "@/lib/security/csrf";

export async function POST(request: Request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return adminJson(
      { error: "คำขอไม่ถูกต้อง (CSRF verification failed)" },
      403,
    );
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    await revokeSessionByToken(rawToken);
  }

  const response = adminJson({ ok: true }, 200);
  response.cookies.set(
    SESSION_COOKIE_NAME,
    "",
    buildSessionCookieOptions(new Date(0)),
  );
  return response;
}
