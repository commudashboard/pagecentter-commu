"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import {
  createAppleCloseButtonVariants,
  createAppleLightboxBackdropVariants,
  createAppleLightboxModalVariants,
} from "@/lib/motion";
import type { PortalShowcaseItem } from "@/lib/portal-data";

export interface ShowcaseLightboxItem extends PortalShowcaseItem {
  resolvedImageSrc: string;
  displayIndex: number;
  totalCount: number;
}

interface ShowcaseLightboxProps {
  item: ShowcaseLightboxItem | null;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const backdropVariants = createAppleLightboxBackdropVariants();
const modalVariants = createAppleLightboxModalVariants();
const closeButtonVariants = createAppleCloseButtonVariants();

export function ShowcaseLightbox({ item, onClose }: ShowcaseLightboxProps) {
  const dialogContainerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const isOpen = item !== null;

  useEffect(() => {
    if (!isOpen) {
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

  const captionText = item?.caption.trim() ?? "";

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          key="showcase-lightbox-backdrop"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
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
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                onClose();
              }
            }}
            className="my-auto flex w-full max-w-5xl flex-col items-center gap-4 focus:outline-none sm:gap-5"
          >
            {/* Apple-inspired expanded media card */}
            <motion.div
              key={item.id}
              variants={modalVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="flex max-h-[76dvh] w-full flex-col overflow-hidden rounded-[24px] border border-white/14 bg-[#1E1820] text-[#FAF9FB] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.72)] sm:rounded-[32px]"
            >
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#141016] p-3 sm:p-5">
                {/* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.resolvedImageSrc}
                  alt={item.title}
                  className="max-h-[46dvh] w-auto max-w-full rounded-[16px] object-contain"
                />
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
            </motion.div>

            {/* Signature Apple bottom-center bouncing circular X close button with orbiting color ring */}
            <motion.button
              ref={closeButtonRef}
              type="button"
              variants={closeButtonVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={onClose}
              aria-label="ปิดหน้าต่างรูปภาพ"
              title="ปิด (Esc)"
              className="group relative flex h-[52px] w-[52px] min-h-[52px] min-w-[52px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full p-[2.5px] shadow-[0_14px_34px_rgba(0,0,0,0.52),0_0_24px_-4px_rgba(162,95,186,0.5)] transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#DFC4EB]"
            >
              <span
                aria-hidden="true"
                className="apple-close-ring-orbit pointer-events-none absolute -inset-[60%] rounded-full"
              />
              <span className="relative z-10 flex h-full w-full items-center justify-center rounded-full bg-[#2B252E]/95 text-white backdrop-blur-md transition-colors duration-200 group-hover:bg-[#3A323E]">
                <X className="h-5 w-5 stroke-[2.25]" aria-hidden="true" />
              </span>
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
