import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  ShowcaseLightbox,
  type ShowcaseLightboxItem,
} from "@/components/portal/ShowcaseLightbox";
import {
  SHOWCASE_HOVER_PILL_LABEL,
  shouldActivatePillOnFocus,
  TeamShowcaseSection,
} from "@/components/portal/TeamShowcaseSection";

describe("ShowcaseLightbox", () => {
  const sampleItem: ShowcaseLightboxItem = {
    id: "show-1",
    title: "ศูนย์ปฏิบัติการสื่อสาร (Command Operations)",
    caption: "ประสานงานและติดตามสถานะระบบสื่อสารภายในองค์กรอย่างต่อเนื่อง",
    category: "Operations",
    imageUrl: "/placeholders/showcase-1.svg",
    resolvedImageSrc: "/placeholders/showcase-1.svg",
    sortOrder: 1,
    isVisible: true,
    displayIndex: 0,
    totalCount: 3,
  };

  test("renders nothing when item is null", () => {
    const html = renderToStaticMarkup(
      createElement(ShowcaseLightbox, {
        item: null,
        onClose: vi.fn(),
      }),
    );
    expect(html).toBe("");
  });

  test("renders accessible modal dialog, full uncropped image, metadata, and 48px circular Apple close button", () => {
    const html = renderToStaticMarkup(
      createElement(ShowcaseLightbox, {
        item: sampleItem,
        onClose: vi.fn(),
      }),
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="showcase-lightbox-title"');
    expect(html).toContain('src="/placeholders/showcase-1.svg"');
    expect(html).toContain("object-contain");
    expect(html).toContain("ศูนย์ปฏิบัติการสื่อสาร (Command Operations)");
    expect(html).toContain("Operations");
    expect(html).toContain("01 / 03");
    expect(html).toContain('aria-label="ปิดหน้าต่างรูปภาพ"');
    expect(html).toContain("min-h-[52px]");
    expect(html).toContain("min-w-[52px]");
    expect(html).toContain("apple-close-ring-orbit");
    expect(html).toContain("rounded-full");
    expect(html).toContain("overflow-y-auto");
    expect(html).toContain("max-h-[76dvh]");
    expect(html).toContain("max-h-[46dvh]");
    expect(html).toContain("w-auto max-w-full");
    expect(html).toContain("max-h-[22dvh]");

    const globalsCss = readFileSync(
      path.join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(globalsCss).toContain("@keyframes apple-ring-orbit");
    expect(globalsCss).toContain(".apple-close-ring-orbit");
  });

  test("TeamShowcaseSection renders accessible image trigger buttons, hover pill label contract, mobile hint, and lightbox cleanup", () => {
    expect(SHOWCASE_HOVER_PILL_LABEL).toBe("คลิกเพื่อดูรูปภาพ");

    const html = renderToStaticMarkup(
      createElement(TeamShowcaseSection, {
        title: "ผลงานของทีม",
        subtitle: "ภาพรวมภารกิจ",
        items: [
          sampleItem,
          {
            ...sampleItem,
            id: "show-2",
            title: "ความพร้อมระบบห้องประชุม",
            imageUrl: "/placeholders/showcase-2.svg",
            sortOrder: 2,
          },
        ],
      }),
    );

    expect(html).toContain(
      'aria-label="คลิกเพื่อดูรูปภาพ: ศูนย์ปฏิบัติการสื่อสาร (Command Operations)"',
    );
    expect(html).toContain('aria-label="คลิกเพื่อดูรูปภาพ: ความพร้อมระบบห้องประชุม"');
    expect(html).toContain('type="button"');
    expect(html).toContain("md:hidden");

    const source = readFileSync(
      path.join(
        process.cwd(),
        "src",
        "components",
        "portal",
        "TeamShowcaseSection.tsx",
      ),
      "utf8",
    );
    expect(source).toContain("clearTimeout");
    expect(source).toContain("<ShowcaseLightbox");
    expect(source).toContain("APPLE_PILL_EXPAND_DELAY_MS");
    expect(source).toContain("duration-500");

    const sourceButtons = source.match(/<button[\s\S]*?<\/button>/g) ?? [];
    expect(sourceButtons.length).toBeGreaterThan(0);
    for (const block of sourceButtons) {
      expect(block).not.toContain("<motion.div");
      expect(block).not.toContain("<div");
    }

    const renderedButtons = html.match(/<button[\s\S]*?<\/button>/g) ?? [];
    expect(renderedButtons.length).toBe(2);
    for (const block of renderedButtons) {
      expect(block).not.toContain("<div");
    }

    expect(
      shouldActivatePillOnFocus({
        isFocusVisible: true,
        suppressNextFocus: true,
      }),
    ).toBe(false);
    expect(
      shouldActivatePillOnFocus({
        isFocusVisible: true,
        suppressNextFocus: false,
      }),
    ).toBe(true);
    expect(
      shouldActivatePillOnFocus({
        isFocusVisible: false,
        suppressNextFocus: false,
      }),
    ).toBe(false);
  });
});
