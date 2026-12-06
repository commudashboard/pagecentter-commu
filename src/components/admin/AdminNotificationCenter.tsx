"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import {
  createAppleLightboxBackdropVariants,
  createAppleLightboxModalVariants,
} from "@/lib/motion";
import {
  ADMIN_TOAST_ERROR_MS,
  ADMIN_TOAST_SUCCESS_MS,
  type AdminToast,
} from "./helpers";

interface AdminNotificationCenterProps {
  toast: AdminToast | null;
  onDismiss: () => void;
}

const backdropVariants = createAppleLightboxBackdropVariants();
const cardVariants = createAppleLightboxModalVariants();

/**
 * Pure helper combining independent pointer hover and keyboard focus-within states
 * so leaving one never unpauses while the other is still active.
 */
export function shouldPauseNotification(
  hovered: boolean,
  focusedWithin: boolean,
): boolean {
  return hovered || focusedWithin;
}

/**
 * Pure helper determining whether an `onBlur` event actually leaves the
 * notification card (returns `false` when moving focus between buttons inside it).
 */
export function isFocusLeavingContainer(
  container: { contains: (node: Node | null) => boolean } | null,
  relatedTarget: EventTarget | null,
): boolean {
  if (!container || !relatedTarget) {
    return true;
  }
  return !container.contains(relatedTarget as Node);
}

interface SpotlightCardProps {
  toast: AdminToast;
  onDismiss: () => void;
}

