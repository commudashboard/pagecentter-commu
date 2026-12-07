import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { MAX_UPLOAD_BYTES } from "@/lib/security/upload-constants";

interface FakeTeamMember {
  id: string;
  name: string;
  role: string;
  department: string | null;
  bio: string | null;
  imageUrl: string | null;
  storageKey: string | null;
  sortOrder: number;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const {
  membersStore,
  mockCookieMap,
  mockStorage,
  mockPrisma,
  stateFlags,
} = vi.hoisted(() => {
  const members = new Map<string, FakeTeamMember>();
  const cookiesMap = new Map<string, string>();
  const validToken = "members-test-session-token-value-1234567890";
  const flags = {
    authenticated: true,
    failNextCreate: false,
    failNextUpdate: false,
    simulateMissingTable: false,
    validTokenHash: "",
    validToken,
  };
  let seq = 1;

  const storageObj = {
    upload: vi.fn(
      async (
        _buffer: Buffer,
        options: { mimeType: string; ext: "jpg" | "png" | "webp" },
      ) => {
        const key = `660e8400-e29b-41d4-a716-44665544000${seq++}.${options.ext}`;
        return {
          url: `/api/uploads/${key}`,
          storageKey: key,
        };
      },
    ),
    delete: vi.fn(async () => undefined),
  };

  function throwIfMissingTable() {
    if (flags.simulateMissingTable) {
      throw Object.assign(new Error("TeamMember table missing"), {
        code: "P2021",
      });
    }
  }

  const teamMemberApi = {
    findMany: vi.fn(async (args?: { where?: { id?: { in?: string[] } } }) => {
      throwIfMissingTable();
      let rows = Array.from(members.values());
      if (args?.where?.id?.in) {
        const idSet = new Set(args.where.id.in);
        rows = rows.filter((row) => idSet.has(row.id));
      }
      return rows
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((row) => ({ ...row }));
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
      throwIfMissingTable();
      const found = members.get(where.id);
      return found ? { ...found } : null;
    }),
    aggregate: vi.fn(async () => {
      throwIfMissingTable();
      const maxSort = Array.from(members.values()).reduce<number | null>(
        (max, item) =>
          max === null || item.sortOrder > max ? item.sortOrder : max,
        null,
      );
      return { _max: { sortOrder: maxSort } };
    }),
    create: vi.fn(
      async ({
        data,
      }: {
        data: Partial<FakeTeamMember> & { name: string; role: string };
      }) => {
        throwIfMissingTable();
        if (flags.failNextCreate) {
          flags.failNextCreate = false;
          throw new Error("Simulated DB insert failure");
        }
        const now = new Date();
        const record: FakeTeamMember = {
          id: `mem_${seq++}`,
          name: data.name,
          role: data.role,
          department: data.department ?? null,
          bio: data.bio ?? null,
          imageUrl: data.imageUrl ?? null,
          storageKey: data.storageKey ?? null,
          sortOrder: data.sortOrder ?? 1,
          isVisible: data.isVisible ?? true,
          createdAt: now,
          updatedAt: now,
        };
        members.set(record.id, record);
        return { ...record };
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<FakeTeamMember>;
      }) => {
        throwIfMissingTable();
        if (flags.failNextUpdate) {
          flags.failNextUpdate = false;
          throw new Error("Simulated DB update failure");
        }
        const existing = members.get(where.id);
        if (!existing) throw new Error("Not found");
        const updated: FakeTeamMember = {
          ...existing,
          ...Object.fromEntries(
            Object.entries(data).filter(([, value]) => value !== undefined),
          ),
          updatedAt: new Date(),
        };
        members.set(where.id, updated);
        return { ...updated };
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      throwIfMissingTable();
      const existing = members.get(where.id);
      if (!existing) throw new Error("Not found");
      members.delete(where.id);
      return { ...existing };
    }),
  };

  const prismaObj = {
    teamMember: teamMemberApi,
    adminSession: {
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
        if (!flags.authenticated || where.tokenHash !== flags.validTokenHash) {
          return null;
        }
        return {
          id: "sess_members_1",
          tokenHash: flags.validTokenHash,
          userId: "admin_1",
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          user: { id: "admin_1", username: "admin" },
        };
      }),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    $transaction: vi.fn(async (cb: (tx: typeof prismaObj) => Promise<unknown>) =>
      cb(prismaObj),
    ),
  };

