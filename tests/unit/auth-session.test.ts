import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

interface FakeSessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

const { sessionsStore, usersStore, mockCookiesMap, mockAdminSession } =
  vi.hoisted(() => {
    const sessions = new Map<string, FakeSessionRecord>();
    const users = new Map<string, { id: string; username: string }>();
    const cookiesMap = new Map<string, string>();
    let seq = 1;

    const adminSession = {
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
          const record: FakeSessionRecord = {
            id: `sess_${seq++}`,
            tokenHash: data.tokenHash,
            userId: data.userId,
            expiresAt: data.expiresAt,
            ipAddress: data.ipAddress ?? null,
            userAgent: data.userAgent ?? null,
            createdAt: new Date(),
          };
          sessions.set(record.id, record);
          return record;
        },
      ),
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { tokenHash: string };
          include?: unknown;
        }) => {
          for (const record of sessions.values()) {
            if (record.tokenHash === where.tokenHash) {
              const user = users.get(record.userId);
              if (!user) return null;
              return { ...record, user };
            }
          }
          return null;
        },
      ),
      deleteMany: vi.fn(
        async ({
          where,
        }: {
          where: { tokenHash?: string; userId?: string; id?: { not: string } };
        }) => {
          let count = 0;
          for (const [id, record] of sessions.entries()) {
            if (where.tokenHash && record.tokenHash === where.tokenHash) {
              sessions.delete(id);
              count++;
            } else if (
              where.userId &&
              record.userId === where.userId &&
              (!where.id?.not || record.id !== where.id.not)
            ) {
              sessions.delete(id);
              count++;
            }
          }
          return { count };
        },
      ),
    };

    return {
      sessionsStore: sessions,
      usersStore: users,
      mockCookiesMap: cookiesMap,
      mockAdminSession: adminSession,
    };
  });

vi.mock("@/lib/db", () => ({
  prisma: {
    adminSession: mockAdminSession,
  },
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = mockCookiesMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  })),
}));

import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  createSession,
  getCurrentAdmin,
  revokeOtherSessions,
  revokeSessionByToken,
  verifySessionToken,
} from "@/lib/auth/session";

describe("admin DB sessions", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00.000Z"));
    sessionsStore.clear();
    usersStore.clear();
    mockCookiesMap.clear();
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
    };
    usersStore.set("admin_1", { id: "admin_1", username: "admin" });
    usersStore.set("admin_2", { id: "admin_2", username: "other" });
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env = { ...originalEnv };
  });

  test("createSession stores SHA-256 hash of random token and never stores raw token", async () => {
    const created = await createSession("admin_1", {
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    expect(created.rawToken).toBeTruthy();
    expect(created.rawToken.length).toBeGreaterThanOrEqual(40);
    expect(sessionsStore.size).toBe(1);

    const stored = Array.from(sessionsStore.values())[0];
    const expectedSha256 = crypto
      .createHash("sha256")
      .update(created.rawToken)
      .digest("hex");

    expect(stored.tokenHash).toBe(expectedSha256);
    expect(stored.tokenHash).not.toBe(created.rawToken);
    expect(stored.ipAddress).toBe("127.0.0.1");
    expect(stored.userAgent).toBe("Vitest");
    expect(created.expiresAt.getTime()).toBe(
      new Date("2026-12-04T00:00:00.000Z").getTime(),
    );
  });

  test("verifySessionToken accepts valid session and rejects expired session", async () => {
    const created = await createSession("admin_1");

    const valid = await verifySessionToken(created.rawToken);
    expect(valid).toEqual({
      admin: { id: "admin_1", username: "admin" },
      sessionId: created.sessionId,
      expiresAt: created.expiresAt,
    });

    // Advance just past 12-hour TTL
    vi.advanceTimersByTime(12 * 60 * 60 * 1000 + 1);
    await expect(verifySessionToken(created.rawToken)).resolves.toBeNull();
  });

  test("revokeSessionByToken invalidates only that token", async () => {
    const first = await createSession("admin_1");
    const second = await createSession("admin_1");

    await revokeSessionByToken(first.rawToken);

    await expect(verifySessionToken(first.rawToken)).resolves.toBeNull();
    await expect(verifySessionToken(second.rawToken)).resolves.not.toBeNull();
  });

  test("revokeOtherSessions deletes all sessions for user except keepSessionId", async () => {
    const keep = await createSession("admin_1");
    const dropA = await createSession("admin_1");
    const dropB = await createSession("admin_1");
    const otherAdminSession = await createSession("admin_2");

    await revokeOtherSessions("admin_1", keep.sessionId);

    await expect(verifySessionToken(keep.rawToken)).resolves.not.toBeNull();
    await expect(verifySessionToken(dropA.rawToken)).resolves.toBeNull();
    await expect(verifySessionToken(dropB.rawToken)).resolves.toBeNull();
    await expect(
      verifySessionToken(otherAdminSession.rawToken),
    ).resolves.not.toBeNull();
  });

  test("getCurrentAdmin reads cc_admin_session cookie via async cookies()", async () => {
    const created = await createSession("admin_1");
    mockCookiesMap.set(SESSION_COOKIE_NAME, created.rawToken);

    const current = await getCurrentAdmin();
    expect(current).toEqual({
      admin: { id: "admin_1", username: "admin" },
      sessionId: created.sessionId,
    });

    mockCookiesMap.delete(SESSION_COOKIE_NAME);
    await expect(getCurrentAdmin()).resolves.toBeNull();
  });

  test("buildSessionCookieOptions enforces HttpOnly, SameSite=lax, Path=/, and COOKIE_SECURE", () => {
    const expiresAt = new Date("2026-12-04T00:00:00.000Z");

    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "production",
    };
    delete process.env.COOKIE_SECURE;
    expect(buildSessionCookieOptions(expiresAt)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: true,
      expires: expiresAt,
    });

    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "production",
      COOKIE_SECURE: "false",
    };
    expect(buildSessionCookieOptions(expiresAt)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      expires: expiresAt,
    });
  });
});
