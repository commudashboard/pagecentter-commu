import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

export interface ResetAdminResult {
  action: "created" | "updated" | "renamed";
  username: string;
  previousUsername?: string;
  revokedSessions: number;
  clearedRateLimits: number;
}

export interface ResetAdminOptions {
  username?: string;
  newPassword?: string;
  client?: PrismaClient;
}

/**
 * Resets or creates the AdminUser credentials (using the app's scrypt hasher),
 * revokes active sessions for that admin, and clears LoginRateLimit lockouts
 * atomically inside a Prisma transaction.
 */
export async function resetAdminCredentials(
  options: ResetAdminOptions = {},
): Promise<ResetAdminResult> {
  const rawUsername = options.username ?? process.env.ADMIN_USERNAME;
  const rawPassword = options.newPassword ?? process.env.ADMIN_NEW_PASSWORD;

  const username = rawUsername?.trim() ?? "";
  if (username.length === 0 || username.length > 128) {
    throw new Error(
      "ADMIN_USERNAME is required and must be 1-128 non-empty characters.",
    );
  }

  if (
    typeof rawPassword !== "string" ||
    rawPassword.length < 10 ||
    rawPassword.length > 1024 ||
    rawPassword.trim().length === 0
  ) {
    throw new Error(
      "ADMIN_NEW_PASSWORD is required and must be at least 10 characters (not all whitespace).",
    );
  }

  const ownsClient = !options.client;
  const db = options.client ?? new PrismaClient();

  try {
    const passwordHash = await hashPassword(rawPassword);

    return await db.$transaction(async (tx) => {
      const existingAdmins = await tx.adminUser.findMany({
        orderBy: { createdAt: "asc" },
        select: { id: true, username: true },
      });

      const exactMatch = existingAdmins.find(
        (admin) => admin.username === username,
      );

      let targetUserId: string;
      let action: ResetAdminResult["action"];
      let previousUsername: string | undefined;

      if (exactMatch) {
        await tx.adminUser.update({
          where: { id: exactMatch.id },
          data: { passwordHash },
        });
        targetUserId = exactMatch.id;
        action = "updated";
      } else if (existingAdmins.length === 1) {
        const single = existingAdmins[0];
        await tx.adminUser.update({
          where: { id: single.id },
          data: { username, passwordHash },
        });
        targetUserId = single.id;
        action = "renamed";
        previousUsername = single.username;
      } else {
        const created = await tx.adminUser.create({
          data: { username, passwordHash },
        });
        targetUserId = created.id;
        action = "created";
      }

      const revoked = await tx.adminSession.deleteMany({
        where: { userId: targetUserId },
      });
      const cleared = await tx.loginRateLimit.deleteMany({});

      return {
        action,
        username,
        previousUsername,
        revokedSessions: revoked.count,
        clearedRateLimits: cleared.count,
      };
    });
  } finally {
    if (ownsClient) {
      await db.$disconnect();
    }
  }
}

function describeDatabaseTarget(url: string | undefined): string {
  if (!url) {
    return "default (.env)";
  }
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return "configured DATABASE_URL";
  }
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectExecution) {
  resetAdminCredentials()
    .then((result) => {
      const target = describeDatabaseTarget(process.env.DATABASE_URL);
      const actionText =
        result.action === "renamed"
          ? `Renamed admin "${result.previousUsername}" -> "${result.username}" and updated password`
          : result.action === "updated"
            ? `Updated password for admin "${result.username}"`
            : `Created admin "${result.username}"`;

      console.log(`[admin:reset] Target DB: ${target}`);
      console.log(`[admin:reset] ${actionText}`);
      console.log(
        `[admin:reset] Revoked sessions: ${result.revokedSessions}, cleared rate-limit locks: ${result.clearedRateLimits}`,
      );
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[admin:reset] Failed: ${message}`);
      process.exitCode = 1;
    });
}