  return {
    membersStore: members,
    mockCookieMap: cookiesMap,
    mockStorage: storageObj,
    mockPrisma: prismaObj,
    stateFlags: flags,
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = mockCookieMap.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      mockCookieMap.set(name, value);
    },
    delete: (name: string) => {
      mockCookieMap.delete(name);
    },
  })),
}));

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/lib/storage", () => ({
  getStorageAdapter: () => mockStorage,
}));

import {
  GET as getMembers,
  POST as postMember,
} from "@/app/api/admin/members/route";
import {
  DELETE as deleteMember,
  PATCH as patchMember,
} from "@/app/api/admin/members/[id]/route";
import { POST as reorderMembers } from "@/app/api/admin/members/reorder/route";
import {
  extractMemberInitials,
  TeamMemberCard,
} from "@/components/portal/TeamMemberCard";
import { TeamMembersSection } from "@/components/portal/TeamMembersSection";
import { Navbar } from "@/components/portal/Navbar";
import { TeamMembersManager } from "@/components/admin/TeamMembersManager";
import { buildAdminHealthAlerts, DEFAULT_SITE_SETTINGS } from "@/components/admin/helpers";

const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde,
]);

const VALID_WEBP_BYTES = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

function makeMultipartRequest(
  url: string,
  method: "POST" | "PATCH",
  formData: FormData,
  origin = "http://localhost:3000",
) {
  return new Request(url, {
    method,
    headers: { host: "localhost:3000", origin },
    body: formData,
  });
}

