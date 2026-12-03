import crypto from "node:crypto";
import { isIP } from "node:net";
import { prisma } from "@/lib/db";

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_LOCKOUT_MS = 15 * 60 * 1000;
export const MAX_LOGIN_ATTEMPTS = 5;
export const MAX_IP_HEADER_LENGTH = 64;

const IP_HEADER_PRECEDENCE = [
  "x-vercel-forwarded-for",
  "x-real-ip",
  "x-forwarded-for",
] as const;

export type RateLimitStatus =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; lockedUntil: Date };

function normalizeKeys(keys: string[]): string[] {
  return [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
}

function isValidPort(portRaw: string): boolean {
  if (!/^\d{1,5}$/.test(portRaw)) {
    return false;
  }
  const portNum = Number(portRaw);
  return portNum >= 1 && portNum <= 65535;
}

function normalizeCandidateIp(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_IP_HEADER_LENGTH) {
    return null;
  }

  if (isIP(trimmed) !== 0) {
    return trimmed;
  }

  // Handle bracketed IPv6 with optional port, e.g. [2001:db8::1]:8443
  if (trimmed.startsWith("[")) {
    const bracketMatch = /^\[([^\]]+)\](?::(\d{1,5}))?$/.exec(trimmed);
    if (
      bracketMatch &&
      isIP(bracketMatch[1]) === 6 &&
      (!bracketMatch[2] || isValidPort(bracketMatch[2]))
    ) {
      return bracketMatch[1];
    }
    return null;
  }

  // Handle IPv4 with optional port, e.g. 203.0.113.10:54321
  const ipv4PortMatch = /^([^:]+):(\d{1,5})$/.exec(trimmed);
  if (
    ipv4PortMatch &&
    isIP(ipv4PortMatch[1]) === 4 &&
    isValidPort(ipv4PortMatch[2])
  ) {
    return ipv4PortMatch[1];
  }

  return null;
}

/**
 * Extracts and validates a bounded client IP address (`<= 64` chars) from
 * reverse-proxy headers (`x-vercel-forwarded-for` -> `x-real-ip` ->
 * `x-forwarded-for`), falling back to `"unknown"`.
 */
export function getClientIp(request: Request): string {
  for (const headerName of IP_HEADER_PRECEDENCE) {
    const rawHeader = request.headers.get(headerName);
    if (!rawHeader) {
      continue;
    }

    const candidates = rawHeader.slice(0, 1024).split(",", 16);
    for (const candidate of candidates) {
      const validIp = normalizeCandidateIp(candidate);
      if (validIp) {
        return validIp;
      }
    }
  }

  return "unknown";
}

/**
 * Builds normalized rate-limit keys for both source IP and target username.
 */
export function buildLoginRateLimitKeys(
  request: Request,
  username: string,
): string[] {
  const ip = getClientIp(request);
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
 * Atomically records a failed login attempt for each rate-limit key in a
 * single PostgreSQL upsert query, resetting expired windows/lockouts and
 * locking for 15 minutes when attempts reach `MAX_LOGIN_ATTEMPTS`.
 */
export async function recordFailedLogin(keys: string[]): Promise<void> {
  const uniqueKeys = normalizeKeys(keys);
  if (uniqueKeys.length === 0) {
    return;
  }

  const now = new Date();
  const nowMs = now.getTime();
  const windowCutoff = new Date(nowMs - RATE_LIMIT_WINDOW_MS);
  const lockoutUntilTarget = new Date(nowMs + RATE_LIMIT_LOCKOUT_MS);

  for (const key of uniqueKeys) {
    const id = crypto.randomUUID();
    await prisma.$queryRaw<Array<{ attempts: number; lockedUntil: Date | null }>>`
      INSERT INTO "LoginRateLimit" ("id", "key", "attempts", "windowStart", "lockedUntil", "updatedAt")
      VALUES (${id}, ${key}, 1, ${now}, NULL, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "attempts" = CASE
          WHEN "LoginRateLimit"."lockedUntil" IS NOT NULL AND "LoginRateLimit"."lockedUntil" > ${now}
            THEN "LoginRateLimit"."attempts"
          WHEN ("LoginRateLimit"."lockedUntil" IS NOT NULL AND "LoginRateLimit"."lockedUntil" <= ${now})
            OR "LoginRateLimit"."windowStart" <= ${windowCutoff}
            THEN 1
          ELSE "LoginRateLimit"."attempts" + 1
        END,
        "windowStart" = CASE
          WHEN "LoginRateLimit"."lockedUntil" IS NOT NULL AND "LoginRateLimit"."lockedUntil" > ${now}
            THEN "LoginRateLimit"."windowStart"
          WHEN ("LoginRateLimit"."lockedUntil" IS NOT NULL AND "LoginRateLimit"."lockedUntil" <= ${now})
            OR "LoginRateLimit"."windowStart" <= ${windowCutoff}
            THEN ${now}
          ELSE "LoginRateLimit"."windowStart"
        END,
        "lockedUntil" = CASE
          WHEN "LoginRateLimit"."lockedUntil" IS NOT NULL AND "LoginRateLimit"."lockedUntil" > ${now}
            THEN "LoginRateLimit"."lockedUntil"
          WHEN ("LoginRateLimit"."lockedUntil" IS NOT NULL AND "LoginRateLimit"."lockedUntil" <= ${now})
            OR "LoginRateLimit"."windowStart" <= ${windowCutoff}
            THEN NULL
          WHEN "LoginRateLimit"."attempts" + 1 >= ${MAX_LOGIN_ATTEMPTS}
            THEN ${lockoutUntilTarget}
          ELSE NULL
        END,
        "updatedAt" = ${now}
      RETURNING "attempts", "lockedUntil"
    `;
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
