import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

interface FakeRateLimitRecord {
  id: string;
  key: string;
  attempts: number;
  windowStart: Date;
  lockedUntil: Date | null;
  updatedAt: Date;
}

const { rateLimitStore, mockLoginRateLimit } = vi.hoisted(() => {
  const store = new Map<string, FakeRateLimitRecord>();
  let seq = 1;

  const loginRateLimit = {
    findMany: vi.fn(
      async ({ where }: { where: { key: { in: string[] } } }) => {
        const result: FakeRateLimitRecord[] = [];
        for (const k of where.key.in) {
          const item = store.get(k);
          if (item) result.push({ ...item });
        }
        return result;
      },
    ),
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
      const item = store.get(where.key);
      return item ? { ...item } : null;
    }),
    upsert: vi.fn(
      async ({
        where,
        create,
        update,
      }: {
        where: { key: string };
        create: {
          key: string;
          attempts: number;
          windowStart: Date;
          lockedUntil: Date | null;
        };
        update: {
          attempts?: number | { increment: number };
          windowStart?: Date;
          lockedUntil?: Date | null;
        };
      }) => {
        const existing = store.get(where.key);
        if (!existing) {
          const created: FakeRateLimitRecord = {
            id: `rl_${seq++}`,
            key: create.key,
            attempts: create.attempts,
            windowStart: create.windowStart,
            lockedUntil: create.lockedUntil,
            updatedAt: new Date(),
          };
          store.set(where.key, created);
          return { ...created };
        }
        const nextAttempts =
          typeof update.attempts === "object" && "increment" in update.attempts
            ? existing.attempts + update.attempts.increment
            : (update.attempts ?? existing.attempts);
        const updated: FakeRateLimitRecord = {
          ...existing,
          attempts: nextAttempts,
          windowStart: update.windowStart ?? existing.windowStart,
          lockedUntil:
            update.lockedUntil !== undefined
              ? update.lockedUntil
              : existing.lockedUntil,
          updatedAt: new Date(),
        };
        store.set(where.key, updated);
        return { ...updated };
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { key: string };
        data: {
          attempts?: number;
          windowStart?: Date;
          lockedUntil?: Date | null;
        };
      }) => {
        const existing = store.get(where.key);
        if (!existing) throw new Error(`Missing rate limit key ${where.key}`);
        const updated: FakeRateLimitRecord = {
          ...existing,
          attempts: data.attempts ?? existing.attempts,
          windowStart: data.windowStart ?? existing.windowStart,
          lockedUntil:
            data.lockedUntil !== undefined
              ? data.lockedUntil
              : existing.lockedUntil,
          updatedAt: new Date(),
        };
        store.set(where.key, updated);
        return { ...updated };
      },
    ),
    deleteMany: vi.fn(
      async ({ where }: { where: { key: { in: string[] } } }) => {
        let count = 0;
        for (const k of where.key.in) {
          if (store.delete(k)) count++;
        }
        return { count };
      },
    ),
  };

  return {
    rateLimitStore: store,
    mockLoginRateLimit: loginRateLimit,
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    loginRateLimit: mockLoginRateLimit,
  },
}));

import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLogin,
} from "@/lib/auth/rate-limit";

describe("PostgreSQL login rate limiting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00.000Z"));
    rateLimitStore.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("allows 4 failed attempts and locks for 15 minutes on the 5th failure", async () => {
    const keys = ["ip:203.0.113.10", "user:admin"];

    for (let attempt = 1; attempt <= 4; attempt++) {
      const before = await checkLoginRateLimit(keys);
      expect(before).toEqual({ allowed: true });

      await recordFailedLogin(keys);

      const after = await checkLoginRateLimit(keys);
      expect(after).toEqual({ allowed: true });
      expect(rateLimitStore.get("ip:203.0.113.10")?.attempts).toBe(attempt);
      expect(rateLimitStore.get("ip:203.0.113.10")?.lockedUntil).toBeNull();
    }

    // 5th failed attempt triggers 15-minute lockout
    await recordFailedLogin(keys);

    const locked = await checkLoginRateLimit(keys);
    expect(locked.allowed).toBe(false);
    if (!locked.allowed) {
      expect(locked.retryAfterSeconds).toBe(900);
      expect(locked.lockedUntil.getTime()).toBe(
        new Date("2026-12-03T12:15:00.000Z").getTime(),
      );
    }

    // Still locked across another user key when IP key is locked
    const sameIpOtherUser = await checkLoginRateLimit([
      "ip:203.0.113.10",
      "user:other",
    ]);
    expect(sameIpOtherUser.allowed).toBe(false);
  });

  test("resets counter after 15-minute window expires or lockout expires", async () => {
    const keys = ["ip:10.0.0.5", "user:admin"];

    await recordFailedLogin(keys);
    await recordFailedLogin(keys);
    await recordFailedLogin(keys);
    expect(rateLimitStore.get("user:admin")?.attempts).toBe(3);

    // Advance 15 minutes + 1 second so the window expires
    vi.advanceTimersByTime(15 * 60 * 1000 + 1000);

    await recordFailedLogin(keys);
    expect(rateLimitStore.get("user:admin")?.attempts).toBe(1);
    expect(rateLimitStore.get("user:admin")?.lockedUntil).toBeNull();

    // Trigger lockout with 4 more failures
    for (let i = 0; i < 4; i++) {
      await recordFailedLogin(keys);
    }
    expect((await checkLoginRateLimit(keys)).allowed).toBe(false);

    // Advance past 15-minute lockout
    vi.advanceTimersByTime(15 * 60 * 1000 + 1000);
    expect(await checkLoginRateLimit(keys)).toEqual({ allowed: true });

    // Next failure starts a fresh window at attempts = 1 instead of staying locked
    await recordFailedLogin(keys);
    expect(rateLimitStore.get("user:admin")?.attempts).toBe(1);
    expect(rateLimitStore.get("user:admin")?.lockedUntil).toBeNull();
  });

  test("clearLoginRateLimit removes rate-limit records for all provided keys", async () => {
    const keys = ["ip:10.0.0.8", "user:admin"];

    for (let i = 0; i < 5; i++) {
      await recordFailedLogin(keys);
    }
    expect((await checkLoginRateLimit(keys)).allowed).toBe(false);

    await clearLoginRateLimit(keys);

    expect(rateLimitStore.size).toBe(0);
    expect(await checkLoginRateLimit(keys)).toEqual({ allowed: true });
  });
});