function makeJsonRequest(
  url: string,
  method: "POST" | "PATCH" | "DELETE" | "GET",
  body?: unknown,
  origin = "http://localhost:3000",
) {
  const headers: Record<string, string> = { host: "localhost:3000", origin };
  if (body !== undefined) {
    headers["content-type"] = "application/json";
  }
  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("[UI-005] Team Members Admin APIs", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    membersStore.clear();
    mockCookieMap.clear();
    stateFlags.authenticated = true;
    stateFlags.failNextCreate = false;
    stateFlags.failNextUpdate = false;
    stateFlags.simulateMissingTable = false;
    stateFlags.validTokenHash = createHash("sha256")
      .update(stateFlags.validToken)
      .digest("hex");
    mockCookieMap.set(SESSION_COOKIE_NAME, stateFlags.validToken);
    mockStorage.upload.mockClear();
    mockStorage.delete.mockClear();

    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
      COOKIE_SECURE: "false",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  test("rejects unauthenticated requests with 401 and cross-origin CSRF POST with 403", async () => {
    stateFlags.authenticated = false;
    const unauthRes = await getMembers(
      makeJsonRequest("http://localhost:3000/api/admin/members", "GET"),
    );
    expect(unauthRes.status).toBe(401);

    stateFlags.authenticated = true;
    const fd = new FormData();
    fd.append("name", "สมชาย วัฒนากูล");
    fd.append("role", "หัวหน้าทีม");
    const csrfRes = await postMember(
      makeMultipartRequest(
        "http://localhost:3000/api/admin/members",
        "POST",
        fd,
        "https://evil.example",
      ),
    );
    expect(csrfRes.status).toBe(403);
  });

  test("creates a member without photo (monogram fallback) and lists members ordered by sortOrder", async () => {
    const fd = new FormData();
    fd.append("name", "สมชาย วัฒนากูล");
    fd.append("role", "หัวหน้าทีมปฏิบัติการสื่อสาร");
    fd.append("department", "Command Operations");
    fd.append("bio", "ดูแลระบบสื่อสารองค์กร");
    fd.append("isVisible", "true");

    const createRes = await postMember(
      makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", fd),
    );
    expect(createRes.status).toBe(201);
    const createdPayload = await createRes.json();
    expect(createdPayload.member.name).toBe("สมชาย วัฒนากูล");
    expect(createdPayload.member.imageUrl).toBeNull();
    expect(createdPayload.member.storageKey).toBeNull();
    expect(mockStorage.upload).not.toHaveBeenCalled();

    const listRes = await getMembers(
      makeJsonRequest("http://localhost:3000/api/admin/members", "GET"),
    );
    expect(listRes.status).toBe(200);
    const listPayload = await listRes.json();
    expect(listPayload.members).toHaveLength(1);
  });

  test("validates optional uploaded portrait: rejects SVG and >4MB, accepts valid PNG, and rolls back storage on DB failure", async () => {
    const svgForm = new FormData();
    svgForm.append("name", "ทดสอบ");
    svgForm.append("role", "วิศวกร");
    svgForm.append(
      "file",
      new File(["<svg><script>alert(1)</script></svg>"], "avatar.svg", {
        type: "image/svg+xml",
      }),
    );
    const svgRes = await postMember(
      makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", svgForm),
    );
    expect(svgRes.status).toBe(400);
    expect(mockStorage.upload).not.toHaveBeenCalled();

    const hugeForm = new FormData();
    hugeForm.append("name", "ทดสอบ");
    hugeForm.append("role", "วิศวกร");
    hugeForm.append(
      "file",
      new File([Buffer.alloc(MAX_UPLOAD_BYTES + 1)], "huge.png", {
        type: "image/png",
      }),
    );
    const hugeRes = await postMember(
      makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", hugeForm),
    );
    expect(hugeRes.status).toBe(413);

    // Valid PNG but DB create fails -> uploaded file must be rolled back
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    stateFlags.failNextCreate = true;
    const failForm = new FormData();
    failForm.append("name", "ณัฐิดา พรหมพิทักษ์");
    failForm.append("role", "ผู้เชี่ยวชาญ");
    failForm.append(
      "file",
      new File([VALID_PNG_BYTES], "portrait.png", { type: "image/png" }),
    );
    const failRes = await postMember(
      makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", failForm),
    );
    expect(failRes.status).toBe(500);
    expect(mockStorage.upload).toHaveBeenCalledTimes(1);
    expect(mockStorage.delete).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();

    // Valid PNG succeeds
    const okForm = new FormData();
    okForm.append("name", "ณัฐิดา พรหมพิทักษ์");
    okForm.append("role", "ผู้เชี่ยวชาญ");
    okForm.append(
      "file",
      new File([VALID_PNG_BYTES], "portrait.png", { type: "image/png" }),
    );
    const okRes = await postMember(
      makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", okForm),
    );
    expect(okRes.status).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.member.imageUrl).toMatch(/^\/api\/uploads\/.*\.png$/);
    expect(okJson.member.storageKey).toBeTruthy();
  });

  test("PATCH replaces photo safely (rolls back new file on DB fail, deletes old file ONLY after DB success) and supports JSON visibility toggle + photo removal", async () => {
    const createForm = new FormData();
    createForm.append("name", "กิตติพงศ์ เจริญสุข");
    createForm.append("role", "วิศวกรระบบ");
    createForm.append(
      "file",
      new File([VALID_PNG_BYTES], "old.png", { type: "image/png" }),
    );
    const createRes = await postMember(
      makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", createForm),
    );
    const { member: created } = await createRes.json();
    const oldKey = created.storageKey as string;

    // 1) DB failure during replacement must roll back NEW upload and preserve OLD key
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    stateFlags.failNextUpdate = true;
    const failPatchForm = new FormData();
    failPatchForm.append("name", "กิตติพงศ์ แก้ไขไม่สำเร็จ");
    failPatchForm.append(
      "file",
      new File([VALID_WEBP_BYTES], "new.webp", { type: "image/webp" }),
    );
    const failPatchRes = await patchMember(
      makeMultipartRequest(
        `http://localhost:3000/api/admin/members/${created.id}`,
        "PATCH",
        failPatchForm,
      ),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(failPatchRes.status).toBe(500);
    // Deleted the failed new webp upload, NOT the old PNG key
    expect(mockStorage.delete).toHaveBeenCalledTimes(1);
    expect(mockStorage.delete).not.toHaveBeenCalledWith(oldKey);
    errSpy.mockRestore();

    // 2) Successful replacement deletes oldKey ONLY AFTER DB update succeeds
    mockStorage.delete.mockClear();
    const replaceForm = new FormData();
    replaceForm.append("name", "กิตติพงศ์ เจริญสุข (อัปเดต)");
    replaceForm.append(
      "file",
      new File([VALID_WEBP_BYTES], "new.webp", { type: "image/webp" }),
    );
    const replaceRes = await patchMember(
      makeMultipartRequest(
        `http://localhost:3000/api/admin/members/${created.id}`,
        "PATCH",
        replaceForm,
      ),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(replaceRes.status).toBe(200);
    const { member: replaced } = await replaceRes.json();
    expect(replaced.imageUrl).toMatch(/\.webp$/);
    expect(mockStorage.delete).toHaveBeenCalledWith(oldKey);
    const replacedKey = replaced.storageKey as string;

    // 3) JSON quick visibility toggle leaves photo untouched
    mockStorage.delete.mockClear();
    const toggleRes = await patchMember(
      makeJsonRequest(
        `http://localhost:3000/api/admin/members/${created.id}`,
        "PATCH",
        { isVisible: false },
      ),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(toggleRes.status).toBe(200);
    const { member: toggled } = await toggleRes.json();
    expect(toggled.isVisible).toBe(false);
    expect(toggled.storageKey).toBe(replacedKey);
    expect(mockStorage.delete).not.toHaveBeenCalled();

    // 4) removePhoto clears imageUrl/storageKey and deletes replacedKey
    const removeForm = new FormData();
    removeForm.append("removePhoto", "true");
    const removeRes = await patchMember(
      makeMultipartRequest(
        `http://localhost:3000/api/admin/members/${created.id}`,
        "PATCH",
        removeForm,
      ),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(removeRes.status).toBe(200);
    const { member: cleared } = await removeRes.json();
    expect(cleared.imageUrl).toBeNull();
    expect(cleared.storageKey).toBeNull();
    expect(mockStorage.delete).toHaveBeenCalledWith(replacedKey);
  });

  test("reorders members transactionally and deletes member with storage cleanup", async () => {
    const fd1 = new FormData();
    fd1.append("name", "สมาชิกหนึ่ง");
    fd1.append("role", "ตำแหน่งหนึ่ง");
    const r1 = await (
      await postMember(
        makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", fd1),
      )
    ).json();

    const fd2 = new FormData();
    fd2.append("name", "สมาชิกสอง");
    fd2.append("role", "ตำแหน่งสอง");
    fd2.append(
      "file",
      new File([VALID_PNG_BYTES], "m2.png", { type: "image/png" }),
    );
    const r2 = await (
      await postMember(
        makeMultipartRequest("http://localhost:3000/api/admin/members", "POST", fd2),
      )
    ).json();

    const reorderRes = await reorderMembers(
      makeJsonRequest("http://localhost:3000/api/admin/members/reorder", "POST", {
        ids: [r2.member.id, r1.member.id],
      }),
    );
    expect(reorderRes.status).toBe(200);
    const reorderedJson = await reorderRes.json();
    expect(reorderedJson.members.map((m: { id: string }) => m.id)).toEqual([
      r2.member.id,
      r1.member.id,
    ]);

    mockStorage.delete.mockClear();
    const deleteRes = await deleteMember(
      makeJsonRequest(
        `http://localhost:3000/api/admin/members/${r2.member.id}`,
        "DELETE",
      ),
      { params: Promise.resolve({ id: r2.member.id }) },
    );
    expect(deleteRes.status).toBe(200);
    expect(mockStorage.delete).toHaveBeenCalledWith(r2.member.storageKey);
  });

  test("returns HTTP 503 with clear Thai instructions when TeamMember table is missing (P2021)", async () => {
    stateFlags.simulateMissingTable = true;
    const res = await getMembers(
      makeJsonRequest("http://localhost:3000/api/admin/members", "GET"),
    );
    expect(res.status).toBe(503);
    const payload = await res.json();
    expect(payload.error).toContain("prisma db push");
  });
});

describe("[UI-005] Portal TeamMembersSection, TeamMemberCard, and Admin UI contracts", () => {
  test("extractMemberInitials handles Thai grapheme clusters, leading Thai vowels, and Latin names cleanly", () => {
    expect(extractMemberInitials("สมชาย วัฒนากูล")).toBe("สวั");
    expect(extractMemberInitials("สมชาย ใจดี")).toBe("สจ");
    expect(extractMemberInitials("ณัฐิดา พรหมพิทักษ์")).toBe("ณัพ");
    expect(extractMemberInitials("เอกชัย แสงทอง")).toBe("อส");
    expect(extractMemberInitials("Alex Tan")).toBe("AT");
    expect(extractMemberInitials("กิตติพงศ์")).toBe("กิต");
    expect(extractMemberInitials("   ")).toBe("");
  });

  test("TeamMembersSection hides completely when 0 visible members exist and renders editorial 4/2/1 framed grid when visible", () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(TeamMembersSection, { members: [] }),
    );
    expect(emptyHtml).toBe("");

    const allHiddenHtml = renderToStaticMarkup(
      createElement(TeamMembersSection, {
        members: [
          {
            id: "m-hidden",
            name: "ซ่อนอยู่",
            role: "ตำแหน่ง",
            department: null,
            bio: null,
            imageUrl: null,
            sortOrder: 1,
            isVisible: false,
          },
        ],
      }),
    );
    expect(allHiddenHtml).toBe("");

    const renderedHtml = renderToStaticMarkup(
      createElement(TeamMembersSection, {
        members: [
          {
            id: "m-1",
            name: "สมชาย วัฒนากูล",
            role: "หัวหน้าทีมปฏิบัติการสื่อสาร",
            department: "Command Operations",
            bio: "ดูแลภาพรวมการประสานงานระบบสื่อสารองค์กร",
            imageUrl: "/api/uploads/550e8400-e29b-41d4-a716-446655440001.png",
            sortOrder: 1,
            isVisible: true,
          },
          {
            id: "m-2",
            name: "ณัฐิดา พรหมพิทักษ์",
            role: "ผู้เชี่ยวชาญระบบห้องประชุม",
            department: "Infrastructure",
            bio: null,
            imageUrl: null,
            sortOrder: 2,
            isVisible: true,
          },
        ],
      }),
    );

    expect(renderedHtml).toContain('id="team"');
    expect(renderedHtml).toContain("bg-[#F5F3F6]");
    expect(renderedHtml).toContain("TEAM MEMBERS");
    expect(renderedHtml).toContain("สมาชิกทีม");
    expect(renderedHtml).toContain("lg:grid-cols-4");
    expect(renderedHtml).toContain("sm:grid-cols-2");
    expect(renderedHtml).toContain("aspect-[4/5]");
    expect(renderedHtml).toContain("w-[96px]");
    expect(renderedHtml).toContain("h-[120px]");
    expect(renderedHtml).toContain("object-cover object-top");
    expect(renderedHtml).toContain('alt=""');
    expect(renderedHtml).toContain("สมชาย วัฒนากูล");
    expect(renderedHtml).toContain("ณัพ");
    expect(renderedHtml).toContain("Command Operations");
    expect(renderedHtml).toContain("font-display");
    expect(renderedHtml).toContain("font-semibold");
    expect(renderedHtml).not.toContain("font-serif");
  });

  test("TeamMemberCard rejects unsafe javascript: image URLs and falls back to monogram", () => {
    const html = renderToStaticMarkup(
      createElement(TeamMemberCard, {
        member: {
          name: "Alex Tan",
          role: "Security Lead",
          department: "Ops",
          bio: "Protects upload validation.",
          imageUrl: "javascript:alert(1)",
        },
      }),
    );

    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<img");
    expect(html).toContain("AT");
    expect(html).toContain('aria-hidden="true"');
  });

  test("Navbar includes #team anchor link only when showTeamNav is true", () => {
    const withoutTeam = renderToStaticMarkup(
      createElement(Navbar, {
        siteTitle: "Communication_center",
        showTeamNav: false,
      }),
    );
    expect(withoutTeam).not.toContain('href="#team"');

    const withTeam = renderToStaticMarkup(
      createElement(Navbar, {
        siteTitle: "Communication_center",
        showTeamNav: true,
      }),
    );
    expect(withTeam).toContain('href="#team"');
    expect(withTeam).toContain("สมาชิกทีม");
  });

  test("TeamMembersManager renders xl:grid-cols-12 split workspace, live TeamMemberCard preview, empty CTA, and post-delete focus management", () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(TeamMembersManager, {
        members: [],
        onMembersChange: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );
    expect(emptyHtml).toContain("xl:grid-cols-12");
    expect(emptyHtml).toContain("xl:col-span-5");
    expect(emptyHtml).toContain("2xl:col-span-4");
    expect(emptyHtml).toContain("xl:col-span-7");
    expect(emptyHtml).toContain("2xl:col-span-8");
    expect(emptyHtml).toContain("ตัวอย่างการ์ดบนหน้าเว็บ");
    expect(emptyHtml).toContain("เพิ่มสมาชิกคนแรก");

    const populatedHtml = renderToStaticMarkup(
      createElement(TeamMembersManager, {
        members: [
          {
            id: "mem-1",
            name: "สมชาย วัฒนากูล",
            role: "หัวหน้าทีม",
            department: "Command Operations",
            bio: "ดูแลระบบสื่อสาร",
            imageUrl: null,
            storageKey: null,
            sortOrder: 1,
            isVisible: true,
            createdAt: "2026-12-07T00:00:00.000Z",
            updatedAt: "2026-12-07T00:00:00.000Z",
          },
        ],
        onMembersChange: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );
    expect(populatedHtml).toContain("สมชาย วัฒนากูล");
    expect(populatedHtml).toContain("แสดงบนหน้าเว็บ");
    expect(populatedHtml).toContain("min-h-[44px]");

    const managerSource = readFileSync(
      path.join(process.cwd(), "src/components/admin/TeamMembersManager.tsx"),
      "utf8",
    );
    expect(managerSource).toContain("ConfirmDialog");
    expect(managerSource).toContain("TeamMemberCard");
    expect(managerSource).toContain("rosterHeadingRef");

    const alerts = buildAdminHealthAlerts({
      settings: DEFAULT_SITE_SETTINGS,
      links: [],
      showcase: [],
      members: [
        {
          id: "mem-1",
          name: "ซ่อนไว้",
          role: "ทดสอบ",
          department: null,
          bio: null,
          imageUrl: null,
          storageKey: null,
          sortOrder: 1,
          isVisible: false,
          createdAt: "2026-12-07T00:00:00.000Z",
          updatedAt: "2026-12-07T00:00:00.000Z",
        },
      ],
    });
    expect(alerts.some((alert) => alert.id === "hidden-members")).toBe(true);
  });
});
