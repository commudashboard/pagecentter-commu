import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { MAX_UPLOAD_BYTES } from "@/lib/security/upload-constants";
import {
  ADMIN_TOAST_ERROR_MS,
  ADMIN_TOAST_SUCCESS_MS,
  buildAdminHealthAlerts,
  DEFAULT_SITE_SETTINGS,
  extractApiError,
  formatFileSize,
  getShowcaseSideMap,
  mergeExternalSettings,
  moveItemOrder,
  reorderItemsByIds,
  validateClientImageFile,
} from "@/components/admin/helpers";

describe("admin UI helpers", () => {
  test("rejects files > 4 MB and non JPG/PNG/WebP before upload request", () => {
    const validJpg = validateClientImageFile({
      name: "team-ops.jpg",
      type: "image/jpeg",
      size: 1024 * 500,
    });
    expect(validJpg).toEqual({ ok: true });

    const validExactLimit = validateClientImageFile({
      name: "exact-limit.png",
      type: "image/png",
      size: MAX_UPLOAD_BYTES,
    });
    expect(validExactLimit).toEqual({ ok: true });

    const validWebpNoMime = validateClientImageFile({
      name: "banner.webp",
      type: "",
      size: 2048,
    });
    expect(validWebpNoMime).toEqual({ ok: true });

    const validUpperJpeg = validateClientImageFile({
      name: "TEAM-PHOTO.JPEG",
      type: "image/jpeg",
      size: 4096,
    });
    expect(validUpperJpeg).toEqual({ ok: true });

    const oversized = validateClientImageFile({
      name: "huge.png",
      type: "image/png",
      size: MAX_UPLOAD_BYTES + 1,
    });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.code).toBe("TOO_LARGE");
    }

    const emptyFile = validateClientImageFile({
      name: "empty.jpg",
      type: "image/jpeg",
      size: 0,
    });
    expect(emptyFile.ok).toBe(false);
    if (!emptyFile.ok) {
      expect(emptyFile.code).toBe("INVALID_TYPE");
    }

    const svgByMime = validateClientImageFile({
      name: "diagram.svg",
      type: "image/svg+xml",
      size: 1024,
    });
    expect(svgByMime.ok).toBe(false);
    if (!svgByMime.ok) {
      expect(svgByMime.code).toBe("INVALID_TYPE");
    }

    const spoofedSvgExtension = validateClientImageFile({
      name: "payload.svg",
      type: "image/jpeg",
      size: 1024,
    });
    expect(spoofedSvgExtension.ok).toBe(false);
    if (!spoofedSvgExtension.ok) {
      expect(spoofedSvgExtension.code).toBe("INVALID_TYPE");
    }

    const pdfFile = validateClientImageFile({
      name: "manual.pdf",
      type: "application/pdf",
      size: 1024,
    });
    expect(pdfFile.ok).toBe(false);
    if (!pdfFile.ok) {
      expect(pdfFile.code).toBe("INVALID_TYPE");
    }
  });

  test("moveItemOrder moves item up/down cleanly without mutating original array", () => {
    const original = [
      { id: "a", title: "One" },
      { id: "b", title: "Two" },
      { id: "c", title: "Three" },
    ];
    const snapshot = original.map((item) => ({ ...item }));

    const movedUp = moveItemOrder(original, "b", "up");
    expect(movedUp.map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(movedUp).not.toBe(original);
    expect(original).toEqual(snapshot);

    const movedDown = moveItemOrder(original, "b", "down");
    expect(movedDown.map((i) => i.id)).toEqual(["a", "c", "b"]);
    expect(original).toEqual(snapshot);

    // Boundary checks: first up and last down stay unchanged (new array reference)
    const firstUp = moveItemOrder(original, "a", "up");
    expect(firstUp.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(firstUp).not.toBe(original);

    const lastDown = moveItemOrder(original, "c", "down");
    expect(lastDown.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(lastDown).not.toBe(original);

    // Unknown ID leaves order intact
    const unknown = moveItemOrder(original, "missing", "up");
    expect(unknown.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  test("getShowcaseSideMap assigns alternating left/right labels only across visible items", () => {
    const sideMap = getShowcaseSideMap([
      { id: "item-1", isVisible: true },
      { id: "item-hidden", isVisible: false },
      { id: "item-2", isVisible: true },
      { id: "item-3", isVisible: true },
    ]);

    expect(sideMap["item-1"]).toEqual({
      visiblePosition: 1,
      side: "left",
      label: "ฝั่งซ้าย (คี่)",
    });
    expect(sideMap["item-hidden"]).toBeNull();
    expect(sideMap["item-2"]).toEqual({
      visiblePosition: 2,
      side: "right",
      label: "ฝั่งขวา (คู่)",
    });
    expect(sideMap["item-3"]).toEqual({
      visiblePosition: 3,
      side: "left",
      label: "ฝั่งซ้าย (คี่)",
    });
  });

  test("extractApiError and formatFileSize handle malformed payloads and byte boundaries cleanly", () => {
    expect(extractApiError({ error: "  รหัสผ่านผิดพลาด  " }, "fallback")).toBe(
      "รหัสผ่านผิดพลาด",
    );
    expect(extractApiError({ error: "   " }, "fallback")).toBe("fallback");
    expect(extractApiError(null, "fallback")).toBe("fallback");
    expect(extractApiError("text", "fallback")).toBe("fallback");

    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.00 MB");
  });

  test("reorderItemsByIds applies ID order while preserving concurrent edits and new items", () => {
    const current = [
      { id: "a", title: "Updated A" },
      { id: "b", title: "B" },
      { id: "d", title: "Concurrently Added D" },
    ];

    const reordered = reorderItemsByIds(current, ["c-deleted", "b", "a"]);
    expect(reordered).toEqual([
      { id: "b", title: "B" },
      { id: "a", title: "Updated A" },
      { id: "d", title: "Concurrently Added D" },
    ]);
    expect(reordered).not.toBe(current);
  });

  test("exports center spotlight notification durations (4500ms success, 7000ms error)", () => {
    expect(ADMIN_TOAST_SUCCESS_MS).toBe(4500);
    expect(ADMIN_TOAST_ERROR_MS).toBe(7000);
  });

  test("mergeExternalSettings updates clean fields from external saves while preserving unrelated unsaved edits", () => {
    const previousSaved = {
      ...DEFAULT_SITE_SETTINGS,
      heroHeadline: "หัวข้อเดิม",
      announcementText: "ประกาศเดิม",
      announcementVisible: true,
      featuredVideoUrl: "",
      updatedAt: "2026-12-06T01:00:00.000Z",
    };

    const localDraft = {
      ...previousSaved,
      heroHeadline: "หัวข้อใหม่ที่กำลังพิมพ์ค้างไว้",
      featuredVideoUrl:
        "https://res.cloudinary.com/demo/video/upload/v1/team/draft.mp4",
    };

    const nextSavedFromQuickModal = {
      ...previousSaved,
      announcementText: "ประกาศด่วนจากปุ่มกลางหน้าจอ",
      announcementVisible: false,
      updatedAt: "2026-12-06T02:00:00.000Z",
    };

    const prevSnapshot = { ...previousSaved };
    const localSnapshot = { ...localDraft };
    const nextSnapshot = { ...nextSavedFromQuickModal };

    const merged = mergeExternalSettings(
      localDraft,
      previousSaved,
      nextSavedFromQuickModal,
    );

    expect(merged.announcementText).toBe("ประกาศด่วนจากปุ่มกลางหน้าจอ");
    expect(merged.announcementVisible).toBe(false);
    expect(merged.heroHeadline).toBe("หัวข้อใหม่ที่กำลังพิมพ์ค้างไว้");
    expect(merged.featuredVideoUrl).toBe(
      "https://res.cloudinary.com/demo/video/upload/v1/team/draft.mp4",
    );
    expect(merged.updatedAt).toBe("2026-12-06T02:00:00.000Z");

    // Ensure purity (no input mutation)
    expect(previousSaved).toEqual(prevSnapshot);
    expect(localDraft).toEqual(localSnapshot);
    expect(nextSavedFromQuickModal).toEqual(nextSnapshot);
  });

  test("globals.css defines .admin-theme Typeform Light tokens and reduced-motion-safe notification keyframes", () => {
    const css = readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );

    expect(css).toContain(".admin-theme");
    expect(css).toContain("--admin-bg: #faf9fb");
    expect(css).toContain("--admin-accent: #8a45a3");
    expect(css).toContain("--admin-ink: #2a222b");
    expect(css).toContain(".admin-toast-progress");
    expect(css).toContain(".admin-live-dot-ring");

    const reducedMotionIdx = css.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(reducedMotionIdx).toBeGreaterThan(-1);
    const reducedMotionBlock = css.slice(reducedMotionIdx);
    expect(reducedMotionBlock).toContain(".admin-toast-progress");
    expect(reducedMotionBlock).toContain(".admin-live-dot-ring");
  });

  test("buildAdminHealthAlerts detects placeholder links, unconfigured video, empty visible announcement, hidden items, and placeholder showcase photos", () => {
    const alerts = buildAdminHealthAlerts({
      settings: {
        ...DEFAULT_SITE_SETTINGS,
        announcementVisible: true,
        announcementText: "   ",
        featuredVideoEnabled: true,
        featuredVideoUrl: "",
      },
      links: [
        {
          id: "l-1",
          title: "ตาราง OT ประจำเดือน",
          description: "",
          url: "#ot-schedule",
          iconKey: "CalendarClock",
          badgeText: null,
          sortOrder: 0,
          isVisible: true,
          openInNewTab: true,
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "l-2",
          title: "ระบบภายในที่ซ่อนอยู่",
          description: "",
          url: "https://internal.example.com/hidden",
          iconKey: "Globe",
          badgeText: null,
          sortOrder: 1,
          isVisible: false,
          openInNewTab: true,
          createdAt: "",
          updatedAt: "",
        },
      ],
      showcase: [
        {
          id: "s-1",
          title: "ภาพตัวอย่างระบบ",
          caption: "",
          category: "Operations",
          imageUrl: "/placeholders/showcase-1.svg",
          storageKey: null,
          sortOrder: 0,
          isVisible: true,
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "s-2",
          title: "ผลงานที่ซ่อน",
          caption: "",
          category: "General",
          imageUrl: "/api/uploads/abc.png",
          storageKey: "abc.png",
          sortOrder: 1,
          isVisible: false,
          createdAt: "",
          updatedAt: "",
        },
      ],
    });

    const ids = alerts.map((a) => a.id);
    expect(ids).toContain("placeholder-links");
    expect(ids).toContain("video-missing-url");
    expect(ids).toContain("announcement-empty");
    expect(ids).toContain("hidden-links");
    expect(ids).toContain("hidden-showcase");
    expect(ids).toContain("placeholder-showcase");

    // Warnings sort ahead of info alerts
    const firstInfoIndex = alerts.findIndex((a) => a.severity === "info");
    const lastWarnIndex = alerts.map((a) => a.severity).lastIndexOf("warn");
    expect(lastWarnIndex).toBeLessThan(firstInfoIndex);

    // Clean, fully configured portal returns zero alerts
    const healthyAlerts = buildAdminHealthAlerts({
      settings: {
        ...DEFAULT_SITE_SETTINGS,
        announcementVisible: true,
        announcementText: "ระบบทำงานปกติ",
        featuredVideoEnabled: false,
        featuredVideoUrl: "",
      },
      links: [
        {
          id: "l-ok",
          title: "ตาราง OT",
          description: "ระบบจริง",
          url: "https://internal.example.com/ot",
          iconKey: "CalendarClock",
          badgeText: null,
          sortOrder: 0,
          isVisible: true,
          openInNewTab: true,
          createdAt: "",
          updatedAt: "",
        },
      ],
      showcase: [
        {
          id: "s-ok",
          title: "ผลงานจริงของทีม",
          caption: "อัปโหลดแล้ว",
          category: "Operations",
          imageUrl: "/api/uploads/real.png",
          storageKey: "real.png",
          sortOrder: 0,
          isVisible: true,
          createdAt: "",
          updatedAt: "",
        },
      ],
    });
    expect(healthyAlerts).toEqual([]);
  });
});
