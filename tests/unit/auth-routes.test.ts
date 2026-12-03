import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

interface FakeAdminUser {
  id: string;
  username: string;
  passwordHash: string;
}

interface FakeSession {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

interface FakeRateLimit {
  id: string;
  key: string;
  attempts: number;
  windowStart: Date;
  lockedUntil: Date | null;
  updatedAt: Date;
}

const {
  adminUsersStore,
  sessionsStore,
  rateLimitsStore,
  mockCookieMap,
  verifyPasswordSpy,
  mockPrisma,
} = vi.hoisted(() => {
  const users = new Map<string, FakeAdminUser>();
  const sessions = new Map<string, FakeSession>();
  const rateLimits = new Map<string, FakeRateLimit>();
  const cookiesMap = new Map<string, string>();
  const verifySpy = vi.fn();
  let sessionSeq = 1;

  const txObj = {
    $queryRaw: vi.fn(
      async (strings: TemplateStringsArray, ...values: unknown[]) => {
        const sqlText = strings.join("?");
        if (!sqlText.includes('INSERT INTO "LoginRateLimit"')) {
          throw new Error(`Unexpected $queryRaw SQL: ${sqlText}`);
        }
        const id = String(values[0]);
        const key = String(values[1]);
        const now = values[2] as Date;
        const windowCutoff = values[6] as Date;
        const maxAttempts = Number(values[14]);
        const lockoutUntilTarget = values[15] as Date;

        const existing = rateLimits.get(key);
        if (!existing) {
          const created: FakeRateLimit = {
            id,
            key,
            attempts: 1,
            windowStart: now,
            lockedUntil: null,
            updatedAt: now,
          };
          rateLimits.set(key, created);
          return [{ attempts: created.attempts, lockedUntil: created.lockedUntil }];
        }

        if (
          existing.lockedUntil !== null &&
          existing.lockedUntil.getTime() > now.getTime()
        ) {
          const kept: FakeRateLimit = { ...existing, updatedAt: now };
          rateLimits.set(key, kept);
          return [{ attempts: kept.attempts, lockedUntil: kept.lockedUntil }];
        }

        const lockExpired =
          existing.lockedUntil !== null &&
          existing.lockedUntil.getTime() <= now.getTime();
        const windowExpired =
          existing.windowStart.getTime() <= windowCutoff.getTime();

        if (lockExpired || windowExpired) {
          const reset: FakeRateLimit = {
            ...existing,
            attempts: 1,
            windowStart: now,
            lockedUntil: null,
            updatedAt: now,
          };
          rateLimits.set(key, reset);
          return [{ attempts: reset.attempts, lockedUntil: reset.lockedUntil }];
        }

        const nextAttempts = existing.attempts + 1;
        const lockedUntil =
          nextAttempts >= maxAttempts ? lockoutUntilTarget : null;
        const updated: FakeRateLimit = {
          ...existing,
          attempts: nextAttempts,
          lockedUntil,
          updatedAt: now,
        };
        rateLimits.set(key, updated);
        return [{ attempts: updated.attempts, lockedUntil: updated.lockedUntil }];
      },
    ),
    adminUser: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { id?: string; username?: string };
          select?: unknown;
        }) => {
          for (const user of users.values()) {
            if (where.id && user.id === where.id) return { ...user };
            if (where.username && user.username === where.username) {
              return { ...user };
            }
          }
          return null;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { passwordHash: string };
        }) => {
          const existing = users.get(where.id);
          if (!existing) throw new Error("User not found");
          const updated = { ...existing, passwordHash: data.passwordHash };
          users.set(where.id, updated);
          return { ...updated };
        },
      ),
    },
    adminSession: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            tokenHash: string;
            userId: string;
            expiresAt: Date;
            ipAddress?: string | null;
            userAgent?: string | null;
          };
        }) => {
          const record: FakeSession = {
            id: `sess_${sessionSeq++}`,
            tokenHash: data.tokenHash,
            userId: data.userId,
            expiresAt: data.expiresAt,
            ipAddress: data.ipAddress ?? null,
            userAgent: data.userAgent ?? null,
            createdAt: new Date(),
          };
          sessions.set(record.id, record);
          return { ...record };
        },
      ),
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
        for (const sess of sessions.values()) {
          if (sess.tokenHash === where.tokenHash) {
            const user = users.get(sess.userId);
            if (!user) return null;
            return { ...sess, user: { id: user.id, username: user.username } };
          }
        }
        return null;
      }),
      deleteMany: vi.fn(
        async ({
          where,
        }: {
          where: { tokenHash?: string; userId?: string; id?: { not: string } };
        }) => {
          let count = 0;
          for (const [id, sess] of sessions.entries()) {
            if (where.tokenHash && sess.tokenHash === where.tokenHash) {
              sessions.delete(id);
              count++;
            } else if (
              where.userId &&
              sess.userId === where.userId &&
              (!where.id?.not || sess.id !== where.id.not)
            ) {
              sessions.delete(id);
              count++;
            }
          }
          return { count };
        },
      ),
    },
    loginRateLimit: {
      findMany: vi.fn(
        async ({ where }: { where: { key: { in: string[] } } }) => {
          const rows: FakeRateLimit[] = [];
          for (const k of where.key.in) {
            const row = rateLimits.get(k);
            if (row) rows.push({ ...row });
          }
          return rows;
        },
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: { key: { in: string[] } } }) => {
          let count = 0;
          for (const k of where.key.in) {
            if (rateLimits.delete(k)) count++;
          }
          return { count };
        },
      ),
    },
  };

  const prismaObj = {
    ...txObj,
    $transaction: vi.fn(
      async <T>(fn: (tx: typeof txObj) => Promise<T>): Promise<T> => {
        const usersSnapshot = new Map(users);
        const sessionsSnapshot = new Map(sessions);
        try {
          return await fn(txObj);
        } catch (error) {
          users.clear();
          for (const [k, v] of usersSnapshot) users.set(k, v);
          sessions.clear();
          for (const [k, v] of sessionsSnapshot) sessions.set(k, v);
          throw error;
        }
      },
    ),
  };

  return {
    adminUsersStore: users,
    sessionsStore: sessions,
    rateLimitsStore: rateLimits,
    mockCookieMap: cookiesMap,
    verifyPasswordSpy: verifySpy,
    mockPrisma: prismaObj,
  };
});

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = mockCookieMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  })),
}));

