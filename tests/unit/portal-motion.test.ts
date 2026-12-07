import { describe, expect, test } from "vitest";
import {
  APPLE_PILL_EXPAND_DELAY_MS,
  createAppleCloseButtonVariants,
  createAppleLightboxBackdropVariants,
  createAppleLightboxModalVariants,
  createApplePillLabelVariants,
  createApplePillVariants,
  createPopUpVariants,
  createSlideVariants,
  gallerySlide,
  getShowcaseSlideDirection,
  getShowcaseTextDirection,
  heroDecorEntry,
  PORTAL_MOTION_SPECS,
  PORTAL_VIEWPORT,
  portalHeadingEntry,
  resolveGallerySlideTarget,
  resolveHeadingEntryTarget,
  resolveHeroDecorEntryTarget,
  resolvePortalMotionTier,
} from "@/lib/motion";

const FORBIDDEN_LAYOUT_AND_FILTER_KEYS = new Set([
  "top",
  "left",
  "right",
  "bottom",
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "filter",
  "backdropFilter",
  "blur",
]);

const ALLOWED_GPU_KEYS = new Set([
  "opacity",
  "x",
  "y",
  "z",
  "scale",
  "scaleX",
  "scaleY",
  "rotate",
  "rotateX",
  "rotateY",
  "rotateZ",
]);

function assertGpuOnlyVariant(variantObj: Record<string, unknown>) {
  for (const [stateName, stateValue] of Object.entries(variantObj)) {
    if (typeof stateValue !== "object" || stateValue === null) {
      continue;
    }

    for (const propKey of Object.keys(stateValue)) {
      if (propKey === "transition") {
        continue;
      }
      expect(
        FORBIDDEN_LAYOUT_AND_FILTER_KEYS.has(propKey),
        `Variant state "${stateName}" must not animate layout/filter property "${propKey}"`,
      ).toBe(false);
      expect(
        ALLOWED_GPU_KEYS.has(propKey),
        `Variant state "${stateName}" contains non-GPU property "${propKey}"`,
      ).toBe(true);
    }
  }
}

