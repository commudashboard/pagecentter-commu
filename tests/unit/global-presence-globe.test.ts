import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { GlobalPresenceSection } from "@/components/portal/GlobalPresenceSection";
import {
  PTT_GLOBAL_OFFICES,
  PTT_OFFICE_REGIONS,
} from "@/config/global-offices";
import {
  advanceAutoRotateLongitude,
  clampLatitude,
  clipSphereRingToFrontHemisphere,
  clusterVisiblePins,
  computePinCardPlacement,
  GLOBE_AUTO_ROTATE_DEG_PER_SEC,
  GLOBE_INITIAL_CENTER,
  GLOBE_LATITUDE_LIMIT,
  projectOrthographicPoint,
  shortestLongitudeDelta,
} from "@/lib/globe-projection";

describe("[UI-004] PTT Global Presence 16:9 interactive globe", () => {
  test("ships compact valid Natural Earth 1:110m land + Thailand polygon dataset in public/maps/", () => {
    const filePath = path.join(
      process.cwd(),
      "public",
      "maps",
      "world-land-110m.json",
    );
    const raw = readFileSync(filePath, "utf8");
    expect(raw.length).toBeGreaterThan(20_000);
    expect(raw.length).toBeLessThan(200_000);

    const parsed = JSON.parse(raw) as {
      landRings: [number, number][][];
      thailandRings: [number, number][][];
    };
    expect(parsed.landRings.length).toBeGreaterThanOrEqual(100);
    expect(parsed.thailandRings.length).toBeGreaterThanOrEqual(1);

    for (const [lon, lat] of parsed.thailandRings[0]) {
      expect(lon).toBeGreaterThanOrEqual(95);
      expect(lon).toBeLessThanOrEqual(107);
      expect(lat).toBeGreaterThanOrEqual(5);
      expect(lat).toBeLessThanOrEqual(21);
    }
  });

  test("defines Bangkok HQ plus all 5 global PTT offices grouped by 4 regions", () => {
    expect(PTT_GLOBAL_OFFICES.length).toBe(6);
    expect(PTT_OFFICE_REGIONS.map((r) => r.id)).toEqual([
      "asia",
      "middle-east",
      "europe",
      "north-america",
    ]);

    const hq = PTT_GLOBAL_OFFICES.find((office) => office.isHeadquarters);
    expect(hq?.id).toBe("bangkok-hq");
    expect(hq?.regionId).toBe("asia");

    const officeNames = PTT_GLOBAL_OFFICES.map((o) => o.name);
    expect(officeNames).toContain("PTT International Trading Pte Ltd");
    expect(officeNames).toContain("สำนักงานตัวแทน ณ นครเซี่ยงไฮ้");
    expect(officeNames).toContain("PTT MEA Ltd");
    expect(officeNames).toContain("PTT International Trading London Ltd");
    expect(officeNames).toContain("PTT International Trading USA Inc.");

    const uniqueIds = new Set(PTT_GLOBAL_OFFICES.map((o) => o.id));
    expect(uniqueIds.size).toBe(PTT_GLOBAL_OFFICES.length);
  });

  test("auto-rotates landmasses visually left-to-right at 3 deg/s, clamps latitude to +-65, and computes shortest rotation arc", () => {
    expect(GLOBE_AUTO_ROTATE_DEG_PER_SEC).toBe(3);
    expect(GLOBE_LATITUDE_LIMIT).toBe(65);
    expect(clampLatitude(80)).toBe(65);
    expect(clampLatitude(-85)).toBe(-65);
    expect(clampLatitude(24)).toBe(24);

    // Shortest arc across the antimeridian
    expect(shortestLongitudeDelta(170, -170)).toBeCloseTo(20, 5);
    expect(shortestLongitudeDelta(-170, 170)).toBeCloseTo(-20, 5);
    expect(shortestLongitudeDelta(100, 54)).toBeCloseTo(-46, 5);

    // Visually left-to-right means a front-hemisphere point moves toward larger screen X
    const beforeLon = GLOBE_INITIAL_CENTER.lon;
    const afterLon = advanceAutoRotateLongitude(beforeLon, 1);
    const pBefore = projectOrthographicPoint(
      100.5,
      13.75,
      beforeLon,
      GLOBE_INITIAL_CENTER.lat,
      272,
      640,
      360,
    );
    const pAfter = projectOrthographicPoint(
      100.5,
      13.75,
      afterLon,
      GLOBE_INITIAL_CENTER.lat,
      272,
      640,
      360,
    );
    expect(pBefore.visible).toBe(true);
    expect(pAfter.visible).toBe(true);
    expect(pAfter.x).toBeGreaterThan(pBefore.x);

    // Back-hemisphere office (Houston while centered on Bangkok) is occluded
    const houstonFromAsia = projectOrthographicPoint(
      -95.37,
      29.76,
      100.5,
      13.75,
      272,
      640,
      360,
    );
    expect(houstonFromAsia.visible).toBe(false);
    expect(houstonFromAsia.z).toBeLessThan(0);
  });

  test("clips horizon-crossing polygon rings safely inside the unit disk and clusters overlapping mobile pins", () => {
    // Large synthetic ring crossing from front hemisphere into back hemisphere
    const straddlingRing: [number, number][] = [
      [80, 20],
      [140, 20],
      [-140, 20],
      [-140, -10],
      [140, -10],
      [80, -10],
      [80, 20],
    ];
    const clipped = clipSphereRingToFrontHemisphere(straddlingRing, 100, 10);
    expect(clipped.length).toBeGreaterThan(0);
    for (const poly of clipped) {
      expect(poly.length).toBeGreaterThanOrEqual(3);
      for (const [ux, uy] of poly) {
        expect(ux * ux + uy * uy).toBeLessThanOrEqual(1.01);
      }
    }

    // Mobile Ø160px globe: Bangkok & Singapore are < 38px apart -> clustered into one 44px target
    const mobileProjected = PTT_GLOBAL_OFFICES.map((office) => ({
      office,
      ...projectOrthographicPoint(office.lon, office.lat, 102, 10, 80, 171, 96),
    })).filter((item) => item.visible);

    const mobileClusters = clusterVisiblePins(mobileProjected, 38);
    expect(mobileClusters.some((c) => c.items.length >= 2)).toBe(true);

    // Desktop Ø544px globe: Bangkok & Singapore are well separated -> separate individual pins
    const desktopProjected = PTT_GLOBAL_OFFICES.map((office) => ({
      office,
      ...projectOrthographicPoint(office.lon, office.lat, 102, 10, 272, 640, 360),
    })).filter((item) => item.visible);

    const desktopClusters = clusterVisiblePins(desktopProjected, 38);
    expect(desktopClusters.every((c) => c.items.length === 1)).toBe(true);
  });

  test("never inverts any of the 276 country polygons across all 6 PTT views and full 360-degree rotation", () => {
    const filePath = path.join(
      process.cwd(),
      "public",
      "maps",
      "world-land-110m.json",
    );
    const data = JSON.parse(readFileSync(filePath, "utf8")) as {
      landRings: [number, number][][];
      thailandRings: [number, number][][];
    };

    const polygonArea = (poly: [number, number][]) => {
      let sum = 0;
      for (let i = 0; i < poly.length; i += 1) {
        const [x1, y1] = poly[i];
        const [x2, y2] = poly[(i + 1) % poly.length];
        sum += x1 * y2 - x2 * y1;
      }
      return Math.abs(sum) / 2;
    };

    const testViews: [number, number][] = [
      ...PTT_GLOBAL_OFFICES.map((o): [number, number] => [o.lon, o.lat]),
      [0, 16],
      [60, 16],
      [120, 16],
      [180, 16],
      [-120, 16],
      [-60, 16],
    ];

    for (const [cLon, cLat] of testViews) {
      let renderedCount = 0;
      for (const ring of [...data.landRings, ...data.thailandRings]) {
        const polys = clipSphereRingToFrontHemisphere(ring, cLon, cLat);
        for (const poly of polys) {
          renderedCount += 1;
          const area = polygonArea(poly);
          // No single country can ever exceed 25% of the unit-sphere front disk (area pi ~= 3.14)
          expect(
            area,
            `Inverted/oversized polygon at (${cLon}, ${cLat}): area=${area.toFixed(3)}`,
          ).toBeLessThan(Math.PI * 0.25);
        }
      }
      expect(renderedCount).toBeGreaterThanOrEqual(20);
    }
  });

  test("computes side slide-out card placement with right default, left edge-flip, and mobile inline fallback", () => {
    const rightSide = computePinCardPlacement(420, 320, 1280, 720, 256, 150);
    expect(rightSide.mode).toBe("floating");
    if (rightSide.mode === "floating") {
      expect(rightSide.side).toBe("right");
      expect(rightSide.left).toBeGreaterThan(420);
    }

    const flippedLeft = computePinCardPlacement(1100, 320, 1280, 720, 256, 150);
    expect(flippedLeft.mode).toBe("floating");
    if (flippedLeft.mode === "floating") {
      expect(flippedLeft.side).toBe("left");
      expect(flippedLeft.left + 256).toBeLessThan(1100);
    }

    const mobileInline = computePinCardPlacement(170, 96, 343, 193, 256, 150);
    expect(mobileInline.mode).toBe("inline");
  });

  test("renders accessible 16:9 Light Editorial GlobalPresenceSection with all 6 offices and directory fallback before JS", () => {
    const html = renderToStaticMarkup(createElement(GlobalPresenceSection));

    expect(html).toContain('id="global-presence"');
    expect(html).toContain("max-w-[1280px]");
    expect(html).toContain("aspect-video");
    expect(html).toContain("font-display");
    expect(html).toContain("font-semibold");
    expect(html).not.toContain("font-serif");
    expect(html).toContain("ปตท. สำนักงานใหญ่");
    expect(html).toContain("PTT International Trading Pte Ltd");
    expect(html).toContain("สำนักงานตัวแทน ณ นครเซี่ยงไฮ้");
    expect(html).toContain("PTT MEA Ltd");
    expect(html).toContain("PTT International Trading London Ltd");
    expect(html).toContain("PTT International Trading USA Inc.");
    expect(html).toContain("min-h-[44px]");

    const globalsCss = readFileSync(
      path.join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(globalsCss).toContain("globe-pin-pulse");
  });
});
