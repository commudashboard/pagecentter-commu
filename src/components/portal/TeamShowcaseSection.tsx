"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Images, Plus } from "lucide-react";
import {
  APPLE_PILL_EXPAND_DELAY_MS,
  createApplePillLabelVariants,
  createApplePillVariants,
  createSlideVariants,
  getShowcaseSlideDirection,
  getShowcaseTextDirection,
  PORTAL_VIEWPORT,
} from "@/lib/motion";
import type { PortalShowcaseItem } from "@/lib/portal-data";
import { safeUrlSchema } from "@/lib/security/validation";
import { ScrollReveal } from "./ScrollReveal";
import {
  ShowcaseLightbox,
  type ShowcaseLightboxItem,
} from "./ShowcaseLightbox";

export const SHOWCASE_HOVER_PILL_LABEL = "คลิกเพื่อดูรูปภาพ";

/**
 * Returns true only when keyboard focus should reveal the hover pill
 * (suppresses one restored focus event right after dismissing the Lightbox).
 */
export function shouldActivatePillOnFocus(state: {
  isFocusVisible: boolean;
  suppressNextFocus: boolean;
}): boolean {
  return state.isFocusVisible && !state.suppressNextFocus;
}

interface TeamShowcaseSectionProps {
  title: string;
  subtitle: string;
  items: PortalShowcaseItem[];
}

const pillContainerVariants = createApplePillVariants();
const pillLabelVariants = createApplePillLabelVariants();

function resolveSafeImageSrc(rawUrl: string): string {
  const parsed = safeUrlSchema.safeParse(rawUrl);
  if (!parsed.success || parsed.data.startsWith("#")) {
    return "/placeholders/showcase-1.svg";
  }
  return parsed.data;
}

interface ShowcaseMediaCardProps {
  item: PortalShowcaseItem;
  index: number;
  safeImageSrc: string;
  imageFirstOnDesktop: boolean;
  imageDirection: "left" | "right";
  prefersReducedMotion: boolean;
  isLightboxOpen: boolean;
  onOpen: () => void;
}

function ShowcaseMediaCard({
  item,
  index,
  safeImageSrc,
  imageFirstOnDesktop,
  imageDirection,
  prefersReducedMotion,
  isLightboxOpen,
  onOpen,
}: ShowcaseMediaCardProps) {
  const [isPillVisible, setIsPillVisible] = useState(false);
  const [isPillExpanded, setIsPillExpanded] = useState(false);
  const expandTimerRef = useRef<number | null>(null);
  const suppressNextFocusPillRef = useRef(false);

  const clearExpandTimer = useCallback(() => {
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearExpandTimer();
    };
  }, [clearExpandTimer]);

  useEffect(() => {
    if (isLightboxOpen) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      suppressNextFocusPillRef.current = false;
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isLightboxOpen]);

  const activatePill = useCallback(() => {
    clearExpandTimer();
    setIsPillVisible(true);

    if (prefersReducedMotion) {
      setIsPillExpanded(true);
      return;
    }

    setIsPillExpanded(false);
    expandTimerRef.current = window.setTimeout(() => {
      setIsPillExpanded(true);
      expandTimerRef.current = null;
    }, APPLE_PILL_EXPAND_DELAY_MS);
  }, [clearExpandTimer, prefersReducedMotion]);

  const deactivatePill = useCallback(() => {
    clearExpandTimer();
    setIsPillExpanded(false);
    setIsPillVisible(false);
  }, [clearExpandTimer]);

  return (
    <motion.div
      variants={createSlideVariants(imageDirection, {
        distance: 60,
        duration: 0.65,
      })}
      initial="hidden"
      whileInView="visible"
      viewport={PORTAL_VIEWPORT}
      className={`group lg:col-span-6 ${
        imageFirstOnDesktop ? "lg:order-1" : "lg:order-2"
      }`}
    >
      <div className="relative overflow-hidden rounded-[24px] border border-[#2A222B]/12 bg-white p-2 shadow-[0_24px_50px_-28px_rgba(42,34,43,0.22)]">
        <button
          type="button"
          onClick={() => {
            suppressNextFocusPillRef.current = true;
            deactivatePill();
            onOpen();
          }}
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") {
              suppressNextFocusPillRef.current = false;
              activatePill();
            }
          }}
          onPointerLeave={(event) => {
            if (event.pointerType !== "touch") {
              deactivatePill();
            }
          }}
          onFocus={(event) => {
            const suppressed = suppressNextFocusPillRef.current;
            suppressNextFocusPillRef.current = false;

            let isFocusVisible = true;
            try {
              isFocusVisible = event.currentTarget.matches(":focus-visible");
            } catch {
              isFocusVisible = true;
            }

            if (
              shouldActivatePillOnFocus({
                isFocusVisible,
                suppressNextFocus: suppressed,
              })
            ) {
              activatePill();
            }
          }}
          onBlur={() => {
            suppressNextFocusPillRef.current = false;
            deactivatePill();
          }}
          aria-label={`${SHOWCASE_HOVER_PILL_LABEL}: ${item.title}`}
          className="relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#2A222B] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
        >
          {/* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs cleanly */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeImageSrc}
            alt={item.title}
            loading={index === 0 ? "eager" : "lazy"}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none"
          />

          {/* Subtle bottom scrim on hover to keep floating Apple pill legible on bright photos */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#1A151B]/55 via-[#1A151B]/18 to-transparent transition-opacity duration-300 ${
              isPillVisible ? "opacity-100" : "opacity-0"
            }`}
          />

          <span className="font-display absolute top-3 left-3 rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-[#2A222B] shadow-sm backdrop-blur-sm tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>

          {/* Mobile / touch subtle affordance badge */}
          <span
            aria-hidden="true"
            className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/22 bg-[#2A222B]/80 text-white shadow-md backdrop-blur-md md:hidden"
          >
            <Plus className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
          </span>

          {/* Apple-style two-stage hover/focus expanding frosted pill */}
          <span className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-3">
            <AnimatePresence>
              {isPillVisible && (
                <motion.span
                  key={`pill-${item.id}`}
                  variants={pillContainerVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="inline-flex items-center rounded-full border border-white/18 bg-[#2A222B]/84 p-1.5 text-white shadow-[0_14px_34px_-10px_rgba(20,16,22,0.72)] backdrop-blur-md"
                >
                  <span
                    className={`inline-grid overflow-hidden transition-[grid-template-columns,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isPillExpanded
                        ? "grid-cols-[1fr] pr-2.5 pl-3.5"
                        : "grid-cols-[0fr] px-0"
                    }`}
                  >
                    <motion.span
                      variants={pillLabelVariants}
                      initial="hidden"
                      animate={isPillExpanded ? "visible" : "hidden"}
                      exit="exit"
                      className="overflow-hidden whitespace-nowrap text-xs font-medium leading-[1.6] text-white sm:text-sm"
                    >
                      {SHOWCASE_HOVER_PILL_LABEL}
                    </motion.span>
                  </span>

                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8A45A3] text-white shadow-xs transition-transform duration-300 ease-out motion-reduce:transition-none ${
                      isPillExpanded ? "rotate-90" : "rotate-0"
                    }`}
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  </span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </button>
      </div>
    </motion.div>
  );
}

