import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import {
  LOWER_ROW_LOGOS,
  TOOLS_MARQUEE_COPY,
  UPPER_ROW_LOGOS,
} from "@/config/marquee-logos";
import { NAVBAR_COLLAPSE_SCROLL_Y } from "@/components/portal/Navbar";
import { buildSeamlessHalfTrack } from "@/components/portal/ToolsMarqueeSection";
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
});
