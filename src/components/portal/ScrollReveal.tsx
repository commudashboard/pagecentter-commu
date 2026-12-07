"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { MotionConfig, motion, useAnimationControls } from "framer-motion";
import {
  createPopUpVariants,
  isReducedMotionPreferred,
  PORTAL_VIEWPORT,
  portalHeadingEntry,
} from "@/lib/motion";

export function PortalMotionConfig({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}

export function ScrollReveal({
  children,
  className,
  delay = 0,
  yOffset = 24,
}: ScrollRevealProps) {
  return (
    <motion.div
      variants={createPopUpVariants({ delay, yOffset })}
      initial="hidden"
      whileInView="visible"
      viewport={PORTAL_VIEWPORT}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface PortalHeadingRevealProps {
  children: ReactNode;
  className?: string;
}

/**
 * [UI-001] Section heading entry: keeps full opacity (1) from first paint and
 * gently rises once on 20% viewport entry without replaying when scrolling back.
 */
export function PortalHeadingReveal({
  children,
  className,
}: PortalHeadingRevealProps) {
  const controls = useAnimationControls();
  const hasEnteredRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => {
      if (mq.matches) {
        controls.set({ y: 0 });
      }
    };

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", handleChange);
      return () => mq.removeEventListener("change", handleChange);
    }

    return undefined;
  }, [controls]);

  return (
    <motion.div
      data-portal-entry="heading"
      initial={false}
      animate={controls}
      variants={portalHeadingEntry}
      viewport={PORTAL_VIEWPORT}
      onViewportEnter={() => {
        if (hasEnteredRef.current) {
          return;
        }
        hasEnteredRef.current = true;
        if (!isReducedMotionPreferred()) {
          void controls.start("enter");
        }
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
