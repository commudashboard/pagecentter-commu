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
  getShowcaseSlideDirection,
  getShowcaseTextDirection,
  PORTAL_VIEWPORT,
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
});
