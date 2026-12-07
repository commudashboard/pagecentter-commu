import type { Variants } from "framer-motion";

export type SlideDirection = "left" | "right";
export type PortalMotionViewportTier = "desktop" | "tablet" | "mobile";

export interface GalleryEntry {
  visibleIndex: number;
  slotInRow: number;
}

export const PORTAL_VIEWPORT = {
  once: true,
  amount: 0.2,
} as const;

const PORTAL_EASE = [0.22, 1, 0.36, 1] as const;

export const PORTAL_MOTION_SPECS = {
  desktop: {
    headingOffsetY: 14,
    heroDecorDuration: 0.4,
    headingDuration: 0.36,
    galleryDistanceX: 32,
    galleryDuration: 0.52,
    galleryStagger: 0.045,
  },
  tablet: {
    headingOffsetY: 10,
    heroDecorDuration: 0.4,
    headingDuration: 0.32,
    galleryDistanceX: 20,
    galleryDuration: 0.44,
    galleryStagger: 0.03,
  },
  mobile: {
    headingOffsetY: 8,
    heroDecorDuration: 0.4,
    headingDuration: 0.26,
    galleryDistanceX: 12,
    galleryDuration: 0.34,
    galleryStagger: 0,
  },
} as const;

export function resolvePortalMotionTier(
  viewportWidth?: number,
): PortalMotionViewportTier {
  if (typeof viewportWidth === "number") {
    if (viewportWidth >= 1024) {
      return "desktop";
    }
    if (viewportWidth >= 768) {
      return "tablet";
    }
    return "mobile";
  }

  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "desktop";
  }

  if (window.matchMedia("(min-width: 1024px)").matches) {
    return "desktop";
  }
  if (window.matchMedia("(min-width: 768px)").matches) {
    return "tablet";
  }
  return "mobile";
}

export function isReducedMotionPreferred(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function resolveHeroDecorEntryTarget(
  tier: PortalMotionViewportTier,
  reducedMotion: boolean,
) {
  if (reducedMotion) {
    return {
      y: 0,
      opacity: 1,
      transition: { duration: 0 },
    };
  }

  const spec = PORTAL_MOTION_SPECS[tier];
  return {
    y: [spec.headingOffsetY, 0],
    opacity: [0.86, 1],
    transition: {
      duration: spec.heroDecorDuration,
      ease: PORTAL_EASE,
    },
  };
}

export function resolveHeadingEntryTarget(
  tier: PortalMotionViewportTier,
  reducedMotion: boolean,
) {
  if (reducedMotion) {
    return {
      y: 0,
      transition: { duration: 0 },
    };
  }

  const spec = PORTAL_MOTION_SPECS[tier];
  return {
    y: [spec.headingOffsetY, 0],
    transition: {
      duration: spec.headingDuration,
      ease: PORTAL_EASE,
    },
  };
}

export function resolveGallerySlideTarget(
  entry: GalleryEntry,
  tier: PortalMotionViewportTier,
  reducedMotion: boolean,
) {
  if (reducedMotion) {
    return {
      x: 0,
      opacity: 1,
      transition: { duration: 0 },
    };
  }

  const spec = PORTAL_MOTION_SPECS[tier];
  const direction = getShowcaseSlideDirection(entry.visibleIndex) === "left" ? -1 : 1;
  const clampedSlot = Math.min(Math.max(Math.trunc(entry.slotInRow), 0), 2);

  return {
    x: [direction * spec.galleryDistanceX, 0],
    opacity: [0.86, 1],
    transition: {
      duration: spec.galleryDuration,
      delay: clampedSlot * spec.galleryStagger,
      ease: PORTAL_EASE,
    },
  };
}

/**
 * [UI-001] One-time decorative Hero spotlight rise (GPU-only `y` + `opacity`).
 */
export const heroDecorEntry: Variants = {
  enter: () =>
    resolveHeroDecorEntryTarget(
      resolvePortalMotionTier(),
      isReducedMotionPreferred(),
    ),
};

/**
 * [UI-001] One-time full-opacity section heading rise (GPU-only `y`, never dims opacity).
 */
export const portalHeadingEntry: Variants = {
  enter: () =>
    resolveHeadingEntryTarget(
      resolvePortalMotionTier(),
      isReducedMotionPreferred(),
    ),
};

/**
 * [UI-001] Alternating in-frame gallery image slide (GPU-only `x` + `opacity`).
 */
export const gallerySlide: Variants = {
  enter: (entry: GalleryEntry = { visibleIndex: 0, slotInRow: 0 }) =>
    resolveGallerySlideTarget(
      entry,
      resolvePortalMotionTier(),
      isReducedMotionPreferred(),
    ),
};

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

export const APPLE_PILL_EXPAND_DELAY_MS = 320;

/**
 * Apple-inspired Stage-1 spring pop-up for the floating hover pill (`opacity`, `y`, `scale` only).
 */
export function createApplePillVariants(): Variants {
  return {
    hidden: {
      opacity: 0,
      y: 18,
      scale: 0.45,
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 260,
        damping: 22,
        mass: 0.95,
      },
    },
    exit: {
      opacity: 0,
      y: 10,
      scale: 0.82,
      transition: {
        duration: 0.24,
        ease: PORTAL_EASE,
      },
    },
  };
}

/**
 * Apple-inspired Stage-2 label slide-in inside the expanding hover capsule (`opacity`, `x` only).
 */
export function createApplePillLabelVariants(): Variants {
  return {
    hidden: {
      opacity: 0,
      x: 12,
    },
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        duration: 0.42,
        delay: 0.08,
        ease: PORTAL_EASE,
      },
    },
    exit: {
      opacity: 0,
      x: 6,
      transition: {
        duration: 0.2,
        ease: PORTAL_EASE,
      },
    },
  };
}

/**
 * Blurred lightbox backdrop fade (`opacity` only).
 */
export function createAppleLightboxBackdropVariants(): Variants {
  return {
    hidden: {
      opacity: 0,
    },
    visible: {
      opacity: 1,
      transition: {
        duration: 0.24,
        ease: PORTAL_EASE,
      },
    },
    exit: {
      opacity: 0,
      transition: {
        duration: 0.2,
        ease: PORTAL_EASE,
      },
    },
  };
}

/**
 * Apple-inspired lightbox card zoom/rise (`opacity`, `y`, `scale` only).
 */
export function createAppleLightboxModalVariants(): Variants {
  return {
    hidden: {
      opacity: 0,
      y: 24,
      scale: 0.92,
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 320,
        damping: 28,
        mass: 0.9,
      },
    },
    exit: {
      opacity: 0,
      y: 16,
      scale: 0.94,
      transition: {
        duration: 0.2,
        ease: PORTAL_EASE,
      },
    },
  };
}

/**
 * Signature Apple bottom-center circular `X` close button elastic pop-up (`opacity`, `y`, `scale` only).
 */
export function createAppleCloseButtonVariants(): Variants {
  return {
    hidden: {
      opacity: 0,
      y: 28,
      scale: 0.35,
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 340,
        damping: 20,
        mass: 0.85,
        delay: 0.18,
      },
    },
    exit: {
      opacity: 0,
      y: 18,
      scale: 0.5,
      transition: {
        duration: 0.2,
        ease: PORTAL_EASE,
      },
    },
  };
}
