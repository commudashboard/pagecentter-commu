import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";

export const SESSION_COOKIE_NAME = "cc_admin_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface SessionAdmin {
  id: string;
  username: string;
}

export interface SessionMetadata {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface CreatedSession {
  rawToken: string;
  sessionId: string;
  expiresAt: Date;
}

export interface VerifiedSession {
  admin: SessionAdmin;
  sessionId: string;
  expiresAt: Date;
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Creates a new DB-backed admin session using 32 random bytes (base64url)
 * while persisting only its SHA-256 hash.
 */
export async function createSession(
  userId: string,
  meta?: SessionMetadata,
): Promise<CreatedSession> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const session = await prisma.adminSession.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
    },
  });

  return {
    rawToken,
    sessionId: session.id,
    expiresAt: session.expiresAt,
  };
}

/**
 * Validates a raw session token against the DB and rejects expired sessions.
 */
export async function verifySessionToken(
  rawToken: string,
): Promise<VerifiedSession | null> {
  if (typeof rawToken !== "string" || rawToken.trim().length === 0) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          username: true,
        },
      },
    },
  });

  if (!session || !session.user) {
    return null;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  return {
    admin: {
      id: session.user.id,
      username: session.user.username,
    },
    sessionId: session.id,
    expiresAt: session.expiresAt,
  };
}

/**
 * Revokes a single session matching the given raw token, if present.
 */
export async function revokeSessionByToken(rawToken: string): Promise<void> {
  if (typeof rawToken !== "string" || rawToken.trim().length === 0) {
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  await prisma.adminSession.deleteMany({
    where: { tokenHash },
  });
}

/**
 * Revokes all active sessions for a user except `keepSessionId`.
 * Accepts an optional Prisma transaction client for atomic multi-step updates.
 */
export async function revokeOtherSessions(
  userId: string,
  keepSessionId: string,
  client: Pick<Prisma.TransactionClient, "adminSession"> = prisma,
): Promise<void> {
  await client.adminSession.deleteMany({
    where: {
      userId,
      id: { not: keepSessionId },
    },
  });
}

/**
 * Resolves the currently authenticated admin from Next.js request cookies.
 */
export async function getCurrentAdmin(): Promise<{
  admin: SessionAdmin;
  sessionId: string;
} | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const verified = await verifySessionToken(rawToken);
  if (!verified) {
    return null;
  }

  return {
    admin: verified.admin,
    sessionId: verified.sessionId,
  };
}

/**
 * Builds cookie attributes for `cc_admin_session` using `COOKIE_SECURE`.
 */
export function buildSessionCookieOptions(expiresAt: Date): {
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  secure: boolean;
  expires: Date;
} {
  const env = getEnv();
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: env.COOKIE_SECURE,
    expires: expiresAt,
  };
}
