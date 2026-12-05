import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { MAX_UPLOAD_BYTES } from "@/lib/security/upload-constants";

interface FakeProjectLink {
  id: string;
  title: string;
  description: string;
  url: string;
  iconKey: string;
  badgeText: string | null;
  sortOrder: number;
  isVisible: boolean;
  openInNewTab: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface FakeShowcaseItem {
  id: string;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
  storageKey: string | null;
  sortOrder: number;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface FakeSiteSetting {
  id: string;
  siteTitle: string;
  heroBadge: string;
  heroHeadline: string;
  heroSubtitle: string;
  announcementText: string;
  announcementVisible: boolean;
  projectsTitle: string;
  projectsSubtitle: string;
  galleryTitle: string;
  gallerySubtitle: string;
  footerText: string;
  featuredVideoEnabled: boolean;
  featuredVideoUrl: string;
  featuredVideoEyebrow: string;
  featuredVideoTitle: string;
  featuredVideoCaption: string;
  featuredVideoLoop: boolean;
  updatedAt: Date;
}

const {
  linksStore,
  showcaseStore,
  settingsStore,
  mockCookieMap,
  mockStorage,
  mockGetStorageAdapter,
  mockPrisma,
  stateFlags,
} = vi.hoisted(() => {
  const links = new Map<string, FakeProjectLink>();
  const showcase = new Map<string, FakeShowcaseItem>();
  const settings = new Map<string, FakeSiteSetting>();
  const cookiesMap = new Map<string, string>();
  const validToken = "admin-test-session-token-value-1234567890";
  const flags = {
    authenticated: true,
    failNextShowcaseCreate: false,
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
        const key = `550e8400-e29b-41d4-a716-44665544000${seq++}.${options.ext}`;
        return {
          url: `/api/uploads/${key}`,
          storageKey: key,
        };
      },
    ),
    delete: vi.fn(async () => undefined),
  };

  const getStorageMock = vi.fn(() => storageObj);

  const projectLinkApi = {
    findMany: vi.fn(async (args?: { where?: { id?: { in?: string[] } } }) => {
      let rows = Array.from(links.values());
      if (args?.where?.id?.in) {
        const idSet = new Set(args.where.id.in);
        rows = rows.filter((r) => idSet.has(r.id));
      }
      return rows
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((r) => ({ ...r }));
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
      const found = links.get(where.id);
      return found ? { ...found } : null;
    }),
    aggregate: vi.fn(async () => {
      const maxSort = Array.from(links.values()).reduce<number | null>(
        (max, item) => (max === null || item.sortOrder > max ? item.sortOrder : max),
        null,
      );
      return { _max: { sortOrder: maxSort } };
    }),
    create: vi.fn(async ({ data }: { data: Partial<FakeProjectLink> & { title: string; url: string } }) => {
      const now = new Date();
      const record: FakeProjectLink = {
        id: `link_${seq++}`,
        title: data.title,
        description: data.description ?? "",
        url: data.url,
        iconKey: data.iconKey ?? "Globe",
        badgeText: data.badgeText ?? null,
        sortOrder: data.sortOrder ?? 1,
        isVisible: data.isVisible ?? true,
        openInNewTab: data.openInNewTab ?? true,
        createdAt: now,
        updatedAt: now,
      };
      links.set(record.id, record);
      return { ...record };
    }),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<FakeProjectLink>;
      }) => {
        const existing = links.get(where.id);
        if (!existing) throw new Error("Not found");
        const updated: FakeProjectLink = {
          ...existing,
          ...Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          ),
          updatedAt: new Date(),
        };
        links.set(where.id, updated);
        return { ...updated };
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const existing = links.get(where.id);
      if (!existing) throw new Error("Not found");
      links.delete(where.id);
      return { ...existing };
    }),
  };

  const showcaseItemApi = {
    findMany: vi.fn(async (args?: { where?: { id?: { in?: string[] } } }) => {
      let rows = Array.from(showcase.values());
      if (args?.where?.id?.in) {
        const idSet = new Set(args.where.id.in);
        rows = rows.filter((r) => idSet.has(r.id));
      }
      return rows
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((r) => ({ ...r }));
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
      const found = showcase.get(where.id);
      return found ? { ...found } : null;
    }),
    aggregate: vi.fn(async () => {
      const maxSort = Array.from(showcase.values()).reduce<number | null>(
        (max, item) => (max === null || item.sortOrder > max ? item.sortOrder : max),
        null,
      );
      return { _max: { sortOrder: maxSort } };
    }),
    create: vi.fn(
      async ({
        data,
      }: {
        data: Partial<FakeShowcaseItem> & { title: string; imageUrl: string };
      }) => {
        if (flags.failNextShowcaseCreate) {
          flags.failNextShowcaseCreate = false;
          throw new Error("Simulated DB insert failure");
        }
        const now = new Date();
        const record: FakeShowcaseItem = {
          id: `show_${seq++}`,
          title: data.title,
          caption: data.caption ?? "",
          category: data.category ?? "General",
          imageUrl: data.imageUrl,
          storageKey: data.storageKey ?? null,
          sortOrder: data.sortOrder ?? 1,
          isVisible: data.isVisible ?? true,
          createdAt: now,
          updatedAt: now,
        };
        showcase.set(record.id, record);
        return { ...record };
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<FakeShowcaseItem>;
      }) => {
        const existing = showcase.get(where.id);
        if (!existing) throw new Error("Not found");
        const updated: FakeShowcaseItem = {
          ...existing,
          ...Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          ),
          updatedAt: new Date(),
        };
        showcase.set(where.id, updated);
        return { ...updated };
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const existing = showcase.get(where.id);
      if (!existing) throw new Error("Not found");
      showcase.delete(where.id);
      return { ...existing };
    }),
  };

  const siteSettingApi = {
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
      const row = settings.get(where.id);
      return row ? { ...row } : null;
    }),
    upsert: vi.fn(
      async ({
        where,
        update,
        create,
      }: {
        where: { id: string };
        update: Partial<FakeSiteSetting>;
        create: Omit<FakeSiteSetting, "updatedAt">;
      }) => {
        const existing = settings.get(where.id);
        const now = new Date();
        if (existing) {
          const updated: FakeSiteSetting = {
            ...existing,
            ...Object.fromEntries(
              Object.entries(update).filter(([, v]) => v !== undefined),
            ),
            updatedAt: now,
          };
          settings.set(where.id, updated);
          return { ...updated };
        }
        const created: FakeSiteSetting = {
          ...create,
          updatedAt: now,
        };
        settings.set(where.id, created);
        return { ...created };
      },
    ),
  };

  const prismaObj = {
    adminSession: {
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
        if (!flags.authenticated || where.tokenHash !== flags.validTokenHash) {
          return null;
        }
        return {
          id: "sess_1",
          tokenHash: flags.validTokenHash,
          userId: "admin_1",
          expiresAt: new Date(Date.now() + 60_000),
          user: { id: "admin_1", username: "admin" },
        };
      }),
    },
    projectLink: projectLinkApi,
    showcaseItem: showcaseItemApi,
    siteSetting: siteSettingApi,
    $transaction: vi.fn(async (fn: (tx: typeof prismaObj) => Promise<unknown>) =>
      fn(prismaObj),
    ),
  };

  return {
    linksStore: links,
    showcaseStore: showcase,
    settingsStore: settings,
    mockCookieMap: cookiesMap,
    mockStorage: storageObj,
    mockGetStorageAdapter: getStorageMock,
    mockPrisma: prismaObj,
    stateFlags: flags,
  };
});

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = mockCookieMap.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  })),
}));