export function TeamShowcaseSection({
  title,
  subtitle,
  items,
}: TeamShowcaseSectionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(mq.matches);
    syncPreference();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", syncPreference);
      return () => mq.removeEventListener("change", syncPreference);
    }
    return undefined;
  }, []);

  const activeLightboxItem: ShowcaseLightboxItem | null =
    activeIndex !== null && items[activeIndex]
      ? {
          ...items[activeIndex],
          resolvedImageSrc: resolveSafeImageSrc(items[activeIndex].imageUrl),
          displayIndex: activeIndex,
          totalCount: items.length,
        }
      : null;

  return (
    <section
      id="showcase"
      className="relative scroll-mt-24 overflow-x-clip bg-[#FAF9FB] px-4 py-16 sm:px-6 sm:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-[1200px]">
        <ScrollReveal className="mb-14 text-center sm:mb-20">
          <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
            TEAM SHOWCASE
          </p>
          <h2 className="font-serif text-3xl font-normal leading-[1.32] text-[#2A222B] sm:text-4xl lg:text-[2.75rem]">
            {title}
          </h2>
          {subtitle.trim().length > 0 && (
            <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-[1.65] text-[#5E5560] sm:text-base">
              {subtitle}
            </p>
          )}
        </ScrollReveal>

        {items.length === 0 ? (
          <ScrollReveal delay={0.08}>
            <div className="mx-auto max-w-2xl rounded-[28px] border border-dashed border-[#D5CED7] bg-white p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3]">
                <Images className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#2A222B]">
                ยังไม่มีภาพผลงานทีมที่เผยแพร่ในขณะนี้
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5E5560]">
                ผู้ดูแลระบบสามารถอัปโหลดและจัดลำดับภาพผลงานของทีมได้จากหน้า Admin
              </p>
              <Link
                href="/admin"
                className="tf-btn-primary mt-6 inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
              >
                <span>อัปโหลดภาพผลงานใน Admin</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        ) : (
          <div className="space-y-16 sm:space-y-24">
            {items.map((item, index) => {
              const imageDirection = getShowcaseSlideDirection(index);
              const textDirection = getShowcaseTextDirection(index);
              const imageFirstOnDesktop = imageDirection === "left";
              const safeImageSrc = resolveSafeImageSrc(item.imageUrl);

              return (
                <article
                  key={item.id}
                  className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-16"
                >
                  {/* Typeform 50/50 Framed Media Column with Apple Hover Pill */}
                  <ShowcaseMediaCard
                    item={item}
                    index={index}
                    safeImageSrc={safeImageSrc}
                    imageFirstOnDesktop={imageFirstOnDesktop}
                    imageDirection={imageDirection}
                    prefersReducedMotion={prefersReducedMotion}
                    isLightboxOpen={activeIndex !== null}
                    onOpen={() => setActiveIndex(index)}
                  />

                  {/* Typeform 50/50 Editorial Copy Column */}
                  <motion.div
                    variants={createSlideVariants(textDirection, {
                      distance: 24,
                      delay: 0.1,
                      duration: 0.55,
                    })}
                    initial="hidden"
                    whileInView="visible"
                    viewport={PORTAL_VIEWPORT}
                    className={`space-y-4 lg:col-span-6 ${
                      imageFirstOnDesktop ? "lg:order-2" : "lg:order-1"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                        {item.category}
                      </span>
                      <span aria-hidden="true" className="text-[#D5CED7]">
                        ·
                      </span>
                      <span className="text-xs font-medium text-[#756A78] tabular-nums">
                        ลำดับที่ {index + 1}
                      </span>
                    </div>

                    <h3 className="text-2xl font-medium leading-[1.35] text-[#2A222B] sm:text-3xl lg:text-[2rem]">
                      {item.title}
                    </h3>

                    {item.caption.trim().length > 0 && (
                      <p className="text-base leading-[1.7] text-[#5E5560]">
                        {item.caption}
                      </p>
                    )}

                    <div className="pt-2">
                      <div className="h-[2px] w-14 rounded-full bg-[#E5D4EC]" />
                    </div>
                  </motion.div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ShowcaseLightbox
        item={activeLightboxItem}
        onClose={() => setActiveIndex(null)}
      />
    </section>
  );
}
