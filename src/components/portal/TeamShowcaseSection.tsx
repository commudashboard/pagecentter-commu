"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { ArrowRight, Images, Plus } from "lucide-react";
import {
  APPLE_PILL_EXPAND_DELAY_MS,
  createApplePillLabelVariants,
  createApplePillVariants,
  gallerySlide,
  getShowcaseSlideDirection,
  isReducedMotionPreferred,
  PORTAL_VIEWPORT,
} from "@/lib/motion";
import type { PortalShowcaseItem } from "@/lib/portal-data";
import { safeUrlSchema } from "@/lib/security/validation";
import { PortalHeadingReveal } from "./ScrollReveal";
import {
  computeLightboxOpenOrigin,
  ShowcaseLightbox,
  type ShowcaseLightboxItem,
} from "./ShowcaseLightbox";
import { ThailandZoomScene } from "./ThailandZoomScene";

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
  visibleIndex: number;
  slotInRow: number;
  safeImageSrc: string;
  imageFirstOnDesktop: boolean;
  prefersReducedMotion: boolean;
  isLightboxOpen: boolean;
  onOpen: (meta: { origin: string; photoReady: boolean }) => void;
}

function ShowcaseMediaCard({
  item,
  visibleIndex,
  slotInRow,
  safeImageSrc,
  imageFirstOnDesktop,
  prefersReducedMotion,
  isLightboxOpen,
  onOpen,
}: ShowcaseMediaCardProps) {
  const [isPillVisible, setIsPillVisible] = useState(false);
  const [isPillExpanded, setIsPillExpanded] = useState(false);
  const expandTimerRef = useRef<number | null>(null);
  const suppressNextFocusPillRef = useRef(false);
  const frameRef = useRef<HTMLSpanElement | null>(null);
  const hasEnteredRef = useRef(false);
  const controls = useAnimationControls();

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
    if (prefersReducedMotion) {
      controls.set({ x: 0, opacity: 1 });
    }
  }, [prefersReducedMotion, controls]);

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

  const handleFrameViewportEnter = useCallback(() => {
    if (hasEnteredRef.current) {
      return;
    }
    hasEnteredRef.current = true;

    if (prefersReducedMotion || isReducedMotionPreferred()) {
      return;
    }

    const img = frameRef.current?.querySelector("img");
    if (img?.complete && img.naturalWidth > 0) {
      void controls.start("enter");
    }
  }, [controls, prefersReducedMotion]);

  return (
    <div
      className={`group lg:col-span-6 ${
        imageFirstOnDesktop ? "lg:order-1" : "lg:order-2"
      }`}
    >
      <div className="relative rounded-[24px] border border-[#2A222B]/12 bg-white p-2 shadow-[0_24px_50px_-28px_rgba(42,34,43,0.22)]">
        <button
          type="button"
          onClick={(event) => {
            const origin = computeLightboxOpenOrigin(
              event.currentTarget.getBoundingClientRect(),
              { width: window.innerWidth, height: window.innerHeight },
            );
            const triggerImg = event.currentTarget.querySelector("img");
            const photoReady = Boolean(
              triggerImg && triggerImg.complete && triggerImg.naturalWidth > 0,
            );
            suppressNextFocusPillRef.current = true;
            deactivatePill();
            onOpen({ origin, photoReady });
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
          onBlur={deactivatePill}
          aria-label={`${SHOWCASE_HOVER_PILL_LABEL}: ${item.title}`}
          className="relative block aspect-[16/10] w-full cursor-pointer rounded-[18px] bg-[#2A222B] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
        >
          {/* Stationary clipping frame inside trigger button; only the image layer slides */}
          <motion.span
            ref={frameRef}
            viewport={PORTAL_VIEWPORT}
            onViewportEnter={handleFrameViewportEnter}
            className="block h-full w-full overflow-hidden rounded-[18px]"
          >
            <motion.span
              data-portal-entry="gallery"
              initial={false}
              animate={controls}
              variants={gallerySlide}
              custom={{ visibleIndex, slotInRow }}
              className="block h-full w-full"
            >
              {/* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs cleanly */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeImageSrc}
                alt={item.title}
                loading={visibleIndex === 0 ? "eager" : "lazy"}
                className="h-full w-full object-cover transition-transform duration-500 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.02] motion-reduce:transition-none"
              />
            </motion.span>
          </motion.span>

          {/* Subtle bottom scrim on hover to keep floating Apple pill legible on bright photos */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 rounded-b-[18px] bg-gradient-to-t from-[#1A151B]/55 via-[#1A151B]/18 to-transparent transition-opacity duration-500 motion-reduce:transition-none ${
              isPillVisible ? "opacity-100" : "opacity-0"
            }`}
          />

          <span className="font-display absolute top-3 left-3 rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-[#2A222B] shadow-sm backdrop-blur-sm tabular-nums">
            {String(visibleIndex + 1).padStart(2, "0")}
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
                    className={`inline-grid overflow-hidden transition-[grid-template-columns,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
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
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8A45A3] text-white shadow-xs transition-transform duration-500 ease-out motion-reduce:transition-none ${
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
    </div>
  );
}

export function TeamShowcaseSection({
  title,
  subtitle,
  items,
}: TeamShowcaseSectionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [openOrigin, setOpenOrigin] = useState<string | null>(null);
  const [photoReadyAtOpen, setPhotoReadyAtOpen] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const visibleItems = items.filter((item) => item.isVisible !== false);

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
    activeIndex !== null && visibleItems[activeIndex]
      ? {
          ...visibleItems[activeIndex],
          resolvedImageSrc: resolveSafeImageSrc(
            visibleItems[activeIndex].imageUrl,
          ),
          displayIndex: activeIndex,
          totalCount: visibleItems.length,
        }
      : null;

  return (
    <section
      id="showcase"
      className="relative scroll-mt-24 overflow-x-clip bg-[#FAF9FB] px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
        {visibleItems.length === 0 ? (
          <>
            <PortalHeadingReveal className="mb-14 text-center sm:mb-20">
              <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                TEAM SHOWCASE
              </p>
              <h2 className="font-display text-3xl font-semibold leading-[1.28] text-[#2A222B] sm:text-4xl lg:text-[2.65rem]">
                {title}
              </h2>
              {subtitle.trim().length > 0 && (
                <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-[1.65] text-[#5E5560] sm:text-base">
                  {subtitle}
                </p>
              )}
            </PortalHeadingReveal>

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
                className="tf-btn-primary group mt-6 inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
              >
                <span>อัปโหลดภาพผลงานใน Admin</span>
                <span data-portal-entry="link-arrow" className="inline-flex">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </>
        ) : (
          <>
            {/* [UI-003] Section heading paired with Globe-to-Thailand 3:2 scroll zoom scene */}
            <div className="mb-4 grid grid-cols-1 items-center gap-5 md:mb-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-8 lg:mb-8 lg:grid-cols-[minmax(0,36%)_minmax(0,1fr)] lg:gap-12">
              <PortalHeadingReveal className="text-left">
                <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                  TEAM SHOWCASE
                </p>
                <h2 className="font-display text-3xl font-semibold leading-[1.28] text-[#2A222B] sm:text-4xl lg:text-[2.65rem]">
                  {title}
                </h2>
                {subtitle.trim().length > 0 && (
                  <p className="mt-3.5 max-w-xl text-sm leading-[1.65] text-[#5E5560] sm:text-base">
                    {subtitle}
                  </p>
                )}
              </PortalHeadingReveal>

              <div className="w-full md:justify-self-end lg:max-w-[570px]">
                <ThailandZoomScene />
              </div>
            </div>

            <div className="space-y-16 sm:space-y-24">
              {visibleItems.map((item, visibleIndex) => {
                const imageDirection = getShowcaseSlideDirection(visibleIndex);
                const imageFirstOnDesktop = imageDirection === "left";
                const safeImageSrc = resolveSafeImageSrc(item.imageUrl);

                return (
                  <article
                    key={item.id}
                    className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-16"
                  >
                    {/* Typeform 50/50 Framed Media Column — only inner image layer slides */}
                    <ShowcaseMediaCard
                      item={item}
                      visibleIndex={visibleIndex}
                      slotInRow={0}
                      safeImageSrc={safeImageSrc}
                      imageFirstOnDesktop={imageFirstOnDesktop}
                      prefersReducedMotion={prefersReducedMotion}
                      isLightboxOpen={activeIndex !== null}
                      onOpen={({ origin, photoReady }) => {
                        setOpenOrigin(origin);
                        setPhotoReadyAtOpen(photoReady);
                        setActiveIndex(visibleIndex);
                      }}
                    />

                    {/* Typeform 50/50 Editorial Copy Column — stationary per [UI-001] */}
                    <div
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
                        <span className="text-xs font-medium text-[#5E5560] tabular-nums">
                          ลำดับที่ {visibleIndex + 1}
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
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>

      <ShowcaseLightbox
        item={activeLightboxItem}
        openOrigin={openOrigin}
        photoReadyAtOpen={photoReadyAtOpen}
        onClose={() => {
          setActiveIndex(null);
          setOpenOrigin(null);
          setPhotoReadyAtOpen(false);
        }}
      />
    </section>
  );
}
