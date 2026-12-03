import { NextResponse } from "next/server";
import { z } from "zod";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/auth/password";
import {
  buildLoginRateLimitKeys,
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  recordFailedLogin,
} from "@/lib/auth/rate-limit";
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  createSession,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ADMIN_NO_STORE_HEADERS, adminJson } from "@/lib/http/admin-api";
import { assertSameOrigin } from "@/lib/security/csrf";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(128),
  password: z.string().min(1).max(1024),
});

const GENERIC_AUTH_ERROR = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";

export async function POST(request: Request) {
  const csrf = assertSameOrigin(request);
  if (!csrf.ok) {
    return adminJson(
      { error: "คำขอไม่ถูกต้อง (CSRF verification failed)" },
      403,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return adminJson({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson({ error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" }, 400);
  }

  const rateKeys = buildLoginRateLimitKeys(request, parsed.data.username);
  const rateCheck = await checkLoginRateLimit(rateKeys);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `พยายามเข้าสู่ระบบผิดพลาดหลายครั้ง กรุณารอ ${rateCheck.retryAfterSeconds} วินาทีแล้วลองใหม่อีกครั้ง`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...ADMIN_NO_STORE_HEADERS,
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      },
    );
  }

  const user = await prisma.adminUser.findUnique({
    where: { username: parsed.data.username },
    select: {
      id: true,
      username: true,
      passwordHash: true,
    },
  });

  // Always execute scrypt verification even when user is missing to prevent timing enumeration.
  const targetHash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const passwordValid = await verifyPassword(parsed.data.password, targetHash);

  if (!user || !passwordValid) {
    await recordFailedLogin(rateKeys);
    return adminJson({ error: GENERIC_AUTH_ERROR }, 401);
  }

  await clearLoginRateLimit(rateKeys);

  const session = await createSession(user.id, {
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent")?.slice(0, 512) ?? null,
  });

  const response = adminJson(
    {
      authenticated: true,
      admin: {
        id: user.id,
        username: user.username,
      },
    },
    200,
  );
  response.cookies.set(
    SESSION_COOKIE_NAME,
    session.rawToken,
    buildSessionCookieOptions(session.expiresAt),
  );

  return response;
}
