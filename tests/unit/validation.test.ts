import { describe, expect, test } from "vitest";
import {
  ALLOWED_ICON_KEYS,
  createLinkSchema,
  createShowcaseMetaSchema,
  reorderSchema,
  safeUrlSchema,
  updateLinkSchema,
  updateSettingsSchema,
  updateShowcaseSchema,
} from "@/lib/security/validation";

describe("validation schemas & safeUrlSchema", () => {
  test("safeUrlSchema accepts http, https, single-slash relative paths, and hash anchors", () => {
    const validUrls = [
      "https://example.com",
      "https://portal.internal.local:8443/ot?month=12#top",
      "http://192.168.1.10:8080/ot",
      "/ot-schedule",
      "/",
      "#ot-schedule",
    ];

    for (const url of validUrls) {
      const parsed = safeUrlSchema.safeParse(url);
      expect(parsed.success, `Expected valid URL: ${url}`).toBe(true);
    }
  });

  test("safeUrlSchema rejects javascript:, data:, vbscript:, protocol-relative //, and backslash bypasses", () => {
    const dangerousUrls = [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "  javascript:alert(document.cookie)  ",
      "java\tscript:alert(1)",
      "java\nscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:foo",
      "file:///etc/passwd",
      "//evil.com",
      "/\\evil.com",
      "http:evil.com",
      "",
      "   ",
      "#",
    ];

    for (const url of dangerousUrls) {
      const parsed = safeUrlSchema.safeParse(url);
      expect(parsed.success, `Expected rejected URL: ${url}`).toBe(false);
    }
  });

  test("createLinkSchema and updateLinkSchema enforce icon allowlist and preserve omitted fields", () => {
    expect(ALLOWED_ICON_KEYS).toEqual([
      "CalendarClock",
      "MonitorCog",
      "Radio",
      "Wrench",
      "FileSpreadsheet",
      "Globe",
      "MessageSquare",
      "FolderKanban",
    ]);

    const created = createLinkSchema.safeParse({
      title: "ตาราง OT ประจำเดือน",
      description: "เช็คกะงานประจำเดือน",
      url: "http://192.168.1.10:8080/ot",
      iconKey: "CalendarClock",
      badgeText: "   ",
      isVisible: false,
      openInNewTab: false,
    });
    expect(created.success).toBe(true);
    if (created.success) {
      expect(created.data.badgeText).toBeNull();
      expect(created.data.isVisible).toBe(false);
      expect(created.data.openInNewTab).toBe(false);
    }

    const badIcon = createLinkSchema.safeParse({
      title: "Bad Icon",
      url: "/valid",
      iconKey: "MonitorAlert",
    });
    expect(badIcon.success).toBe(false);

    const partialUpdate = updateLinkSchema.safeParse({
      title: "Updated Title",
    });
    expect(partialUpdate.success).toBe(true);
    if (partialUpdate.success) {
      expect(partialUpdate.data).toEqual({ title: "Updated Title" });
      expect(partialUpdate.data.isVisible).toBeUndefined();
      expect(partialUpdate.data.openInNewTab).toBeUndefined();
    }

    expect(updateLinkSchema.safeParse({}).success).toBe(false);
  });

  test("reorderSchema accepts unique non-empty IDs and rejects empty or duplicate IDs", () => {
    expect(reorderSchema.safeParse({ ids: ["a", "b", "c"] }).success).toBe(
      true,
    );
    expect(reorderSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(reorderSchema.safeParse({ ids: ["a", "b", "a"] }).success).toBe(
      false,
    );
  });

  test("showcase and settings schemas parse FormData booleans safely and block empty patches", () => {
    const hiddenMeta = createShowcaseMetaSchema.safeParse({
      title: "ภาพห้องปฏิบัติการ",
      caption: "ทีมเวรเช้า",
      category: "Operations",
      isVisible: "false",
    });
    expect(hiddenMeta.success).toBe(true);
    if (hiddenMeta.success) {
      expect(hiddenMeta.data.isVisible).toBe(false);
    }

    const visibleMeta = createShowcaseMetaSchema.safeParse({
      title: "ภาพระบบสื่อสาร",
      isVisible: "true",
    });
    expect(visibleMeta.success).toBe(true);
    if (visibleMeta.success) {
      expect(visibleMeta.data.isVisible).toBe(true);
    }

    expect(updateShowcaseSchema.safeParse({}).success).toBe(false);
    expect(
      updateShowcaseSchema.safeParse({ title: "New Title", isVisible: false })
        .success,
    ).toBe(true);

    expect(updateSettingsSchema.safeParse({}).success).toBe(false);
    expect(
      updateSettingsSchema.safeParse({
        heroHeadline: "หัวข้อใหม่",
        announcementVisible: false,
      }).success,
    ).toBe(true);
  });
});
