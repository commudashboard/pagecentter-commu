import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  computeLightboxOpenOrigin,
  ShowcaseLightbox,
  type ShowcaseLightboxItem,
} from "@/components/portal/ShowcaseLightbox";
import { Navbar } from "@/components/portal/Navbar";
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

  test("[UI-001] TeamShowcaseSection slides only the inner image layer, filters hidden items, and ShowcaseLightbox enforces pointer-down backdrop guard", () => {
    const html = renderToStaticMarkup(
      createElement(TeamShowcaseSection, {
        title: "ผลงานของทีม",
        subtitle: "ภาพรวมภารกิจ",
        items: [
          sampleItem,
          {
            ...sampleItem,
            id: "show-hidden",
            title: "รายการที่ถูกซ่อน",
            imageUrl: "/placeholders/showcase-2.svg",
            sortOrder: 2,
            isVisible: false,
          },
          {
            ...sampleItem,
            id: "show-3",
            title: "ความพร้อมระบบห้องประชุม",
            imageUrl: "/placeholders/showcase-3.svg",
            sortOrder: 3,
            isVisible: true,
          },
        ],
      }),
    );

    expect(html).not.toContain("opacity:0");
    expect(html).not.toContain("รายการที่ถูกซ่อน");
    expect(html).not.toContain("/maps/thailand.webp");
    expect(html).toContain('data-portal-entry="gallery"');
    expect(html).toContain('data-portal-entry="heading"');

    const renderedButtons = html.match(/<button[\s\S]*?<\/button>/g) ?? [];
    expect(renderedButtons.length).toBe(2);
    for (const block of renderedButtons) {
      expect(block).not.toContain("<div");
    }

    const showcaseSource = readFileSync(
      path.join(
        process.cwd(),
        "src",
        "components",
        "portal",
        "TeamShowcaseSection.tsx",
      ),
      "utf8",
    );
    expect(showcaseSource).toContain("gallerySlide");
    expect(showcaseSource).toContain("useAnimationControls");
    expect(showcaseSource).toContain("initial={false}");
    expect(showcaseSource).toContain("naturalWidth > 0");
    expect(showcaseSource).not.toContain('initial="hidden"\n      whileInView="visible"');

    const lightboxSource = readFileSync(
      path.join(
        process.cwd(),
        "src",
        "components",
        "portal",
        "ShowcaseLightbox.tsx",
      ),
      "utf8",
    );
    expect(lightboxSource).toContain("onPointerDown");
    expect(lightboxSource).toContain("pointerDownOnBackdropRef");
  });

  test("[UI-002] computes clamped Lightbox open origin, applies data-lightbox-photo + data-press-icon, and adds fine-pointer Navbar underline", () => {
    expect(
      computeLightboxOpenOrigin(
        { left: 0, top: 0, width: 10, height: 10 },
        { width: 1440, height: 900 },
      ),
    ).toBe("15% 15%");
    expect(
      computeLightboxOpenOrigin(
        { left: 1400, top: 880, width: 40, height: 20 },
        { width: 1440, height: 900 },
      ),
    ).toBe("85% 85%");
    expect(
      computeLightboxOpenOrigin(
        { left: 520, top: 350, width: 400, height: 200 },
        { width: 1440, height: 900 },
      ),
    ).toBe("50% 50%");

    const lightboxReadyHtml = renderToStaticMarkup(
      createElement(ShowcaseLightbox, {
        item: sampleItem,
        openOrigin: "24% 38%",
        photoReadyAtOpen: true,
        onClose: vi.fn(),
      }),
    );
    expect(lightboxReadyHtml).toContain('data-lightbox-photo="ready"');
    expect(lightboxReadyHtml).toContain("transform-origin:24% 38%");
    expect(lightboxReadyHtml).toContain("h-[46dvh]");
    expect(lightboxReadyHtml).toContain("data-press-icon");
    // Panel, caption, and close button start at resting position (no opacity:0 hide)
    expect(lightboxReadyHtml).not.toContain("opacity:0");

    const lightboxStaticHtml = renderToStaticMarkup(
      createElement(ShowcaseLightbox, {
        item: sampleItem,
        openOrigin: "24% 38%",
        photoReadyAtOpen: false,
        onClose: vi.fn(),
      }),
    );
    expect(lightboxStaticHtml).toContain('data-lightbox-photo="static"');

    const navbarHtml = renderToStaticMarkup(
      createElement(Navbar, {
        siteTitle: "Communication_center",
        showVideoNav: false,
      }),
    );
    expect(navbarHtml).toContain("data-nav-label");
    expect(navbarHtml).toContain("min-h-[44px]");

    const globalsCss = readFileSync(
      path.join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(globalsCss).toContain("@keyframes cc-photo-open");
    expect(globalsCss).toContain("[data-lightbox-photo]");
    expect(globalsCss).toContain("[data-press-icon]");
    expect(globalsCss).toContain("scale(0.94)");
    expect(globalsCss).toContain("[data-nav-label]::after");
    expect(globalsCss).toContain("160ms");
  });
});
