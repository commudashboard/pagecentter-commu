import type { Variants } from "framer-motion";

export type SlideDirection = "left" | "right";

export const PORTAL_VIEWPORT = {
  once: true,
  amount: 0.2,
} as const;

const PORTAL_EASE = [0.22, 1, 0.36, 1] as const;

export interface PopUpVariantOptions {
  delay?: number;
  yOffset?: number;
  duration?: number;
}

export interface SlideVariantOptions {
  distance?: number;
  delay?: number;
  duration?: number;
}

/**
 * Computes alternating showcase slide direction in 0-based order:
 * 1st visible item (index 0) slides from left, 2nd (index 1) from right, etc.
 */
export function getShowcaseSlideDirection(index: number): SlideDirection {
  return Math.abs(Math.trunc(index)) % 2 === 0 ? "left" : "right";
}

/**
 * Accompanying showcase copy slides gently from the opposite side of its image.
 */
export function getShowcaseTextDirection(index: number): SlideDirection {
  return getShowcaseSlideDirection(index) === "left" ? "right" : "left";
}

/**
 * GPU-composited pop-up animation variants using only `opacity`, `y`, and `scale`.
 */
export function createPopUpVariants(options: PopUpVariantOptions = {}): Variants {
  const { delay = 0, yOffset = 24, duration = 0.55 } = options;

  return {
    hidden: {
      opacity: 0,
      y: yOffset,
      scale: 0.98,
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration,
        delay,
        ease: PORTAL_EASE,
      },
    },
  };
}

/**
 * GPU-composited horizontal slide-in variants using only `opacity` and `x`.
 */
export function createSlideVariants(
  direction: SlideDirection,
  options: SlideVariantOptions = {},
): Variants {
  const { distance = 60, delay = 0, duration = 0.65 } = options;
  const initialX = direction === "left" ? -Math.abs(distance) : Math.abs(distance);

  return {
    hidden: {
      opacity: 0,
      x: initialX,
    },
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        duration,
        delay,
        ease: PORTAL_EASE,
      },
    },
  };
}