describe("portal motion contracts", () => {
  test("alternates odd index=0 -> left, even index=1 -> right, index=2 -> left", () => {
    expect(getShowcaseSlideDirection(0)).toBe("left");
    expect(getShowcaseSlideDirection(1)).toBe("right");
    expect(getShowcaseSlideDirection(2)).toBe("left");
    expect(getShowcaseSlideDirection(3)).toBe("right");
    expect(getShowcaseSlideDirection(4)).toBe("left");

    // Accompanying text slides from the opposite direction
    expect(getShowcaseTextDirection(0)).toBe("right");
    expect(getShowcaseTextDirection(1)).toBe("left");
    expect(getShowcaseTextDirection(2)).toBe("right");
  });

  test("popUp and slide variants animate only GPU-composited keys (opacity, x, y, scale) and never layout properties (top, left, width, height, margin)", () => {
    const popUp = createPopUpVariants();
    const slideLeft = createSlideVariants("left");
    const slideRight = createSlideVariants("right");

    assertGpuOnlyVariant(popUp as Record<string, unknown>);
    assertGpuOnlyVariant(slideLeft as Record<string, unknown>);
    assertGpuOnlyVariant(slideRight as Record<string, unknown>);

    expect(popUp.hidden).toMatchObject({ opacity: 0 });
    expect(popUp.visible).toMatchObject({ opacity: 1, y: 0, scale: 1 });

    expect(slideLeft.hidden).toMatchObject({ opacity: 0, x: -60 });
    expect(slideLeft.visible).toMatchObject({ opacity: 1, x: 0 });

    expect(slideRight.hidden).toMatchObject({ opacity: 0, x: 60 });
    expect(slideRight.visible).toMatchObject({ opacity: 1, x: 0 });

    expect(PORTAL_VIEWPORT).toEqual({ once: true, amount: 0.2 });
  });

  test("Apple pill, lightbox, and bouncing close button variants animate strictly GPU-composited keys", () => {
    expect(APPLE_PILL_EXPAND_DELAY_MS).toBe(320);

    const pill = createApplePillVariants();
    const pillLabel = createApplePillLabelVariants();
    const backdrop = createAppleLightboxBackdropVariants();
    const modal = createAppleLightboxModalVariants();
    const closeBtn = createAppleCloseButtonVariants();

    assertGpuOnlyVariant(pill as Record<string, unknown>);
    assertGpuOnlyVariant(pillLabel as Record<string, unknown>);
    assertGpuOnlyVariant(backdrop as Record<string, unknown>);
    assertGpuOnlyVariant(modal as Record<string, unknown>);
    assertGpuOnlyVariant(closeBtn as Record<string, unknown>);

    expect(pill.hidden).toMatchObject({ opacity: 0, y: 18, scale: 0.45 });
    expect(pill.visible).toMatchObject({ opacity: 1, y: 0, scale: 1 });
    const pillTransition = (
      pill.visible as { transition?: { type?: string; stiffness?: number } }
    ).transition;
    expect(pillTransition?.type).toBe("spring");
    expect(pillTransition?.stiffness).toBeLessThanOrEqual(300);
    expect(pill.exit).toMatchObject({ opacity: 0 });

    const labelTransition = (
      pillLabel.visible as { transition?: { duration?: number } }
    ).transition;
    expect(labelTransition?.duration).toBeGreaterThanOrEqual(0.38);

    expect(closeBtn.hidden).toMatchObject({ opacity: 0, y: 28, scale: 0.35 });
    expect(closeBtn.visible).toMatchObject({ opacity: 1, y: 0, scale: 1 });
    const closeTransition = (
      closeBtn.visible as { transition?: { type?: string; delay?: number } }
    ).transition;
    expect(closeTransition?.type).toBe("spring");
    expect(closeTransition?.delay).toBeGreaterThanOrEqual(0.16);
    expect(closeBtn.exit).toMatchObject({ opacity: 0 });
  });

  test("[UI-001] resolves responsive viewport tiers strictly at <768, 768-1023, and >=1024", () => {
    expect(resolvePortalMotionTier(375)).toBe("mobile");
    expect(resolvePortalMotionTier(767)).toBe("mobile");
    expect(resolvePortalMotionTier(768)).toBe("tablet");
    expect(resolvePortalMotionTier(1023)).toBe("tablet");
    expect(resolvePortalMotionTier(1024)).toBe("desktop");
    expect(resolvePortalMotionTier(1440)).toBe("desktop");

    expect(PORTAL_MOTION_SPECS.desktop).toMatchObject({
      headingOffsetY: 14,
      heroDecorDuration: 0.4,
      headingDuration: 0.36,
      galleryDistanceX: 32,
      galleryDuration: 0.52,
      galleryStagger: 0.045,
    });
    expect(PORTAL_MOTION_SPECS.tablet).toMatchObject({
      headingOffsetY: 10,
      heroDecorDuration: 0.4,
      headingDuration: 0.32,
      galleryDistanceX: 20,
      galleryDuration: 0.44,
      galleryStagger: 0.03,
    });
    expect(PORTAL_MOTION_SPECS.mobile).toMatchObject({
      headingOffsetY: 8,
      heroDecorDuration: 0.4,
      headingDuration: 0.26,
      galleryDistanceX: 12,
      galleryDuration: 0.34,
      galleryStagger: 0,
    });
  });

  test("[UI-001] Hero decor, heading entry (full opacity), and alternating gallerySlide enforce exact specs, GPU-only keys, and reduced motion", () => {
    const heroDesktop = resolveHeroDecorEntryTarget("desktop", false);
    const heroTablet = resolveHeroDecorEntryTarget("tablet", false);
    const heroMobile = resolveHeroDecorEntryTarget("mobile", false);
    const heroReduced = resolveHeroDecorEntryTarget("desktop", true);

    assertGpuOnlyVariant({ enter: heroDesktop });
    assertGpuOnlyVariant({ enter: heroReduced });
    expect(heroDesktop).toEqual({
      y: [14, 0],
      opacity: [0.86, 1],
      transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
    });
    expect(heroTablet.y).toEqual([10, 0]);
    expect(heroMobile.y).toEqual([8, 0]);
    expect(heroReduced).toEqual({
      y: 0,
      opacity: 1,
      transition: { duration: 0 },
    });

    const headingDesktop = resolveHeadingEntryTarget("desktop", false);
    const headingTablet = resolveHeadingEntryTarget("tablet", false);
    const headingMobile = resolveHeadingEntryTarget("mobile", false);
    const headingReduced = resolveHeadingEntryTarget("desktop", true);

    assertGpuOnlyVariant({ enter: headingDesktop });
    assertGpuOnlyVariant({ enter: headingReduced });
    // Headings must stay 100% opaque at all times per [UI-001]
    expect("opacity" in headingDesktop).toBe(false);
    expect(headingDesktop).toEqual({
      y: [14, 0],
      transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
    });
    expect(headingTablet).toEqual({
      y: [10, 0],
      transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
    });
    expect(headingMobile).toEqual({
      y: [8, 0],
      transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
    });
    expect(headingReduced).toEqual({
      y: 0,
      transition: { duration: 0 },
    });

    const galleryOddDesktop = resolveGallerySlideTarget(
      { visibleIndex: 0, slotInRow: 0 },
      "desktop",
      false,
    );
    const galleryEvenDesktop = resolveGallerySlideTarget(
      { visibleIndex: 1, slotInRow: 1 },
      "desktop",
      false,
    );
    const galleryCappedDesktop = resolveGallerySlideTarget(
      { visibleIndex: 2, slotInRow: 5 },
      "desktop",
      false,
    );
    const galleryTabletSlot2 = resolveGallerySlideTarget(
      { visibleIndex: 1, slotInRow: 4 },
      "tablet",
      false,
    );
    const galleryMobile = resolveGallerySlideTarget(
      { visibleIndex: 0, slotInRow: 2 },
      "mobile",
      false,
    );
    const galleryReduced = resolveGallerySlideTarget(
      { visibleIndex: 0, slotInRow: 1 },
      "desktop",
      true,
    );

    assertGpuOnlyVariant({ enter: galleryOddDesktop });
    assertGpuOnlyVariant({ enter: galleryEvenDesktop });
    assertGpuOnlyVariant({ enter: galleryReduced });

    expect(galleryOddDesktop).toEqual({
      x: [-32, 0],
      opacity: [0.86, 1],
      transition: {
        duration: 0.52,
        delay: 0,
        ease: [0.22, 1, 0.36, 1],
      },
    });
    expect(galleryEvenDesktop).toEqual({
      x: [32, 0],
      opacity: [0.86, 1],
      transition: {
        duration: 0.52,
        delay: 0.045,
        ease: [0.22, 1, 0.36, 1],
      },
    });
    expect(galleryCappedDesktop.transition.delay).toBeCloseTo(0.09, 6);
    expect(galleryTabletSlot2).toEqual({
      x: [20, 0],
      opacity: [0.86, 1],
      transition: {
        duration: 0.44,
        delay: 0.06,
        ease: [0.22, 1, 0.36, 1],
      },
    });
    expect(galleryMobile).toEqual({
      x: [-12, 0],
      opacity: [0.86, 1],
      transition: {
        duration: 0.34,
        delay: 0,
        ease: [0.22, 1, 0.36, 1],
      },
    });
    expect(galleryReduced).toEqual({
      x: 0,
      opacity: 1,
      transition: { duration: 0 },
    });

    // SSR fallback (window undefined in Node vitest) resolves cleanly to resting target
    expect(typeof heroDecorEntry.enter).toBe("function");
    expect(typeof portalHeadingEntry.enter).toBe("function");
    expect(typeof gallerySlide.enter).toBe("function");
  });
});
