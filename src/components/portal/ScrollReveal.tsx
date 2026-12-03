"use client";

import type { ReactNode } from "react";
import { MotionConfig, motion } from "framer-motion";
import { createPopUpVariants, PORTAL_VIEWPORT } from "@/lib/motion";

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
