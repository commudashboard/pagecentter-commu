"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Megaphone, Save, X } from "lucide-react";
import { extractApiError, type SiteSettingDto } from "./helpers";

export interface AnnouncementQuickModalProps {
  open: boolean;
  initialText: string;
  initialVisible: boolean;
  onClose: () => void;
  onSaved: (settings: SiteSettingDto) => void;
  onNotify: (tone: "success" | "error", message: string) => void;
  onUnauthorized: () => void;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const MAX_ANNOUNCEMENT_LENGTH = 300;

export function AnnouncementQuickModal({
  open,
  initialText,
  initialVisible,
  onClose,
  onSaved,
  onNotify,
  onUnauthorized,
}: AnnouncementQuickModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [text, setText] = useState(initialText);
  const [visible, setVisible] = useState(initialVisible);
  const [saving, setSaving] = useState(false);

  // Sync draft state whenever modal opens
  useEffect(() => {
    if (open) {
      setText(initialText);
      setVisible(initialVisible);
    }
  }, [open, initialText, initialVisible]);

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

    if (textareaRef.current && !textareaRef.current.disabled) {
      textareaRef.current.focus();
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
      if (event.key === "Escape" && !saving) {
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
  }, [open, saving, onClose]);

  if (!open) {
    return null;
  }

  const trimmedText = text.trim();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          announcementVisible: visible,
          announcementText: trimmedText,
        }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถบันทึกแถบประกาศแจ้งเตือนได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "settings" in payload
      ) {
        onSaved((payload as { settings: SiteSettingDto }).settings);
      }

      onClose();
      onNotify("success", "อัปเดตแถบประกาศแจ้งเตือนหน้าเว็บเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกประกาศได้");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2A222B]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-announcement-title"
      aria-describedby="quick-announcement-desc"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-[28px] border border-[#E5E1E5] bg-white shadow-[0_32px_80px_-20px_rgba(42,34,43,0.36)] focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFEBF0] bg-[#FAF9FB] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3E6F8] text-[#8A45A3]">
              <Megaphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="quick-announcement-title"
                className="font-display text-xl font-semibold leading-[1.3] text-[#2A222B]"
              >
                จัดการแถบประกาศแจ้งเตือนหน้าเว็บ
              </h2>
              <p
                id="quick-announcement-desc"
                className="mt-0.5 text-xs text-[#5E5560]"
              >
                เปิด-ปิดหรืออัปเดตข้อความประกาศบนส่วนหัวพอร์ทัลได้ทันทีโดยไม่ต้องเปลี่ยนแท็บ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="ปิดหน้าต่างจัดการประกาศ"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6" noValidate>
          {/* Live Portal Hero Preview */}
          <div className="rounded-2xl border border-[#E5E1E5] bg-[#F7EDFC] p-4">
            <p className="mb-2.5 font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
              LIVE PORTAL PREVIEW
            </p>
            {visible ? (
              trimmedText.length > 0 ? (
                <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#E5E1E5] bg-white/95 px-4 py-2 text-xs text-[#2A222B] shadow-[0_2px_10px_rgba(42,34,43,0.04)] sm:text-sm">
                  <Megaphone
                    className="h-3.5 w-3.5 shrink-0 text-[#8A45A3]"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{trimmedText}</span>
                </div>
              ) : (
                <p className="rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2 text-xs font-medium text-[#78350F]">
                  เปิดใช้งานอยู่ แต่ยังไม่ได้กรอกข้อความ —
                  หน้าแรกจะยังไม่แสดงแถบประกาศจนกว่าจะมีข้อความ
                </p>
              )
            ) : (
              <p className="inline-flex items-center gap-2 rounded-full border border-[#D5CED7] bg-white/80 px-3.5 py-1.5 text-xs font-medium text-[#5E5560]">
                <span className="h-2 w-2 rounded-full bg-[#9CA3AF]" />
                แถบประกาศถูกซ่อนบนหน้าแรก
              </p>
            )}
          </div>

          {/* Toggle Switch */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E5E1E5] bg-[#FAF9FB] px-4 py-3">
            <div>
              <span className="block text-sm font-semibold text-[#2A222B]">
                เปิดแสดงแถบประกาศบนหน้าแรก
              </span>
              <span className="block text-xs text-[#5E5560]">
                {visible
                  ? "กำลังเปิดแสดงผลบน Hero หน้าพอร์ทัล"
                  : "ปิดการแสดงผลชั่วคราว (เก็บข้อความเดิมไว้)"}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={visible}
              aria-label="เปิดแสดงแถบประกาศบนหน้าแรก"
              onClick={() => setVisible((prev) => !prev)}
              disabled={saving}
              className={`relative inline-flex min-h-[44px] min-w-[60px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:opacity-50 ${
                visible ? "bg-[#8A45A3]" : "bg-[#D5CED7]"
              }`}
            >
              <span
                className={`block h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  visible ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Textarea + Counter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quick-announcement-text"
                className="block text-sm font-medium text-[#2A222B]"
              >
                ข้อความประกาศแจ้งเตือน
              </label>
              <span className="text-xs font-medium text-[#5E5560] tabular-nums">
                {text.length} / {MAX_ANNOUNCEMENT_LENGTH}
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="quick-announcement-text"
              rows={3}
              maxLength={MAX_ANNOUNCEMENT_LENGTH}
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={saving}
              placeholder="พิมพ์ข่าวสาร แจ้งเตือนระบบ หรือประกาศด่วนสำหรับทีม..."
              className="w-full rounded-xl border border-[#D5CED7] bg-white px-4 py-3 text-sm leading-[1.6] text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20 disabled:bg-[#F5F3F6]"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EFEBF0] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="tf-btn-secondary inline-flex min-h-[44px] cursor-pointer items-center justify-center px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="tf-btn-primary inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 px-5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>บันทึกประกาศทันที</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
