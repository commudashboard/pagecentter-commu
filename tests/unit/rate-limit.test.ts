import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

interface FakeRateLimitRecord {
  id: string;
  key: string;
  attempts: number;
  windowStart: Date;
  lockedUntil: Date | null;
  updatedAt: Date;
}

const { rateLimitStore, mockLoginRateLimit, mockQueryRaw } = vi.hoisted(() => {
  const store = new Map<string, FakeRateLimitRecord>();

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
    findUnique: vi.fn(async () => {
      throw new Error("Non-atomic findUnique should not be called");
    }),
    upsert: vi.fn(async () => {
      throw new Error("Non-atomic upsert should not be called");
    }),
    update: vi.fn(async () => {
      throw new Error("Non-atomic update should not be called");
    }),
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

  const queryRaw = vi.fn(
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const sqlText = strings.join("?");
      expect(sqlText).toContain('INSERT INTO "LoginRateLimit"');
      expect(sqlText).toContain('ON CONFLICT ("key") DO UPDATE SET');
      expect(sqlText).toContain('"LoginRateLimit"."attempts" + 1');
      expect(sqlText).toContain('RETURNING "attempts", "lockedUntil"');

      const id = String(values[0]);
      const key = String(values[1]);
      const now = values[2] as Date;
      const windowCutoff = values[6] as Date;
      const maxAttempts = Number(values[14]);
      const lockoutUntilTarget = values[15] as Date;

      const existing = store.get(key);
      if (!existing) {
        const created: FakeRateLimitRecord = {
          id,
          key,
          attempts: 1,
          windowStart: now,
          lockedUntil: null,
          updatedAt: now,
        };
        store.set(key, created);
        return [{ attempts: created.attempts, lockedUntil: created.lockedUntil }];
      }

      if (
        existing.lockedUntil !== null &&
        existing.lockedUntil.getTime() > now.getTime()
      ) {
        const kept: FakeRateLimitRecord = {
          ...existing,
          updatedAt: now,
        };
        store.set(key, kept);
        return [{ attempts: kept.attempts, lockedUntil: kept.lockedUntil }];
      }

      const lockExpired =
        existing.lockedUntil !== null &&
        existing.lockedUntil.getTime() <= now.getTime();
      const windowExpired =
        existing.windowStart.getTime() <= windowCutoff.getTime();

      if (lockExpired || windowExpired) {
        const reset: FakeRateLimitRecord = {
          ...existing,
          attempts: 1,
          windowStart: now,
          lockedUntil: null,
          updatedAt: now,
        };
        store.set(key, reset);
        return [{ attempts: reset.attempts, lockedUntil: reset.lockedUntil }];
      }

      const nextAttempts = existing.attempts + 1;
      const lockedUntil =
        nextAttempts >= maxAttempts ? lockoutUntilTarget : null;
      const updated: FakeRateLimitRecord = {
        ...existing,
        attempts: nextAttempts,
        lockedUntil,
        updatedAt: now,
      };
      store.set(key, updated);
      return [{ attempts: updated.attempts, lockedUntil: updated.lockedUntil }];
    },
  );

  return {
    rateLimitStore: store,
    mockLoginRateLimit: loginRateLimit,
    mockQueryRaw: queryRaw,
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    loginRateLimit: mockLoginRateLimit,
    $queryRaw: mockQueryRaw,
  },
}));

import {
  buildLoginRateLimitKeys,
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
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

  test("allows 4 failed attempts and atomically locks for 15 minutes on the 5th failure", async () => {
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

    // Never invokes non-atomic JS read-modify-write Prisma methods
    expect(mockLoginRateLimit.findUnique).not.toHaveBeenCalled();
    expect(mockLoginRateLimit.upsert).not.toHaveBeenCalled();
    expect(mockLoginRateLimit.update).not.toHaveBeenCalled();
    expect(mockQueryRaw).toHaveBeenCalledTimes(10);

    // Still locked across another user key when IP key is locked
    const sameIpOtherUser = await checkLoginRateLimit([
      "ip:203.0.113.10",
      "user:other",
    ]);
    expect(sameIpOtherUser.allowed).toBe(false);
  });

  test("concurrent recordFailedLogin calls issue atomic SQL upserts without stale JS reads", async () => {
    const keys = ["ip:198.51.100.42", "user:admin"];

    await Promise.all([
      recordFailedLogin(keys),
      recordFailedLogin(keys),
      recordFailedLogin(keys),
      recordFailedLogin(keys),
      recordFailedLogin(keys),
    ]);

    expect(mockLoginRateLimit.findUnique).not.toHaveBeenCalled();
    expect(mockQueryRaw).toHaveBeenCalledTimes(10);
    expect(rateLimitStore.get("ip:198.51.100.42")?.attempts).toBe(5);
    expect(
      rateLimitStore.get("ip:198.51.100.42")?.lockedUntil?.getTime(),
    ).toBe(new Date("2026-12-03T12:15:00.000Z").getTime());
    expect((await checkLoginRateLimit(keys)).allowed).toBe(false);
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

describe("client IP validation and header precedence (getClientIp)", () => {
  test("validates IPv4 and IPv6 addresses including optional brackets and ports", () => {
    const ipv4Req = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-real-ip": "203.0.113.10" },
    });
    expect(getClientIp(ipv4Req)).toBe("203.0.113.10");

    const ipv4WithPortReq = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-real-ip": "203.0.113.10:54321" },
    });
    expect(getClientIp(ipv4WithPortReq)).toBe("203.0.113.10");

    const ipv6Req = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-real-ip": "2001:db8:85a3::8a2e:370:7334" },
    });
    expect(getClientIp(ipv6Req)).toBe("2001:db8:85a3::8a2e:370:7334");

    const bracketedIpv6Req = new Request(
      "http://localhost:3000/api/auth/login",
      {
        headers: { "x-real-ip": "[2001:db8::1]:8443" },
      },
    );
    expect(getClientIp(bracketedIpv6Req)).toBe("2001:db8::1");
  });

  test("prefers x-vercel-forwarded-for over x-real-ip and x-forwarded-for", () => {
    const req = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-vercel-forwarded-for": "198.51.100.7",
        "x-real-ip": "203.0.113.10",
        "x-forwarded-for": "192.0.2.55, 10.0.0.1",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.7");

    const fallbackXffReq = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-forwarded-for": "192.0.2.55, 10.0.0.1",
      },
    });
    expect(getClientIp(fallbackXffReq)).toBe("192.0.2.55");
  });

  test("falls back to 'unknown' for missing, malformed, spoofed, or oversized (>64 chars) headers", () => {
    const missingReq = new Request("http://localhost:3000/api/auth/login");
    expect(getClientIp(missingReq)).toBe("unknown");

    const malformedReq = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-vercel-forwarded-for": "not-an-ip; DROP TABLE LoginRateLimit;",
        "x-real-ip": "[2001:db8::1]:70000",
        "x-forwarded-for": "999.999.999.999, garbage",
      },
    });
    expect(getClientIp(malformedReq)).toBe("unknown");

    const oversizedReq = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-real-ip": `${"a".repeat(65)}`,
        "x-forwarded-for": `${"1".repeat(70)}`,
      },
    });
    expect(getClientIp(oversizedReq)).toBe("unknown");
    expect(buildLoginRateLimitKeys(oversizedReq, " Admin ")).toEqual([
      "ip:unknown",
      "user:admin",
    ]);
  });
});
