import { prisma } from "@/lib/db";

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_LOCKOUT_MS = 15 * 60 * 1000;
export const MAX_LOGIN_ATTEMPTS = 5;

export type RateLimitStatus =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; lockedUntil: Date };

function normalizeKeys(keys: string[]): string[] {
  return [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
}

/**
 * Extracts a client IP identifier from reverse-proxy headers if available.
 */
export function getClientIp(request: Request): string | null {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwardedFor = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  if (forwardedFor) {
    return forwardedFor;
  }

  return null;
}

/**
 * Builds normalized rate-limit keys for both source IP and target username.
 */
export function buildLoginRateLimitKeys(
  request: Request,
  username: string,
): string[] {
  const ip = getClientIp(request) ?? "unknown";
  const normalizedUser = username.trim().toLowerCase();
  return [`ip:${ip}`, `user:${normalizedUser}`];
}

/**
 * Checks whether any of the provided rate-limit keys is currently locked.
 */
export async function checkLoginRateLimit(
  keys: string[],
): Promise<RateLimitStatus> {
  const uniqueKeys = normalizeKeys(keys);
  if (uniqueKeys.length === 0) {
    return { allowed: true };
  }

  const nowMs = Date.now();
  const records = await prisma.loginRateLimit.findMany({
    where: {
      key: { in: uniqueKeys },
    },
  });

  let latestLock: Date | null = null;
  for (const record of records) {
    if (record.lockedUntil && record.lockedUntil.getTime() > nowMs) {
      if (!latestLock || record.lockedUntil.getTime() > latestLock.getTime()) {
        latestLock = record.lockedUntil;
      }
    }
  }

  if (!latestLock) {
    return { allowed: true };
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((latestLock.getTime() - nowMs) / 1000),
  );
  return {
    allowed: false,
    retryAfterSeconds,
    lockedUntil: latestLock,
  };
}

/**
 * Records a failed login attempt for each rate-limit key, resetting expired
 * windows/lockouts and locking for 15 minutes on the 5th failure.
 */
export async function recordFailedLogin(keys: string[]): Promise<void> {
  const uniqueKeys = normalizeKeys(keys);
  if (uniqueKeys.length === 0) {
    return;
  }

  const now = new Date();
  const nowMs = now.getTime();

  for (const key of uniqueKeys) {
    const existing = await prisma.loginRateLimit.findUnique({
      where: { key },
    });

    if (!existing) {
      await prisma.loginRateLimit.upsert({
        where: { key },
        create: {
          key,
          attempts: 1,
          windowStart: now,
          lockedUntil: null,
        },
        update: {
          attempts: { increment: 1 },
        },
      });
      continue;
    }

    if (existing.lockedUntil && existing.lockedUntil.getTime() > nowMs) {
      continue;
    }

    // Reset counter after either a previous lockout expired or the 15-minute window elapsed.
    const lockExpired =
      existing.lockedUntil !== null && existing.lockedUntil.getTime() <= nowMs;
    const windowExpired =
      nowMs - existing.windowStart.getTime() >= RATE_LIMIT_WINDOW_MS;

    if (lockExpired || windowExpired) {
      await prisma.loginRateLimit.update({
        where: { key },
        data: {
          attempts: 1,
          windowStart: now,
          lockedUntil: null,
        },
      });
      continue;
    }

    const nextAttempts = existing.attempts + 1;
    const lockedUntil =
      nextAttempts >= MAX_LOGIN_ATTEMPTS
        ? new Date(nowMs + RATE_LIMIT_LOCKOUT_MS)
        : null;

    await prisma.loginRateLimit.update({
      where: { key },
      data: {
        attempts: nextAttempts,
        lockedUntil,
      },
    });
  }
}

/**
 * Clears rate-limit records for all provided keys after successful authentication.
 */
export async function clearLoginRateLimit(keys: string[]): Promise<void> {
  const uniqueKeys = normalizeKeys(keys);
  if (uniqueKeys.length === 0) {
    return;
  }

  await prisma.loginRateLimit.deleteMany({
    where: {
      key: { in: uniqueKeys },
    },
  });
}