vi.mock("@/lib/auth/password", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/password")>();
  verifyPasswordSpy.mockImplementation(actual.verifyPassword);
  return {
    ...actual,
    verifyPassword: verifyPasswordSpy,
  };
});

import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { DUMMY_PASSWORD_HASH, hashPassword } from "@/lib/auth/password";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as changePasswordPost } from "@/app/api/auth/change-password/route";

function extractCookieToken(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  const match = setCookieHeader.match(
    new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`),
  );
  return match?.[1] ?? "";
}

describe("Auth API routes (/api/auth/*)", () => {
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    adminUsersStore.clear();
    sessionsStore.clear();
    rateLimitsStore.clear();
    mockCookieMap.clear();
    vi.clearAllMocks();

    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
      COOKIE_SECURE: "false",
    };

    const passwordHash = await hashPassword("InitialStrong#123");
    adminUsersStore.set("admin_1", {
      id: "admin_1",
      username: "admin",
      passwordHash,
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  test("POST /api/auth/login rejects cross-origin CSRF before touching auth", async () => {
    const res = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );

    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(verifyPasswordSpy).not.toHaveBeenCalled();
  });

  test("POST /api/auth/login runs dummy verifyPassword on unknown username and returns identical 401 message", async () => {
    const unknownRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "192.168.1.50",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "nonexistent-user",
          password: "some-password",
        }),
      }),
    );

    expect(unknownRes.status).toBe(401);
    expect(unknownRes.headers.get("Cache-Control")).toBe("no-store");
    const unknownBody = await unknownRes.json();
    expect(unknownBody).toEqual({
      error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
    });
    expect(verifyPasswordSpy).toHaveBeenCalledWith(
      "some-password",
      DUMMY_PASSWORD_HASH,
    );

    const wrongPassRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "192.168.1.51",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "wrong-password",
        }),
      }),
    );

    expect(wrongPassRes.status).toBe(401);
    expect(await wrongPassRes.json()).toEqual(unknownBody);
  });

  test("POST /api/auth/login locks after 5 failed attempts and returns 429 with Retry-After", async () => {
    for (let i = 0; i < 5; i++) {
      const failRes = await loginPost(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            host: "localhost:3000",
            origin: "http://localhost:3000",
            "x-real-ip": "10.10.0.5",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            username: "admin",
            password: "wrong-password",
          }),
        }),
      );
      expect(failRes.status).toBe(401);
    }

    verifyPasswordSpy.mockClear();

    const lockedRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.10.0.5",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );

    expect(lockedRes.status).toBe(429);
    expect(lockedRes.headers.get("Cache-Control")).toBe("no-store");
    const retryAfter = Number(lockedRes.headers.get("Retry-After"));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(900);
    expect(verifyPasswordSpy).not.toHaveBeenCalled();
  });

  test("login creates session cookie, /api/auth/me validates it, and logout revokes it", async () => {
    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.10.0.9",
          "user-agent": "TestBrowser/1.0",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );

    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await loginRes.json()).toEqual({
      authenticated: true,
      admin: { id: "admin_1", username: "admin" },
    });

    const setCookie = loginRes.headers.get("set-cookie");
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie?.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain("Path=/");

    const token = extractCookieToken(setCookie);
    expect(token.length).toBeGreaterThan(20);
    mockCookieMap.set(SESSION_COOKIE_NAME, token);

    const meRes = await meGet();
    expect(meRes.status).toBe(200);
    expect(meRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await meRes.json()).toEqual({
      authenticated: true,
      admin: { id: "admin_1", username: "admin" },
    });

    const logoutBadOrigin = await logoutPost(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
        },
      }),
    );
    expect(logoutBadOrigin.status).toBe(403);
    expect(logoutBadOrigin.headers.get("Cache-Control")).toBe("no-store");

    const logoutRes = await logoutPost(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
      }),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("Cache-Control")).toBe("no-store");
    expect(logoutRes.headers.get("set-cookie")).toContain(
      `${SESSION_COOKIE_NAME}=;`,
    );

    // Session is revoked in DB so /api/auth/me now returns 401
    const meAfterLogout = await meGet();
    expect(meAfterLogout.status).toBe(401);
    expect(meAfterLogout.headers.get("Cache-Control")).toBe("no-store");
  });

  test("POST /api/auth/change-password validates CSRF, >=10 char rule, current password, and revokes other sessions", async () => {
    // Log in two different sessions
    const loginA = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.1",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    const tokenA = extractCookieToken(loginA.headers.get("set-cookie"));

    const loginB = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.2",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    const tokenB = extractCookieToken(loginB.headers.get("set-cookie"));

    // Use session A
    mockCookieMap.set(SESSION_COOKIE_NAME, tokenA);

    // 1. Unauthenticated (with valid Origin) -> 401
    mockCookieMap.delete(SESSION_COOKIE_NAME);
    const unauthRes = await changePasswordPost(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "InitialStrong#123",
          newPassword: "NewStrongPassword#456",
        }),
      }),
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("Cache-Control")).toBe("no-store");

    // Restore session A
    mockCookieMap.set(SESSION_COOKIE_NAME, tokenA);

    // 2. CSRF check fails -> 403
    const badOriginRes = await changePasswordPost(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "InitialStrong#123",
          newPassword: "NewStrongPassword#456",
        }),
      }),
    );
    expect(badOriginRes.status).toBe(403);
    expect(badOriginRes.headers.get("Cache-Control")).toBe("no-store");

    // 2. New password < 10 chars -> 400
    const shortRes = await changePasswordPost(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "InitialStrong#123",
          newPassword: "short123",
        }),
      }),
    );
    expect(shortRes.status).toBe(400);
    expect(shortRes.headers.get("Cache-Control")).toBe("no-store");

    // 3. Wrong current password -> 400
    const wrongCurrentRes = await changePasswordPost(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "WrongCurrentPassword",
          newPassword: "NewStrongPassword#456",
        }),
      }),
    );
    expect(wrongCurrentRes.status).toBe(400);
    expect(wrongCurrentRes.headers.get("Cache-Control")).toBe("no-store");

    // 4. Valid change succeeds inside $transaction and revokes session B while keeping session A
    const successRes = await changePasswordPost(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "InitialStrong#123",
          newPassword: "NewStrongPassword#456",
        }),
      }),
    );
    expect(successRes.status).toBe(200);
    expect(successRes.headers.get("Cache-Control")).toBe("no-store");
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

    // Current session A remains valid
    mockCookieMap.set(SESSION_COOKIE_NAME, tokenA);
    expect((await meGet()).status).toBe(200);

    // Other session B is immediately invalidated
    mockCookieMap.set(SESSION_COOKIE_NAME, tokenB);
    expect((await meGet()).status).toBe(401);

    // Old password fails and new password works
    const oldPassLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.3",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    expect(oldPassLogin.status).toBe(401);

    const newPassLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.3",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "NewStrongPassword#456",
        }),
      }),
    );
    expect(newPassLogin.status).toBe(200);
  });

  test("requireAdminApi enforces CSRF on non-GET by default and allows authenticated GET without Origin", async () => {
    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.11",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    const token = extractCookieToken(loginRes.headers.get("set-cookie"));
    mockCookieMap.set(SESSION_COOKIE_NAME, token);

    const getResult = await requireAdminApi(
      new Request("http://localhost:3000/api/admin/links", {
        method: "GET",
        headers: { host: "localhost:3000" },
      }),
    );
    expect(getResult instanceof NextResponse).toBe(false);
    if (!(getResult instanceof NextResponse)) {
      expect(getResult.admin).toEqual({ id: "admin_1", username: "admin" });
    }

    const postMissingOrigin = await requireAdminApi(
      new Request("http://localhost:3000/api/admin/links", {
        method: "POST",
        headers: { host: "localhost:3000" },
      }),
    );
    expect(postMissingOrigin instanceof NextResponse).toBe(true);
    if (postMissingOrigin instanceof NextResponse) {
      expect(postMissingOrigin.status).toBe(403);
      expect(postMissingOrigin.headers.get("Cache-Control")).toBe("no-store");
    }

    const postNoCsrfOpt = await requireAdminApi(
      new Request("http://localhost:3000/api/admin/links", {
        method: "POST",
        headers: { host: "localhost:3000" },
      }),
      { checkCsrf: false },
    );
    expect(postNoCsrfOpt instanceof NextResponse).toBe(false);
  });

  test("POST /api/auth/change-password rolls back password update when session revocation fails inside $transaction", async () => {
    const loginA = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.21",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    const tokenA = extractCookieToken(loginA.headers.get("set-cookie"));

    const loginB = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.22",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    const tokenB = extractCookieToken(loginB.headers.get("set-cookie"));

    mockCookieMap.set(SESSION_COOKIE_NAME, tokenA);
    mockPrisma.adminSession.deleteMany.mockRejectedValueOnce(
      new Error("Transient PostgreSQL failure"),
    );

    await expect(
      changePasswordPost(
        new Request("http://localhost:3000/api/auth/change-password", {
          method: "POST",
          headers: {
            host: "localhost:3000",
            origin: "http://localhost:3000",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            currentPassword: "InitialStrong#123",
            newPassword: "RolledBackPass#789",
          }),
        }),
      ),
    ).rejects.toThrow("Transient PostgreSQL failure");

    // Other session B remains untouched and old password still works (new password rolled back)
    mockCookieMap.set(SESSION_COOKIE_NAME, tokenB);
    expect((await meGet()).status).toBe(200);

    const oldPassLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.23",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );
    expect(oldPassLogin.status).toBe(200);

    const rolledBackPassLogin = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": "10.0.0.24",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "RolledBackPass#789",
        }),
      }),
    );
    expect(rolledBackPassLogin.status).toBe(401);
  });

  test("POST /api/auth/login stores 'unknown' for malformed/oversized IP headers in session", async () => {
    const res = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "x-real-ip": `${"bad-ip-".repeat(20)}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          username: "admin",
          password: "InitialStrong#123",
        }),
      }),
    );

    expect(res.status).toBe(200);
    const createdSession = Array.from(sessionsStore.values())[0];
    expect(createdSession?.ipAddress).toBe("unknown");
  });
});
