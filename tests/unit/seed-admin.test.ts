import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { verifyPassword } from "@/lib/auth/password";
import { INITIAL_TEAM_MEMBERS, seedDatabase } from "../../prisma/seed";

function createFakeSeedClient(
  initialAdminCount: number,
  initialMemberCount = 4,
) {
  const createdAdmins: Array<{ username: string; passwordHash: string }> = [];
  const createdMembers: unknown[] = [];

  const client = {
    adminUser: {
      count: vi.fn(async () => initialAdminCount),
      create: vi.fn(
        async ({ data }: { data: { username: string; passwordHash: string } }) => {
          createdAdmins.push(data);
          return { id: "admin_1", ...data };
        },
      ),
    },
    siteSetting: {
      upsert: vi.fn(async () => ({})),
    },
    projectLink: {
      count: vi.fn(async () => 2),
      createMany: vi.fn(async () => ({ count: 0 })),
    },
    showcaseItem: {
      count: vi.fn(async () => 3),
      createMany: vi.fn(async () => ({ count: 0 })),
    },
    teamMember: {
      count: vi.fn(async () => initialMemberCount),
      createMany: vi.fn(async ({ data }: { data: unknown[] }) => {
        createdMembers.push(...data);
        return { count: data.length };
      }),
    },
    $disconnect: vi.fn(async () => undefined),
  };

  return {
    client: client as unknown as PrismaClient,
    mocks: client,
    createdAdmins,
    createdMembers,
  };
}

describe("prisma/seed.ts AdminUser seeding", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_INITIAL_PASSWORD;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  test("creates initial AdminUser with scrypt hash from env when 0 admins exist", async () => {
    process.env.ADMIN_USERNAME = "  rootadmin ";
    process.env.ADMIN_INITIAL_PASSWORD = "SeededStrongPassword!99";
    const { client, createdAdmins } = createFakeSeedClient(0);

    await seedDatabase(client);

    expect(createdAdmins).toHaveLength(1);
    expect(createdAdmins[0].username).toBe("rootadmin");
    expect(createdAdmins[0].passwordHash).toMatch(
      /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/,
    );
    await expect(
      verifyPassword("SeededStrongPassword!99", createdAdmins[0].passwordHash),
    ).resolves.toBe(true);
  });

  test("fails fast with clear error when 0 admins exist and env vars are missing", async () => {
    const { client, mocks } = createFakeSeedClient(0);

    await expect(seedDatabase(client)).rejects.toThrow(
      /ADMIN_USERNAME.*ADMIN_INITIAL_PASSWORD/,
    );
    expect(mocks.adminUser.create).not.toHaveBeenCalled();
  });

  test("skips AdminUser creation and env check when an admin already exists", async () => {
    const { client, mocks } = createFakeSeedClient(1);

    await seedDatabase(client);

    expect(mocks.adminUser.create).not.toHaveBeenCalled();
    expect(mocks.teamMember.createMany).not.toHaveBeenCalled();
  });

  test("idempotently seeds 4 sample TeamMember records only when TeamMember table is empty", async () => {
    const { client, mocks, createdMembers } = createFakeSeedClient(1, 0);

    await seedDatabase(client);

    expect(mocks.teamMember.createMany).toHaveBeenCalledTimes(1);
    expect(createdMembers).toHaveLength(4);
    expect(INITIAL_TEAM_MEMBERS).toHaveLength(4);
  });
});
