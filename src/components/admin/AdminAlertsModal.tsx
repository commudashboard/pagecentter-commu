"use client";

import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import type { AdminHealthAlert, AdminTabId } from "./helpers";

export interface AdminAlertsModalProps {
  open: boolean;
  alerts: readonly AdminHealthAlert[];
  onClose: () => void;
  onNavigateTab: (tab: AdminTabId) => void;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function AdminAlertsModal({
  open,
  alerts,
  onClose,
  onNavigateTab,
}: AdminAlertsModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  // Body scroll lock + focus management (restore focus to opener on close)
  useEffect(() => {
    if (!open) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    } else {
      dialogRef.current?.focus();
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  // Escape & Tab focus trap
  useEffect(() => {
    if (!open) {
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

      const container = dialogRef.current;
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
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const warnCount = alerts.filter((a) => a.severity === "warn").length;
  const infoCount = alerts.length - warnCount;

  return (
    <div
      onPointerDown={(event) => {
        pointerDownOnBackdropRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (
          pointerDownOnBackdropRef.current &&
          event.target === event.currentTarget
        ) {
          onClose();
        }
        pointerDownOnBackdropRef.current = false;
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2A222B]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-alerts-title"
      aria-describedby="admin-alerts-desc"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-[#E5E1E5] bg-white shadow-[0_32px_80px_-20px_rgba(42,34,43,0.36)] focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFEBF0] bg-[#FAF9FB] px-6 py-5">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                warnCount > 0
                  ? "bg-[#FEF3C7] text-[#B45309]"
                  : alerts.length > 0
                    ? "bg-[#F3E6F8] text-[#8A45A3]"
                    : "bg-[#DCFCE7] text-[#15803D]"
              }`}
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="admin-alerts-title"
                className="font-display text-xl font-semibold leading-[1.3] text-[#2A222B]"
              >
                ศูนย์แจ้งเตือนระบบหลังบ้าน
              </h2>
              <p
                id="admin-alerts-desc"
                className="mt-0.5 text-xs text-[#5E5560]"
              >
                ตรวจสอบความพร้อมของลิงก์ วิดีโอ ประกาศ และผลงานทีมแบบอัตโนมัติ
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="ปิดศูนย์แจ้งเตือนระบบ"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] px-6 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D] ring-8 ring-[#DCFCE7]/70">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="mt-4 font-display text-lg font-semibold text-[#2A222B]">
                ระบบพร้อมใช้งานครบถ้วน
              </p>
              <p className="mt-1 max-w-md text-sm leading-[1.6] text-[#5E5560]">
                ไม่พบลิงก์ค้างตั้งค่า วิดีโอที่ขาดลิงก์ หรือรายการที่ถูกซ่อนไว้
                พอร์ทัลของคุณพร้อมแสดงผลให้ทีมใช้งานเต็มรูปแบบ
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {warnCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#B45309] tabular-nums">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    ควรตรวจสอบ {warnCount} รายการ
                  </span>
                )}
                {infoCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E6F8] px-3 py-1 text-xs font-semibold text-[#7A3B91] tabular-nums">
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                    ข้อแนะนำ {infoCount} รายการ
                  </span>
                )}
              </div>

              <ul className="space-y-3">
                {alerts.map((alert) => {
                  const isWarn = alert.severity === "warn";
                  return (
                    <li
                      key={alert.id}
                      className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                        isWarn
                          ? "border-[#F59E0B]/45 bg-[#FFFBEB]"
                          : "border-[#E5E1E5] bg-[#FAF9FB]"
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isWarn
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : "bg-[#F3E6F8] text-[#8A45A3]"
                          }`}
                        >
                          {isWarn ? (
                            <AlertTriangle
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <Info className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-snug text-[#2A222B]">
                            {alert.title}
                          </p>
                          <p className="mt-1 text-xs leading-[1.6] text-[#5E5560]">
                            {alert.description}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigateTab(alert.targetTab)}
                        className="tf-btn-primary inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:min-h-[38px]"
                      >
                        <span>{alert.actionLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {/* Footer */}
          <div className="flex justify-end border-t border-[#EFEBF0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="tf-btn-secondary inline-flex min-h-[44px] cursor-pointer items-center justify-center px-5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