function SpotlightCard({ toast, onDismiss }: SpotlightCardProps) {
  const isError = toast.tone === "error";
  const durationMs = isError ? ADMIN_TOAST_ERROR_MS : ADMIN_TOAST_SUCCESS_MS;

  const [hovered, setHovered] = useState(false);
  const [focusedWithin, setFocusedWithin] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const ackButtonRef = useRef<HTMLButtonElement | null>(null);

  const timerRef = useRef<number | null>(null);
  const remainingMsRef = useRef<number>(durationMs);
  const startedAtRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  const paused = shouldPauseNotification(hovered, focusedWithin);

  // Sync remaining time on pause/resume transitions and drive auto-dismiss timer.
  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (paused) {
      if (!pausedRef.current && startedAtRef.current > 0) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingMsRef.current = Math.max(300, remainingMsRef.current - elapsed);
      }
      pausedRef.current = true;
      return;
    }

    pausedRef.current = false;
    startedAtRef.current = Date.now();
    const waitMs = Math.max(300, remainingMsRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onDismissRef.current();
    }, waitMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [paused]);

  // If an underlying modal (`aria-modal="true"`) is open behind the z-[60] scrim,
  // move focus onto the notification's primary button so keyboard users can dismiss
  // immediately without accidentally re-submitting the obscured modal, and restore
  // focus to the underlying modal control on dismiss.
  useEffect(() => {
    const underlyingModal = document.querySelector('[aria-modal="true"]');
    if (!underlyingModal) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    ackButtonRef.current?.focus();

    return () => {
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  // Capture-phase keyboard handler:
  // - Escape closes ONLY the notification without closing any underlying modal.
  // - Tab / Shift+Tab routes focus smoothly between the notification's buttons
  //   instead of cycling behind a dimmed modal scrim.
  // - Enter / Space when focus is still inside an occluded [aria-modal="true"]
  //   dismisses the notification rather than re-submitting the occluded modal.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onDismissRef.current();
        return;
      }

      if (event.key === "Tab") {
        const buttons = [closeButtonRef.current, ackButtonRef.current].filter(
          (el): el is HTMLButtonElement => el !== null && !el.disabled,
        );
        if (buttons.length === 0) {
          return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        const active = document.activeElement;
        const currentIdx = buttons.findIndex((btn) => btn === active);
        if (currentIdx === -1) {
          (event.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus();
        } else {
          const nextIdx = event.shiftKey
            ? (currentIdx - 1 + buttons.length) % buttons.length
            : (currentIdx + 1) % buttons.length;
          buttons[nextIdx].focus();
        }
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        const active = document.activeElement;
        const insideCard =
          active instanceof Node && cardRef.current?.contains(active);
        const insideOccludedModal =
          active instanceof Element &&
          active.closest('[aria-modal="true"]') !== null;
        if (!insideCard && insideOccludedModal) {
          event.preventDefault();
          event.stopImmediatePropagation();
          onDismissRef.current();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  return (
    <motion.div
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onDismiss();
        }
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#2A222B]/25 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        ref={cardRef}
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        role={isError ? "alert" : "status"}
        aria-live={isError ? "assertive" : "polite"}
        aria-atomic="true"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocusedWithin(true)}
        onBlur={(event) => {
          if (isFocusLeavingContainer(event.currentTarget, event.relatedTarget)) {
            setFocusedWithin(false);
          }
        }}
        className={`relative w-full max-w-md overflow-hidden rounded-[28px] border-2 bg-white shadow-[0_32px_80px_-18px_rgba(42,34,43,0.38)] ${
          isError ? "border-[#FDA4AF]" : "border-[#86EFAC]"
        }`}
      >
        {/* Top semantic status ribbon */}
        <div
          className={`h-1.5 w-full ${
            isError ? "bg-[#BE123C]" : "bg-[#16A34A]"
          }`}
          aria-hidden="true"
        />

        {/* Top-right accessible close button */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onDismiss}
          aria-label="ปิดการแจ้งเตือน"
          className="absolute top-4 right-4 flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center px-6 pt-8 pb-7 text-center sm:px-8">
          {/* Glowing semantic status icon halo */}
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-full ring-8 ${
              isError
                ? "bg-[#FFF1F2] text-[#BE123C] ring-[#FFF1F2]/80"
                : "bg-[#DCFCE7] text-[#15803D] ring-[#DCFCE7]/80"
            }`}
          >
            {isError ? (
              <AlertCircle className="h-8 w-8" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            )}
          </div>

          <p
            className={`mt-5 font-display text-xs font-semibold tracking-[0.06em] uppercase ${
              isError ? "text-[#BE123C]" : "text-[#15803D]"
            }`}
          >
            {isError ? "ไม่สามารถดำเนินการได้" : "ดำเนินการสำเร็จ"}
          </p>

          <p className="mt-2 text-base font-semibold leading-[1.6] text-[#2A222B] sm:text-lg">
            {toast.message}
          </p>

          <div className="mt-6 flex w-full justify-center">
            <button
              ref={ackButtonRef}
              type="button"
              onClick={onDismiss}
              className={
                isError
                  ? "inline-flex min-h-[44px] min-w-[160px] cursor-pointer items-center justify-center rounded-xl bg-[#BE123C] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#9F1239] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] active:scale-[0.98]"
                  : "tf-btn-primary inline-flex min-h-[44px] min-w-[160px] cursor-pointer items-center justify-center px-6 py-2.5 text-sm font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
              }
            >
              {isError ? "รับทราบ / ปิด" : "รับทราบ"}
            </button>
          </div>
        </div>

        {/* Auto-dismiss countdown progress bar (pauses cleanly on hover or focus-within) */}
        <div className="h-1.5 w-full bg-[#EFEBF0]" aria-hidden="true">
          <div
            style={{
              animationDuration: `${durationMs}ms`,
              animationPlayState: paused ? "paused" : "running",
            }}
            className={`admin-toast-progress h-full w-full ${
              isError ? "bg-[#BE123C]" : "bg-[#16A34A]"
            }`}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

export function AdminNotificationCenter({
  toast,
  onDismiss,
}: AdminNotificationCenterProps) {
  return (
    <AnimatePresence>
      {toast && (
        <SpotlightCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      )}
    </AnimatePresence>
  );
}
