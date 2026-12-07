import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  LOWER_ROW_LOGOS,
  TOOLS_MARQUEE_COPY,
  UPPER_ROW_LOGOS,
} from "@/config/marquee-logos";
import { HeroSection } from "@/components/portal/HeroSection";
import { NAVBAR_COLLAPSE_SCROLL_Y } from "@/components/portal/Navbar";
import { ProjectHubSection } from "@/components/portal/ProjectHubSection";
import { buildSeamlessHalfTrack } from "@/components/portal/ToolsMarqueeSection";
import { DEFAULT_PORTAL_SITE_SETTING } from "@/lib/portal-data";
import { safeUrlSchema } from "@/lib/security/validation";

describe("Typeform portal redesign contracts", () => {
  test("marquee logo rows have unique IDs, readable names, and valid optional URLs", () => {
    expect(TOOLS_MARQUEE_COPY.eyebrow.trim().length).toBeGreaterThan(0);
    expect(TOOLS_MARQUEE_COPY.heading.trim().length).toBeGreaterThan(0);
    expect(UPPER_ROW_LOGOS.length).toBeGreaterThanOrEqual(4);
    expect(LOWER_ROW_LOGOS.length).toBeGreaterThanOrEqual(4);

    const allLogos = [...UPPER_ROW_LOGOS, ...LOWER_ROW_LOGOS];
    const uniqueIds = new Set(allLogos.map((item) => item.id));
    expect(uniqueIds.size).toBe(allLogos.length);

    for (const item of allLogos) {
      expect(item.name.trim().length).toBeGreaterThan(0);
      if (item.imageSrc) {
        expect(safeUrlSchema.safeParse(item.imageSrc).success).toBe(true);
      }
      if (item.href) {
        expect(safeUrlSchema.safeParse(item.href).success).toBe(true);
      }
    }
  });

  test("buildSeamlessHalfTrack expands short logo arrays cleanly to avoid viewport gaps", () => {
    const sample = [
      { id: "a", name: "Tool A" },
      { id: "b", name: "Tool B" },
      { id: "c", name: "Tool C" },
    ];

    const expanded = buildSeamlessHalfTrack(sample, 10);
    expect(expanded.length).toBe(12);
    expect(expanded.map((item) => item.name).slice(0, 6)).toEqual([
      "Tool A",
      "Tool B",
      "Tool C",
      "Tool A",
      "Tool B",
      "Tool C",
    ]);
    expect(new Set(expanded.map((item) => item.id)).size).toBe(12);
    expect(buildSeamlessHalfTrack([], 10)).toEqual([]);
  });

  test("Navbar removes LIVE SIGNAL subtitle and configures positive scroll collapse threshold", () => {
    expect(NAVBAR_COLLAPSE_SCROLL_Y).toBeGreaterThan(0);
    const navbarSource = readFileSync(
      path.join(process.cwd(), "src", "components", "portal", "Navbar.tsx"),
      "utf8",
    );
    expect(navbarSource).not.toContain("LIVE SIGNAL");
    expect(navbarSource).not.toContain("INTERNAL PORTAL");
    expect(navbarSource).toContain("data-brand-collapsed");
  });

  test("Portal uses full-width edge-to-edge Navbar, Hero lavender background, and Footer bar", () => {
    const navbarSource = readFileSync(
      path.join(process.cwd(), "src", "components", "portal", "Navbar.tsx"),
      "utf8",
    );
    expect(navbarSource).not.toContain("max-w-[1360px]");
    expect(navbarSource).toContain("md:grid-cols-[1fr_auto_1fr]");

    const heroSource = readFileSync(
      path.join(process.cwd(), "src", "components", "portal", "HeroSection.tsx"),
      "utf8",
    );
    expect(heroSource).not.toContain("max-w-[1360px]");
    expect(heroSource).not.toContain("rounded-[28px]");
    expect(heroSource).toContain('bg-[#F7EDFC]');

    const footerSource = readFileSync(
      path.join(process.cwd(), "src", "components", "portal", "Footer.tsx"),
      "utf8",
    );
    expect(footerSource).not.toContain("max-w-[1360px]");
  });

  test("Uses Apple-style San Francisco + Thai system stack with Inter & Anuphan webfont fallback and weight-600 Sans display headings", () => {
    const layoutSource = readFileSync(
      path.join(process.cwd(), "src", "app", "layout.tsx"),
      "utf8",
    );
    expect(layoutSource).toContain("Inter");
    expect(layoutSource).toContain("Anuphan");
    expect(layoutSource).toContain("--font-apple-latin");
    expect(layoutSource).toContain("--font-apple-thai");
    expect(layoutSource).toContain("adjustFontFallback: false");
    expect(layoutSource).not.toContain("Instrument_Serif");
    expect(layoutSource).not.toContain("Noto_Serif_Thai");

    const cssSource = readFileSync(
      path.join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(cssSource).toContain("-apple-system");
    expect(cssSource).toContain('"SF Pro Text"');
    expect(cssSource).toContain('"SF Pro Display"');
    expect(cssSource).toContain('"SF Pro TH"');
    expect(cssSource).toContain("var(--font-apple-latin)");
    expect(cssSource).toContain("var(--font-apple-thai)");
    expect(cssSource).toContain('"Sukhumvit Set"');
    expect(cssSource).toContain('"Thonburi"');

    const headingFiles = [
      "src/components/portal/HeroSection.tsx",
      "src/components/portal/ProjectHubSection.tsx",
      "src/components/portal/FeaturedVideoSection.tsx",
      "src/components/portal/TeamShowcaseSection.tsx",
      "src/components/portal/TeamMembersSection.tsx",
      "src/components/portal/TeamMemberCard.tsx",
      "src/components/portal/ToolsMarqueeSection.tsx",
      "src/components/portal/ShowcaseLightbox.tsx",
      "src/components/portal/Footer.tsx",
      "src/components/admin/LoginForm.tsx",
      "src/components/admin/AdminDashboard.tsx",
      "src/components/admin/AdminAlertsModal.tsx",
    ];

    for (const relPath of headingFiles) {
      const src = readFileSync(path.join(process.cwd(), relPath), "utf8");
      expect(src, `${relPath} must use Apple Sans display instead of font-serif`).not.toContain(
        "font-serif",
      );
      expect(src, `${relPath} must use font-display`).toContain("font-display");
      expect(src, `${relPath} must use font-semibold (weight 600)`).toContain(
        "font-semibold",
      );
    }
  });

  test("[UI-001] Hero renders copy and buttons at resting frame-1 state, ProjectHub keeps hit targets stationary, and CSS enforces fine-pointer arrows + reduced motion", () => {
    const sampleLinks = [
      {
        id: "link-1",
        title: "ตาราง OT",
        description: "จัดการตารางเวรและ OT",
        url: "https://example.com/ot",
        iconKey: "CalendarClock",
        badgeText: "พร้อมใช้งาน",
        openInNewTab: true,
        sortOrder: 1,
        isVisible: true,
      },
    ];

    const heroHtml = renderToStaticMarkup(
      createElement(HeroSection, {
        settings: DEFAULT_PORTAL_SITE_SETTING,
        links: sampleLinks,
        linkCount: 1,
        showcaseCount: 2,
        toolCount: 8,
      }),
    );

    // First-frame HTML must keep headline, CTA, and quick-access links immediately visible (no hidden opacity:0)
    expect(heroHtml).not.toContain("opacity:0");
    expect(heroHtml).toContain('data-portal-entry="hero-decor"');
    expect(heroHtml).toContain('data-portal-entry="link-arrow"');
    expect(heroHtml).toContain("เข้าสู่ศูนย์รวมระบบงาน");

    const projectHubHtml = renderToStaticMarkup(
      createElement(ProjectHubSection, {
        title: "ศูนย์รวมระบบงาน",
        subtitle: "เข้าถึงทุกระบบงานของทีมได้อย่างรวดเร็ว",
        links: sampleLinks,
      }),
    );

    expect(projectHubHtml).not.toContain("opacity:0");
    expect(projectHubHtml).toContain('data-portal-entry="heading"');
    expect(projectHubHtml).toContain('data-portal-entry="link-arrow"');
    expect(projectHubHtml).toContain("ตาราง OT");

    const projectHubSource = readFileSync(
      path.join(
        process.cwd(),
        "src",
        "components",
        "portal",
        "ProjectHubSection.tsx",
      ),
      "utf8",
    );
    expect(projectHubSource).not.toContain("hover:-translate-y-1");
    expect(projectHubSource).not.toContain('initial="hidden"');
    expect(projectHubSource).not.toContain("text-[#8A7F8D]");

    const cssSource = readFileSync(
      path.join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(cssSource).toContain("[data-portal-entry]");
    expect(cssSource).toContain("prefers-reduced-motion: reduce");
    expect(cssSource).toContain("(hover: hover) and (pointer: fine)");
    expect(cssSource).toContain("140ms");
    expect(cssSource).toContain("translateX(2px)");
  });
});
