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

export function AdminNotificationCenter({
  toast,
  onDismiss,
}: AdminNotificationCenterProps) {
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);
  const remainingMsRef = useRef<number>(ADMIN_TOAST_SUCCESS_MS);
  const startedAtRef = useRef<number>(0);
  const activeIdRef = useRef<number | null>(null);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  // Reset countdown cleanly whenever a brand-new toast arrives (toast?.id changes)
  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!toast) {
      activeIdRef.current = null;
      return;
    }

    const totalMs =
      toast.tone === "error" ? ADMIN_TOAST_ERROR_MS : ADMIN_TOAST_SUCCESS_MS;

    if (activeIdRef.current !== toast.id) {
      activeIdRef.current = toast.id;
      remainingMsRef.current = totalMs;
      setPaused(false);
    }

    if (paused) {
      return;
    }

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
  }, [toast, toast?.id, toast?.tone, paused]);

  // Capture-phase Escape listener so dismissing a notification layered above an
  // open modal (ConfirmDialog / AnnouncementQuickModal) does not close the modal.
  useEffect(() => {
    if (!toast) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onDismissRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [toast]);

  function handlePause() {
    if (!toast || paused) {
      return;
    }
    const elapsed = Date.now() - startedAtRef.current;
    remainingMsRef.current = Math.max(300, remainingMsRef.current - elapsed);
    setPaused(true);
  }

  function handleResume() {
    if (!toast || !paused) {
      return;
    }
    setPaused(false);
  }

  const isError = toast?.tone === "error";
  const durationMs = isError ? ADMIN_TOAST_ERROR_MS : ADMIN_TOAST_SUCCESS_MS;

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={`spotlight-backdrop-${toast.id}`}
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
            key={`spotlight-card-${toast.id}`}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role={isError ? "alert" : "status"}
            aria-live={isError ? "assertive" : "polite"}
            aria-atomic="true"
            onMouseEnter={handlePause}
            onMouseLeave={handleResume}
            onFocus={handlePause}
            onBlur={handleResume}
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

            {/* Auto-dismiss countdown progress bar (pauses cleanly on hover/focus) */}
            <div className="h-1.5 w-full bg-[#EFEBF0]" aria-hidden="true">
              <div
                key={`progress-${toast.id}`}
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
      )}
    </AnimatePresence>
  );
}
