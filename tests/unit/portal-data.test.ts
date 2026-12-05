import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockSiteSettingFindUnique,
  mockProjectLinkFindMany,
  mockShowcaseItemFindMany,
} = vi.hoisted(() => ({
  mockSiteSettingFindUnique: vi.fn(),
  mockProjectLinkFindMany: vi.fn(),
  mockShowcaseItemFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    siteSetting: {
      findUnique: mockSiteSettingFindUnique,
    },
    projectLink: {
      findMany: mockProjectLinkFindMany,
    },
    showcaseItem: {
      findMany: mockShowcaseItemFindMany,
    },
  },
}));

import {
  DEFAULT_PORTAL_SITE_SETTING,
  getPortalData,
  hasActiveFeaturedVideo,
} from "@/lib/portal-data";

describe("getPortalData", () => {
  beforeEach(() => {
    mockSiteSettingFindUnique.mockReset();
    mockProjectLinkFindMany.mockReset();
    mockShowcaseItemFindMany.mockReset();
  });

  test("returns safe default SiteSetting and empty arrays when DB tables are empty", async () => {
    mockSiteSettingFindUnique.mockResolvedValueOnce(null);
    mockProjectLinkFindMany.mockResolvedValueOnce([]);
    mockShowcaseItemFindMany.mockResolvedValueOnce([]);

    const data = await getPortalData();

    expect(data.settings).toEqual(DEFAULT_PORTAL_SITE_SETTING);
    expect(data.settings.siteTitle).toBe("Communication_center");
    expect(data.settings.projectsTitle).toBe("ระบบงานและลิงก์เชื่อมต่อ");
    expect(data.settings.galleryTitle).toBe("ผลงานของทีม");
    expect(data.settings.featuredVideoEnabled).toBe(false);
    expect(data.settings.featuredVideoUrl).toBe("");
    expect(data.settings.featuredVideoEyebrow).toBe("FEATURED MOTION");
    expect(data.settings.featuredVideoTitle).toBe("");
    expect(data.settings.featuredVideoCaption).toBe("");
    expect(data.settings.featuredVideoLoop).toBe(true);
    expect(data.links).toEqual([]);
    expect(data.showcase).toEqual([]);

    expect(mockSiteSettingFindUnique).toHaveBeenCalledWith({
      where: { id: "default" },
    });
    expect(mockProjectLinkFindMany).toHaveBeenCalledWith({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    expect(mockShowcaseItemFindMany).toHaveBeenCalledWith({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
  });

  test("filters out hidden links and hidden showcase items while preserving sortOrder", async () => {
    const now = new Date("2026-12-03T10:00:00.000Z");

    mockSiteSettingFindUnique.mockResolvedValueOnce({
      id: "default",
      siteTitle: "Communication_center",
      heroBadge: "OPS HUB",
      heroHeadline: "หัวข้อทดสอบ",
      heroSubtitle: "คำอธิบายทดสอบ",
      announcementText: "ประกาศทดสอบ",
      announcementVisible: false,
      projectsTitle: "ระบบงาน",
      projectsSubtitle: "คำอธิบายระบบงาน",
      galleryTitle: "แกลเลอรีทีม",
      gallerySubtitle: "คำอธิบายแกลเลอรี",
      footerText: "Communication_center Footer",
      featuredVideoEnabled: true,
      featuredVideoUrl:
        "https://res.cloudinary.com/demo/video/upload/v1/team-reel.mp4",
      featuredVideoEyebrow: "MOTION REEL",
      featuredVideoTitle: "วิดีโอแนะนำทีม",
      featuredVideoCaption: "คำอธิบายวิดีโอ",
      featuredVideoLoop: false,
      updatedAt: now,
    });

    // Return unsorted rows including hidden items to verify defensive filtering & sorting
    mockProjectLinkFindMany.mockResolvedValueOnce([
      {
        id: "link-3",
        title: "แจ้งปัญหาอุปกรณ์ Conference",
        description: "แจ้งเหตุขัดข้อง",
        url: "#conference-report",
        iconKey: "MonitorCog",
        badgeText: null,
        sortOrder: 2,
        isVisible: true,
        openInNewTab: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "link-hidden",
        title: "ลิงก์ที่ซ่อนอยู่",
        description: "ต้องไม่แสดง",
        url: "https://internal.example.com/hidden",
        iconKey: "Globe",
        badgeText: null,
        sortOrder: 0,
        isVisible: false,
        openInNewTab: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "link-1",
        title: "ตาราง OT ประจำเดือน",
        description: "ตรวจสอบ OT",
        url: "#ot-schedule",
        iconKey: "CalendarClock",
        badgeText: "รอตั้งค่าลิงก์ในหน้า Admin",
        sortOrder: 1,
        isVisible: true,
        openInNewTab: false,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    mockShowcaseItemFindMany.mockResolvedValueOnce([
      {
        id: "show-2",
        title: "ระบบห้องประชุม",
        caption: "ดูแลภาพและเสียง",
        category: "Infrastructure",
        imageUrl: "/placeholders/showcase-2.svg",
        storageKey: null,
        sortOrder: 2,
        isVisible: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "show-hidden",
        title: "รายการที่ซ่อน",
        caption: "ต้องถูกกรองออก",
        category: "Internal",
        imageUrl: "/api/uploads/550e8400-e29b-41d4-a716-446655440000.png",
        storageKey: "550e8400-e29b-41d4-a716-446655440000.png",
        sortOrder: 0,
        isVisible: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "show-1",
        title: "ศูนย์ปฏิบัติการสื่อสาร",
        caption: "ติดตามสถานะ 24/7",
        category: "Operations",
        imageUrl: "/placeholders/showcase-1.svg",
        storageKey: null,
        sortOrder: 1,
        isVisible: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const data = await getPortalData();

    expect(data.settings.heroHeadline).toBe("หัวข้อทดสอบ");
    expect(data.settings.announcementVisible).toBe(false);
    expect(data.settings.featuredVideoEnabled).toBe(true);
    expect(data.settings.featuredVideoUrl).toBe(
      "https://res.cloudinary.com/demo/video/upload/v1/team-reel.mp4",
    );
    expect(data.settings.featuredVideoEyebrow).toBe("MOTION REEL");
    expect(data.settings.featuredVideoTitle).toBe("วิดีโอแนะนำทีม");
    expect(data.settings.featuredVideoCaption).toBe("คำอธิบายวิดีโอ");
    expect(data.settings.featuredVideoLoop).toBe(false);

    expect(data.links.map((item) => item.id)).toEqual(["link-1", "link-3"]);
    expect(data.links.every((item) => item.isVisible)).toBe(true);
    expect(data.links.map((item) => item.sortOrder)).toEqual([1, 2]);

    expect(data.showcase.map((item) => item.id)).toEqual(["show-1", "show-2"]);
    expect(data.showcase.every((item) => item.isVisible)).toBe(true);
    expect(data.showcase.map((item) => item.sortOrder)).toEqual([1, 2]);
  });

  test("hasActiveFeaturedVideo returns true only when enabled and URL passes allowlist", () => {
    expect(
      hasActiveFeaturedVideo({
        featuredVideoEnabled: false,
        featuredVideoUrl:
          "https://res.cloudinary.com/demo/video/upload/v1/team-reel.mp4",
      }),
    ).toBe(false);
    expect(
      hasActiveFeaturedVideo({
        featuredVideoEnabled: true,
        featuredVideoUrl: "",
      }),
    ).toBe(false);
    expect(
      hasActiveFeaturedVideo({
        featuredVideoEnabled: true,
        featuredVideoUrl: "https://evil.example/video.mp4",
      }),
    ).toBe(false);
    expect(
      hasActiveFeaturedVideo({
        featuredVideoEnabled: true,
        featuredVideoUrl:
          "https://res.cloudinary.com/demo/video/upload/v1/team-reel.mp4",
      }),
    ).toBe(true);
  });
});
