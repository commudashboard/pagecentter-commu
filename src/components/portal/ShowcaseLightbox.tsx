"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { PortalShowcaseItem } from "@/lib/portal-data";

export interface ShowcaseLightboxItem extends PortalShowcaseItem {
  resolvedImageSrc: string;
  displayIndex: number;
  totalCount: number;
}

interface ShowcaseLightboxProps {
  item: ShowcaseLightboxItem | null;
  openOrigin?: string | null;
  photoReadyAtOpen?: boolean;
  onClose: () => void;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * [UI-002] Computes a clamped viewport-relative transformOrigin ("X% Y%") from
 * the trigger card bounding box so the Lightbox photo expands from the chosen card.
 */
export function computeLightboxOpenOrigin(
  box: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
): string {
  const clampPercent = (center: number, size: number) => {
    const pct = (100 * center) / Math.max(1, size);
    return Math.round(Math.max(15, Math.min(85, pct)) * 100) / 100;
  };
  const x = clampPercent(box.left + box.width / 2, viewport.width);
  const y = clampPercent(box.top + box.height / 2, viewport.height);
  return `${x}% ${y}%`;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function ShowcaseLightbox({
  item,
  openOrigin = null,
  photoReadyAtOpen = false,
  onClose,
}: ShowcaseLightboxProps) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dialogContainerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  const [animatePhotoOpen, setAnimatePhotoOpen] = useState(photoReadyAtOpen);
  const [imageError, setImageError] = useState(false);

  const isOpen = item !== null;
  const activeItemId = item?.id ?? null;

  useIsomorphicLayoutEffect(() => {
    if (!isOpen) {
      setAnimatePhotoOpen(false);
      setImageError(false);
      return;
    }

    if (photoReadyAtOpen) {
      setAnimatePhotoOpen(true);
      return;
    }

    const img = photoImgRef.current;
    setAnimatePhotoOpen(Boolean(img && img.complete && img.naturalWidth > 0));
  }, [isOpen, photoReadyAtOpen]);

  useEffect(() => {
    setImageError(false);
  }, [activeItemId]);

  useEffect(() => {
    if (!isOpen) {
      pointerDownOnBackdropRef.current = false;
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    if (closeButtonRef.current) {
      closeButtonRef.current.focus({ preventScroll: true });
    } else {
      dialogContainerRef.current?.focus({ preventScroll: true });
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const container = dialogContainerRef.current;
      if (!container) {
        return;
      }

      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );

      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (
          active === first ||
          active === container ||
          !(active instanceof Node) ||
          !container.contains(active)
        ) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (
        active === last ||
        !(active instanceof Node) ||
        !container.contains(active)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!item) {
    return null;
  }

  const captionText = item.caption.trim();

  return (
    <div
      ref={backdropRef}
      onPointerDown={(event) => {
        pointerDownOnBackdropRef.current =
          event.target === backdropRef.current ||
          event.target === dialogContainerRef.current;
      }}
      onClick={(event) => {
        const startedOnBackdrop = pointerDownOnBackdropRef.current;
        pointerDownOnBackdropRef.current = false;
        const endedOnBackdrop =
          event.target === backdropRef.current ||
          event.target === dialogContainerRef.current;
        if (startedOnBackdrop && endedOnBackdrop) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="showcase-lightbox-title"
      aria-describedby={
        captionText.length > 0 ? "showcase-lightbox-caption" : undefined
      }
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-[#141016]/82 p-4 backdrop-blur-md sm:p-6"
    >
      <div
        ref={dialogContainerRef}
        tabIndex={-1}
        className="my-auto flex w-full max-w-5xl flex-col items-center gap-4 focus:outline-none sm:gap-5"
      >
        {/* Expanded media panel — stationary at frame 1; only the photo layer scales from trigger origin */}
        <div className="flex max-h-[76dvh] w-full flex-col overflow-hidden rounded-[24px] border border-white/14 bg-[#1E1820] text-[#FAF9FB] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.72)] sm:rounded-[32px]">
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#141016] p-3 sm:p-5">
            <div
              data-lightbox-photo={animatePhotoOpen ? "ready" : "static"}
              style={{ transformOrigin: openOrigin ?? "50% 50%" }}
              className="flex max-h-full max-w-full items-center justify-center"
            >
              {imageError ? (
                <div
                  role="status"
                  className="flex min-h-[180px] flex-col items-center justify-center rounded-[16px] border border-white/12 bg-white/[0.05] px-6 py-8 text-center text-sm leading-[1.6] text-[#EFEBF0]"
                >
                  ไม่สามารถโหลดภาพผลงานได้ในขณะนี้
                </div>
              ) : (
                /* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs */
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  ref={photoImgRef}
                  src={item.resolvedImageSrc}
                  alt={item.title}
                  onError={() => setImageError(true)}
                  className="max-h-[46dvh] w-auto max-w-full rounded-[16px] object-contain"
                />
              )}
            </div>
          </div>

          <div className="max-h-[22dvh] shrink-0 overflow-y-auto border-t border-white/10 bg-[#1E1820] px-5 py-4 sm:max-h-[24dvh] sm:px-7 sm:py-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs font-semibold tracking-[0.08em] text-[#DFC4EB] uppercase">
                {item.category}
              </span>
              <span className="font-display rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-[#EFEBF0] tabular-nums">
                {String(item.displayIndex + 1).padStart(2, "0")} /{" "}
                {String(item.totalCount).padStart(2, "0")}
              </span>
            </div>

            <h3
              id="showcase-lightbox-title"
              className="mt-2 font-display text-lg font-semibold leading-[1.32] text-white sm:text-2xl"
            >
              {item.title}
            </h3>

            {captionText.length > 0 && (
              <p
                id="showcase-lightbox-caption"
                className="mt-1.5 text-sm leading-[1.65] text-[#D5CBD8] sm:text-base"
              >
                {captionText}
              </p>
            )}
          </div>
        </div>

        {/* Stationary circular X close button — only inner [data-press-icon] scales to 94% on active press */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างรูปภาพ"
          title="ปิด (Esc)"
          className="group relative flex h-[52px] w-[52px] min-h-[52px] min-w-[52px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full p-[2.5px] shadow-[0_14px_34px_rgba(0,0,0,0.52),0_0_24px_-4px_rgba(162,95,186,0.5)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#8A45A3]"
        >
          <span
            aria-hidden="true"
            className="apple-close-ring-orbit pointer-events-none absolute -inset-[60%] rounded-full"
          />
          <span className="relative z-10 flex h-full w-full items-center justify-center rounded-full bg-[#2B252E]/95 text-white backdrop-blur-md transition-colors duration-200 group-hover:bg-[#3A323E]">
            <span data-press-icon="" className="inline-flex">
              <X className="h-5 w-5 stroke-[2.25]" aria-hidden="true" />
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
