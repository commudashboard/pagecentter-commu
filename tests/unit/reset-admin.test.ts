import { describe, expect, test, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { verifyPassword } from "@/lib/auth/password";
import { resetAdminCredentials } from "../../prisma/reset-admin";

interface FakeAdmin {
  id: string;
  username: string;
  passwordHash: string;
}

function createFakeResetClient(initialAdmins: FakeAdmin[] = []) {
  const admins = initialAdmins.map((admin) => ({ ...admin }));
  let sessionDeleteCalls = 0;
  let rateLimitDeleteCalls = 0;

  const tx = {
    adminUser: {
      findMany: vi.fn(async () =>
        admins.map((admin) => ({ id: admin.id, username: admin.username })),
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { username?: string; passwordHash?: string };
        }) => {
          const found = admins.find((admin) => admin.id === where.id);
          if (!found) {
            throw new Error("Admin not found");
          }
          if (data.username !== undefined) found.username = data.username;
          if (data.passwordHash !== undefined)
            found.passwordHash = data.passwordHash;
          return { ...found };
        },
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { username: string; passwordHash: string };
        }) => {
          const created: FakeAdmin = {
            id: `admin_${admins.length + 1}`,
            username: data.username,
            passwordHash: data.passwordHash,
          };
          admins.push(created);
          return { ...created };
        },
      ),
    },
    adminSession: {
      deleteMany: vi.fn(async () => {
        sessionDeleteCalls += 1;
        return { count: 2 };
      }),
    },
    loginRateLimit: {
      deleteMany: vi.fn(async () => {
        rateLimitDeleteCalls += 1;
        return { count: 3 };
      }),
    },
  };

  const client = {
    $transaction: vi.fn(async (cb: (clientTx: typeof tx) => Promise<unknown>) =>
      cb(tx),
    ),
    $disconnect: vi.fn(async () => undefined),
  };

  return {
    client: client as unknown as PrismaClient,
    admins,
    getSessionDeleteCalls: () => sessionDeleteCalls,
    getRateLimitDeleteCalls: () => rateLimitDeleteCalls,
  };
}

describe("prisma/reset-admin.ts", () => {
  test("fails fast when username is empty or password is shorter than 10 characters", async () => {
    const { client } = createFakeResetClient();

    await expect(
      resetAdminCredentials({
        username: "   ",
        newPassword: "StrongPassword!123",
        client,
      }),
    ).rejects.toThrow(/ADMIN_USERNAME/);

    await expect(
      resetAdminCredentials({
        username: "admin",
        newPassword: "short999",
        client,
      }),
    ).rejects.toThrow(/ADMIN_NEW_PASSWORD/);

    await expect(
      resetAdminCredentials({
        username: "admin",
        newPassword: "          ",
        client,
      }),
    ).rejects.toThrow(/ADMIN_NEW_PASSWORD/);
  });

  test("creates admin with scrypt hash and clears rate limits when table is empty", async () => {
    const fake = createFakeResetClient([]);

    const result = await resetAdminCredentials({
      username: " commu ",
      newPassword: "CommuStrongPassword#2026",
      client: fake.client,
    });

    expect(result.action).toBe("created");
    expect(result.username).toBe("commu");
    expect(result.clearedRateLimits).toBe(3);
    expect(fake.admins).toHaveLength(1);
    expect(fake.admins[0].username).toBe("commu");
    await expect(
      verifyPassword("CommuStrongPassword#2026", fake.admins[0].passwordHash),
    ).resolves.toBe(true);
    expect(fake.getSessionDeleteCalls()).toBe(1);
    expect(fake.getRateLimitDeleteCalls()).toBe(1);
  });

  test("updates password for matching admin and revokes existing sessions", async () => {
    const fake = createFakeResetClient([
      { id: "adm-1", username: "admin", passwordHash: "old-hash" },
    ]);

    const result = await resetAdminCredentials({
      username: "admin",
      newPassword: "UpdatedStrongPassword!99",
      client: fake.client,
    });

    expect(result.action).toBe("updated");
    expect(result.username).toBe("admin");
    expect(result.revokedSessions).toBe(2);
    expect(fake.admins).toHaveLength(1);
    await expect(
      verifyPassword("UpdatedStrongPassword!99", fake.admins[0].passwordHash),
    ).resolves.toBe(true);
  });

  test("renames single existing admin seamlessly when syncing to a unified username", async () => {
    const fake = createFakeResetClient([
      { id: "adm-1", username: "admin", passwordHash: "old-hash" },
    ]);

    const result = await resetAdminCredentials({
      username: "commu",
      newPassword: "UnifiedCommuPassword!2026",
      client: fake.client,
    });

    expect(result.action).toBe("renamed");
    expect(result.previousUsername).toBe("admin");
    expect(result.username).toBe("commu");
    expect(fake.admins).toHaveLength(1);
    expect(fake.admins[0].username).toBe("commu");
    await expect(
      verifyPassword("UnifiedCommuPassword!2026", fake.admins[0].passwordHash),
    ).resolves.toBe(true);
  });
});
