import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  computeThailandSceneTransforms,
  computeThailandZoomFactor,
  THAILAND_MAP_ALT,
  THAILAND_REST_SCALE,
  THAILAND_ZOOM_MAX,
  ThailandZoomScene,
} from "@/components/portal/ThailandZoomScene";
import { TeamShowcaseSection } from "@/components/portal/TeamShowcaseSection";

describe("[UI-003] ThailandZoomScene scroll math, assets, and SSR/empty-state contracts", () => {
  test("verifies all three WebP map assets exist in public/maps/ with valid RIFF/WEBP headers", () => {
    const mapFiles = ["globe.webp", "southeast-asia.webp", "thailand.webp"];
    for (const fileName of mapFiles) {
      const filePath = path.join(process.cwd(), "public", "maps", fileName);
      const buf = readFileSync(filePath);
      expect(buf.length).toBeGreaterThan(1000);
      expect(buf.length).toBeLessThan(4 * 1024 * 1024);
      expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    }
  });

  test("computes continuous GPU-only zoom progression from globe (1x) -> SEA (~2.8x) -> Thailand (7.4x)", () => {
    expect(THAILAND_ZOOM_MAX).toBe(7.4);
    expect(THAILAND_REST_SCALE).toBeCloseTo(7.4 / 6, 4);

    const start = computeThailandSceneTransforms(0);
    expect(start.zoom).toBe(1);
    expect(start.globeScale).toBe(1);
    expect(start.asiaAlpha).toBe(0);
    expect(start.thaiAlpha).toBe(0);
    expect(start.labelAlpha).toBe(0);

    const preZoom = computeThailandSceneTransforms(0.08);
    expect(preZoom.zoom).toBe(1);
    expect(preZoom.asiaAlpha).toBe(0);

    const mid = computeThailandSceneTransforms(0.48);
    expect(mid.zoom).toBeGreaterThan(2.5);
    expect(mid.zoom).toBeLessThan(3.0);
    expect(mid.asiaAlpha).toBeGreaterThan(0);
    expect(mid.thaiAlpha).toBe(0);
    expect(mid.labelAlpha).toBe(0);

    const late = computeThailandSceneTransforms(0.75);
    expect(late.zoom).toBeGreaterThan(6.0);
    expect(late.asiaAlpha).toBe(1);
    expect(late.thaiAlpha).toBeGreaterThan(0);
    expect(late.labelAlpha).toBe(0);

    const settled = computeThailandSceneTransforms(0.88);
    expect(settled.zoom).toBeCloseTo(7.4, 4);
    expect(settled.thaiScale).toBeCloseTo(7.4 / 6, 4);
    expect(settled.asiaAlpha).toBe(1);
    expect(settled.thaiAlpha).toBe(1);
    expect(settled.labelAlpha).toBe(1);

    const end = computeThailandSceneTransforms(1);
    expect(end.zoom).toBeCloseTo(7.4, 4);
    expect(end.thaiScale).toBeCloseTo(7.4 / 6, 4);
    expect(end.labelAlpha).toBe(1);

    // Strictly monotonic forward progression
    let prev = computeThailandZoomFactor(0);
    for (let step = 1; step <= 20; step += 1) {
      const next = computeThailandZoomFactor(step / 20);
      expect(next).toBeGreaterThanOrEqual(prev);
      prev = next;
    }
  });

  test("renders resting Thailand HTML and accessible Thai alt immediately before JS and preserves TeamShowcase empty state", () => {
    const sceneHtml = renderToStaticMarkup(createElement(ThailandZoomScene));
    expect(sceneHtml).toContain("/maps/thailand.webp");
    expect(sceneHtml).toContain(`alt="${THAILAND_MAP_ALT}"`);
    expect(sceneHtml).toContain("ประเทศไทย");
    expect(sceneHtml).toContain('aria-hidden="true"');
    expect(sceneHtml).toContain("thailand-zoom-frame");

    const showcaseWithItemsHtml = renderToStaticMarkup(
      createElement(TeamShowcaseSection, {
        title: "ผลงานของทีม",
        subtitle: "ภาพรวมภารกิจ",
        items: [
          {
            id: "show-1",
            title: "ศูนย์ปฏิบัติการสื่อสาร",
            caption: "ติดตามสถานะระบบสื่อสาร",
            category: "Operations",
            imageUrl: "/placeholders/showcase-1.svg",
            sortOrder: 1,
            isVisible: true,
          },
        ],
      }),
    );
    expect(showcaseWithItemsHtml).toContain("/maps/thailand.webp");
    expect(showcaseWithItemsHtml).toContain("thailand-zoom-frame");

    const showcaseEmptyHtml = renderToStaticMarkup(
      createElement(TeamShowcaseSection, {
        title: "ผลงานของทีม",
        subtitle: "ภาพรวมภารกิจ",
        items: [],
      }),
    );
    expect(showcaseEmptyHtml).not.toContain("thailand-zoom-frame");
    expect(showcaseEmptyHtml).toContain("ยังไม่มีภาพผลงานทีมที่เผยแพร่ในขณะนี้");
  });
});