vi.mock("@/lib/storage", () => ({
  getStorageAdapter: mockGetStorageAdapter,
}));

import { GET as linksGet, POST as linksPost } from "@/app/api/admin/links/route";
import {
  PATCH as linkPatch,
  DELETE as linkDelete,
} from "@/app/api/admin/links/[id]/route";
import { POST as linksReorder } from "@/app/api/admin/links/reorder/route";
import {
  GET as showcaseGet,
  POST as showcasePost,
} from "@/app/api/admin/showcase/route";
import {
  PATCH as showcasePatch,
  DELETE as showcaseDelete,
} from "@/app/api/admin/showcase/[id]/route";
import { POST as showcaseReorder } from "@/app/api/admin/showcase/reorder/route";
import {
  GET as settingsGet,
  PATCH as settingsPatch,
} from "@/app/api/admin/settings/route";

const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);

function sameOriginHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    host: "localhost:3000",
    origin: "http://localhost:3000",
    ...extra,
  };
}

describe("Admin CRUD & Upload API routes (/api/admin/*)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    linksStore.clear();
    showcaseStore.clear();
    settingsStore.clear();
    mockCookieMap.clear();
    stateFlags.authenticated = true;
    stateFlags.failNextShowcaseCreate = false;
    stateFlags.validTokenHash = createHash("sha256")
      .update(stateFlags.validToken)
      .digest("hex");
    mockCookieMap.set(SESSION_COOKIE_NAME, stateFlags.validToken);
    vi.clearAllMocks();

    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
      COOKIE_SECURE: "false",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  test("unauthenticated calls to /api/admin/{links,showcase,settings} return 401", async () => {
    mockCookieMap.clear();
    stateFlags.authenticated = false;

    const endpoints: Array<() => Promise<Response>> = [
      () => linksGet(new Request("http://localhost:3000/api/admin/links")),
      () =>
        linksPost(
          new Request("http://localhost:3000/api/admin/links", {
            method: "POST",
            headers: sameOriginHeaders({ "content-type": "application/json" }),
            body: JSON.stringify({ title: "A", url: "/a" }),
          }),
        ),
      () =>
        linkPatch(
          new Request("http://localhost:3000/api/admin/links/link_1", {
            method: "PATCH",
            headers: sameOriginHeaders({ "content-type": "application/json" }),
            body: JSON.stringify({ title: "B" }),
          }),
          { params: Promise.resolve({ id: "link_1" }) },
        ),
      () =>
        linkDelete(
          new Request("http://localhost:3000/api/admin/links/link_1", {
            method: "DELETE",
            headers: sameOriginHeaders(),
          }),
          { params: Promise.resolve({ id: "link_1" }) },
        ),
      () =>
        linksReorder(
          new Request("http://localhost:3000/api/admin/links/reorder", {
            method: "POST",
            headers: sameOriginHeaders({ "content-type": "application/json" }),
            body: JSON.stringify({ ids: ["link_1"] }),
          }),
        ),
      () =>
        showcaseGet(new Request("http://localhost:3000/api/admin/showcase")),
      () =>
        showcasePost(
          new Request("http://localhost:3000/api/admin/showcase", {
            method: "POST",
            headers: sameOriginHeaders(),
          }),
        ),
      () =>
        showcasePatch(
          new Request("http://localhost:3000/api/admin/showcase/show_1", {
            method: "PATCH",
            headers: sameOriginHeaders({ "content-type": "application/json" }),
            body: JSON.stringify({ title: "B" }),
          }),
          { params: Promise.resolve({ id: "show_1" }) },
        ),
      () =>
        showcaseDelete(
          new Request("http://localhost:3000/api/admin/showcase/show_1", {
            method: "DELETE",
            headers: sameOriginHeaders(),
          }),
          { params: Promise.resolve({ id: "show_1" }) },
        ),
      () =>
        showcaseReorder(
          new Request("http://localhost:3000/api/admin/showcase/reorder", {
            method: "POST",
            headers: sameOriginHeaders({ "content-type": "application/json" }),
            body: JSON.stringify({ ids: ["show_1"] }),
          }),
        ),
      () =>
        settingsGet(new Request("http://localhost:3000/api/admin/settings")),
      () =>
        settingsPatch(
          new Request("http://localhost:3000/api/admin/settings", {
            method: "PATCH",
            headers: sameOriginHeaders({ "content-type": "application/json" }),
            body: JSON.stringify({ siteTitle: "New" }),
          }),
        ),
    ];

    for (const invoke of endpoints) {
      const res = await invoke();
      expect(res.status).toBe(401);
    }
  });

  test("invalid or missing CSRF Origin on mutations returns 403", async () => {
    const evilHeaders = {
      host: "localhost:3000",
      origin: "https://evil.example",
      "content-type": "application/json",
    };

    const resLinks = await linksPost(
      new Request("http://localhost:3000/api/admin/links", {
        method: "POST",
        headers: evilHeaders,
        body: JSON.stringify({ title: "OT", url: "/ot" }),
      }),
    );
    expect(resLinks.status).toBe(403);

    const resShowcase = await showcasePost(
      new Request("http://localhost:3000/api/admin/showcase", {
        method: "POST",
        headers: { host: "localhost:3000" },
      }),
    );
    expect(resShowcase.status).toBe(403);

    const resSettings = await settingsPatch(
      new Request("http://localhost:3000/api/admin/settings", {
        method: "PATCH",
        headers: evilHeaders,
        body: JSON.stringify({ siteTitle: "Hacked" }),
      }),
    );
    expect(resSettings.status).toBe(403);
  });

  test("Project Links CRUD + transactional reorder enforce safeUrlSchema and icon allowlist", async () => {
    // Reject javascript: URL
    const xssRes = await linksPost(
      new Request("http://localhost:3000/api/admin/links", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({
          title: "Evil",
          url: "javascript:alert(1)",
          iconKey: "Globe",
        }),
      }),
    );
    expect(xssRes.status).toBe(400);

    // Create two links
    const res1 = await linksPost(
      new Request("http://localhost:3000/api/admin/links", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({
          title: "ตาราง OT ประจำเดือน",
          description: "ตาราง OT",
          url: "https://intranet.example.com/ot",
          iconKey: "CalendarClock",
          isVisible: false,
        }),
      }),
    );
    expect(res1.status).toBe(201);
    const { link: link1 } = (await res1.json()) as { link: FakeProjectLink };

    const res2 = await linksPost(
      new Request("http://localhost:3000/api/admin/links", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({
          title: "แจ้งปัญหาอุปกรณ์ Conference",
          description: "แจ้งซ่อม",
          url: "/conference",
          iconKey: "MonitorCog",
        }),
      }),
    );
    expect(res2.status).toBe(201);
    const { link: link2 } = (await res2.json()) as { link: FakeProjectLink };

    // Partial PATCH preserves omitted isVisible=false
    const patchRes = await linkPatch(
      new Request(`http://localhost:3000/api/admin/links/${link1.id}`, {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ title: "ตาราง OT (อัปเดต)" }),
      }),
      { params: Promise.resolve({ id: link1.id }) },
    );
    expect(patchRes.status).toBe(200);
    const { link: updatedLink1 } = (await patchRes.json()) as {
      link: FakeProjectLink;
    };
    expect(updatedLink1.isVisible).toBe(false);

    // Reorder fails on unknown ID and succeeds inside $transaction on valid IDs
    const badReorder = await linksReorder(
      new Request("http://localhost:3000/api/admin/links/reorder", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ ids: [link2.id, "missing_id"] }),
      }),
    );
    expect(badReorder.status).toBe(400);

    const reorderRes = await linksReorder(
      new Request("http://localhost:3000/api/admin/links/reorder", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ ids: [link2.id, link1.id] }),
      }),
    );
    expect(reorderRes.status).toBe(200);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
    const listRes = await linksGet(
      new Request("http://localhost:3000/api/admin/links"),
    );
    const { links } = (await listRes.json()) as { links: FakeProjectLink[] };
    expect(links.map((l) => l.id)).toEqual([link2.id, link1.id]);

    // Delete link1
    const delRes = await linkDelete(
      new Request(`http://localhost:3000/api/admin/links/${link1.id}`, {
        method: "DELETE",
        headers: sameOriginHeaders(),
      }),
      { params: Promise.resolve({ id: link1.id }) },
    );
    expect(delRes.status).toBe(200);
  });

  test("POST /api/admin/showcase validates magic bytes & size before upload and rolls back storage if DB create fails", async () => {
    // 1. Spoofed SVG renamed to .jpg with image/jpeg MIME -> 400 and never uploads
    const spoofForm = new FormData();
    spoofForm.set("title", "Spoofed");
    spoofForm.set(
      "file",
      new File(["<svg><script>alert(1)</script></svg>"], "team.jpg", {
        type: "image/jpeg",
      }),
    );
    const spoofRes = await showcasePost(
      new Request("http://localhost:3000/api/admin/showcase", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: spoofForm,
      }),
    );
    expect(spoofRes.status).toBe(400);
    expect(mockStorage.upload).not.toHaveBeenCalled();

    // 2. Oversized upload > 4 MB -> 413 and never uploads
    const oversizedBytes = Buffer.alloc(MAX_UPLOAD_BYTES + 1);
    VALID_PNG_BYTES.copy(oversizedBytes, 0);
    const bigForm = new FormData();
    bigForm.set("title", "Too Big");
    bigForm.set(
      "file",
      new File([oversizedBytes], "huge.png", { type: "image/png" }),
    );
    const bigRes = await showcasePost(
      new Request("http://localhost:3000/api/admin/showcase", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: bigForm,
      }),
    );
    expect(bigRes.status).toBe(413);
    expect(mockStorage.upload).not.toHaveBeenCalled();

    // 3. DB failure after upload triggers compensating storage.delete
    stateFlags.failNextShowcaseCreate = true;
    const failDbForm = new FormData();
    failDbForm.set("title", "Rollback Test");
    failDbForm.set(
      "file",
      new File([VALID_PNG_BYTES], "ok.png", { type: "image/png" }),
    );
    const failDbRes = await showcasePost(
      new Request("http://localhost:3000/api/admin/showcase", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: failDbForm,
      }),
    );
    expect(failDbRes.status).toBe(500);
    expect(mockStorage.upload).toHaveBeenCalledTimes(1);
    expect(mockStorage.delete).toHaveBeenCalledTimes(1);
  });

  test("POST /api/admin/showcase returns structured 500 with Cache-Control: no-store when storage.upload throws", async () => {
    mockStorage.upload.mockRejectedValueOnce(new Error("Blob storage unreachable"));

    const form = new FormData();
    form.set("title", "Upload Error Test");
    form.set(
      "file",
      new File([VALID_PNG_BYTES], "ok.png", { type: "image/png" }),
    );

    const res = await showcasePost(
      new Request("http://localhost:3000/api/admin/showcase", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: form,
      }),
    );

    expect(res.status).toBe(500);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { error: string };
    expect(body).toEqual({
      error: "ไม่สามารถอัปโหลดไฟล์รูปภาพได้ กรุณาลองใหม่อีกครั้ง",
    });
    expect(mockPrisma.showcaseItem.create).not.toHaveBeenCalled();
  });

  test("DELETE /api/admin/showcase/[id] deletes storageKey when non-null and skips storage.delete for placeholders", async () => {
    // Seed a built-in placeholder with storageKey: null
    showcaseStore.set("placeholder_1", {
      id: "placeholder_1",
      title: "Placeholder",
      caption: "Built-in",
      category: "Operations",
      imageUrl: "/placeholders/showcase-1.svg",
      storageKey: null,
      sortOrder: 1,
      isVisible: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Upload a real showcase item
    const form = new FormData();
    form.set("title", "Real Photo");
    form.set("caption", "Team photo");
    form.set("category", "Infrastructure");
    form.set("isVisible", "false");
    form.set(
      "file",
      new File([VALID_PNG_BYTES], "team.png", { type: "image/png" }),
    );

    const createRes = await showcasePost(
      new Request("http://localhost:3000/api/admin/showcase", {
        method: "POST",
        headers: sameOriginHeaders(),
        body: form,
      }),
    );
    expect(createRes.status).toBe(201);
    const { item: uploadedItem } = (await createRes.json()) as {
      item: FakeShowcaseItem;
    };
    expect(uploadedItem.storageKey).toBeTruthy();
    expect(uploadedItem.isVisible).toBe(false);

    // Delete built-in placeholder -> must NOT call storage.delete
    const delPlaceholderRes = await showcaseDelete(
      new Request("http://localhost:3000/api/admin/showcase/placeholder_1", {
        method: "DELETE",
        headers: sameOriginHeaders(),
      }),
      { params: Promise.resolve({ id: "placeholder_1" }) },
    );
    expect(delPlaceholderRes.status).toBe(200);
    expect(mockStorage.delete).not.toHaveBeenCalled();

    // Delete uploaded item -> MUST call storage.delete(storageKey)
    const delUploadedRes = await showcaseDelete(
      new Request(
        `http://localhost:3000/api/admin/showcase/${uploadedItem.id}`,
        {
          method: "DELETE",
          headers: sameOriginHeaders(),
        },
      ),
      { params: Promise.resolve({ id: uploadedItem.id }) },
    );
    expect(delUploadedRes.status).toBe(200);
    expect(mockStorage.delete).toHaveBeenCalledTimes(1);
    expect(mockStorage.delete).toHaveBeenCalledWith(uploadedItem.storageKey);
  });

  test("PATCH /api/admin/showcase/[id] and POST /api/admin/showcase/reorder work atomically", async () => {
    showcaseStore.set("show_a", {
      id: "show_a",
      title: "First",
      caption: "Cap A",
      category: "Ops",
      imageUrl: "/placeholders/showcase-1.svg",
      storageKey: null,
      sortOrder: 1,
      isVisible: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    showcaseStore.set("show_b", {
      id: "show_b",
      title: "Second",
      caption: "Cap B",
      category: "Infra",
      imageUrl: "/placeholders/showcase-2.svg",
      storageKey: null,
      sortOrder: 2,
      isVisible: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const patchRes = await showcasePatch(
      new Request("http://localhost:3000/api/admin/showcase/show_b", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ title: "Second Updated" }),
      }),
      { params: Promise.resolve({ id: "show_b" }) },
    );
    expect(patchRes.status).toBe(200);
    const { item: patchedItem } = (await patchRes.json()) as {
      item: FakeShowcaseItem;
    };
    expect(patchedItem.title).toBe("Second Updated");
    expect(patchedItem.isVisible).toBe(false);

    const badReorder = await showcaseReorder(
      new Request("http://localhost:3000/api/admin/showcase/reorder", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ ids: ["show_b", "nonexistent"] }),
      }),
    );
    expect(badReorder.status).toBe(400);

    const reorderRes = await showcaseReorder(
      new Request("http://localhost:3000/api/admin/showcase/reorder", {
        method: "POST",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ ids: ["show_b", "show_a"] }),
      }),
    );
    expect(reorderRes.status).toBe(200);
    expect(mockPrisma.$transaction).toHaveBeenCalled();

    const getRes = await showcaseGet(
      new Request("http://localhost:3000/api/admin/showcase"),
    );
    const { items } = (await getRes.json()) as { items: FakeShowcaseItem[] };
    expect(items.map((i) => i.id)).toEqual(["show_b", "show_a"]);

    // Unknown ID returns 404 and strict schema blocks imageUrl override
    const notFoundPatch = await showcasePatch(
      new Request("http://localhost:3000/api/admin/showcase/missing_id", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ title: "Nope" }),
      }),
      { params: Promise.resolve({ id: "missing_id" }) },
    );
    expect(notFoundPatch.status).toBe(404);

    const notFoundDelete = await showcaseDelete(
      new Request("http://localhost:3000/api/admin/showcase/missing_id", {
        method: "DELETE",
        headers: sameOriginHeaders(),
      }),
      { params: Promise.resolve({ id: "missing_id" }) },
    );
    expect(notFoundDelete.status).toBe(404);

    const strictReject = await showcasePatch(
      new Request("http://localhost:3000/api/admin/showcase/show_a", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ imageUrl: "javascript:alert(1)" }),
      }),
      { params: Promise.resolve({ id: "show_a" }) },
    );
    expect(strictReject.status).toBe(400);

    const notFoundLinkPatch = await linkPatch(
      new Request("http://localhost:3000/api/admin/links/missing_id", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ title: "Nope" }),
      }),
      { params: Promise.resolve({ id: "missing_id" }) },
    );
    expect(notFoundLinkPatch.status).toBe(404);

    const notFoundLinkDelete = await linkDelete(
      new Request("http://localhost:3000/api/admin/links/missing_id", {
        method: "DELETE",
        headers: sameOriginHeaders(),
      }),
      { params: Promise.resolve({ id: "missing_id" }) },
    );
    expect(notFoundLinkDelete.status).toBe(404);
  });

  test("GET and PATCH /api/admin/settings upsert default settings cleanly", async () => {
    const initialGet = await settingsGet(
      new Request("http://localhost:3000/api/admin/settings"),
    );
    expect(initialGet.status).toBe(200);
    const initialBody = (await initialGet.json()) as {
      settings: FakeSiteSetting;
    };
    expect(initialBody.settings.id).toBe("default");

    const patchRes = await settingsPatch(
      new Request("http://localhost:3000/api/admin/settings", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({
          heroHeadline: "ศูนย์ปฏิบัติการสื่อสารอัปเดต",
          announcementVisible: false,
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchedBody = (await patchRes.json()) as {
      settings: FakeSiteSetting;
    };
    expect(patchedBody.settings.heroHeadline).toBe("ศูนย์ปฏิบัติการสื่อสารอัปเดต");
    expect(patchedBody.settings.announcementVisible).toBe(false);

    const videoPatchRes = await settingsPatch(
      new Request("http://localhost:3000/api/admin/settings", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({
          featuredVideoEnabled: true,
          featuredVideoUrl:
            "https://res.cloudinary.com/demo/video/upload/v1/reel.mp4",
          featuredVideoTitle: "ไฮไลต์ทีม",
          featuredVideoLoop: false,
        }),
      }),
    );
    expect(videoPatchRes.status).toBe(200);
    const videoPatchedBody = (await videoPatchRes.json()) as {
      settings: FakeSiteSetting;
    };
    expect(videoPatchedBody.settings.featuredVideoEnabled).toBe(true);
    expect(videoPatchedBody.settings.featuredVideoUrl).toBe(
      "https://res.cloudinary.com/demo/video/upload/v1/reel.mp4",
    );
    expect(videoPatchedBody.settings.featuredVideoTitle).toBe("ไฮไลต์ทีม");
    expect(videoPatchedBody.settings.featuredVideoLoop).toBe(false);
    expect(videoPatchedBody.settings.featuredVideoEyebrow).toBe("FEATURED MOTION");

    const invalidVideoRes = await settingsPatch(
      new Request("http://localhost:3000/api/admin/settings", {
        method: "PATCH",
        headers: sameOriginHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({
          featuredVideoUrl: "https://evil.example/a.mp4",
        }),
      }),
    );
    expect(invalidVideoRes.status).toBe(400);
  });
});
