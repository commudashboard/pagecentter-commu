import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

import { AdminNotificationCenter } from "@/components/admin/AdminNotificationCenter";
import { AnnouncementQuickModal } from "@/components/admin/AnnouncementQuickModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { LoginForm } from "@/components/admin/LoginForm";

describe("Admin & Login Typeform Light redesign", () => {
  test("LoginForm renders full-viewport 50/50 Typeform Light editorial split layout with mobile-first form focus", () => {
    const html = renderToStaticMarkup(createElement(LoginForm));

    expect(html).toContain("admin-theme");
    expect(html).toContain("lg:grid-cols-12");
    expect(html).toContain("#F7EDFC");
    expect(html).toContain("#FAF9FB");
    expect(html).toContain("#2A222B");
    expect(html).toContain("font-serif");
    expect(html).toContain("tf-btn-primary");
    expect(html).toContain("กลับสู่หน้าพอร์ทัลหลัก");
    expect(html).toContain("เซสชันปลอดภัย 12 ชม.");
    expect(html).toContain("Magic Bytes");
    expect(html).toContain('id="admin-username"');
    expect(html).toContain('id="admin-password"');
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("เข้าสู่ระบบผู้ดูแลระบบ");
    // Desktop telemetry card hidden on mobile so form stays above the fold at 375px
    expect(html).toContain("hidden lg:block");
    // No legacy slate/cyan theme remnants
    expect(html).not.toContain("bg-slate-100");
    expect(html).not.toContain("bg-slate-900");
    expect(html).not.toContain("text-cyan-600");
  });

  test("AdminNotificationCenter renders dead-center z-[60] spotlight cards for success and error and intercepts Escape in capture phase", () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(AdminNotificationCenter, {
        toast: null,
        onDismiss: vi.fn(),
      }),
    );
    expect(emptyHtml).toBe("");

    const successHtml = renderToStaticMarkup(
      createElement(AdminNotificationCenter, {
        toast: { id: 1, tone: "success", message: "บันทึกข้อมูลเรียบร้อย" },
        onDismiss: vi.fn(),
      }),
    );
    expect(successHtml).toContain("fixed inset-0 z-[60] flex items-center justify-center");
    expect(successHtml).toContain('role="status"');
    expect(successHtml).toContain('aria-live="polite"');
    expect(successHtml).toContain("ดำเนินการสำเร็จ");
    expect(successHtml).toContain("บันทึกข้อมูลเรียบร้อย");
    expect(successHtml).toContain("admin-toast-progress");
    expect(successHtml).toContain("4500ms");
    expect(successHtml).toContain("รับทราบ");
    expect(successHtml).toContain("min-h-[44px]");

    const errorHtml = renderToStaticMarkup(
      createElement(AdminNotificationCenter, {
        toast: { id: 2, tone: "error", message: "ไม่สามารถบันทึกได้" },
        onDismiss: vi.fn(),
      }),
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('aria-live="assertive"');
    expect(errorHtml).toContain("ไม่สามารถดำเนินการได้");
    expect(errorHtml).toContain("#BE123C");
    expect(errorHtml).toContain("7000ms");
    expect(errorHtml).toContain("รับทราบ / ปิด");

    const source = readFileSync(
      path.join(process.cwd(), "src/components/admin/AdminNotificationCenter.tsx"),
      "utf8",
    );
    // Capture-phase Escape listener stops propagation so underlying modals stay open
    expect(source).toContain('addEventListener("keydown", handleKeyDown, true)');
    expect(source).toContain("stopImmediatePropagation()");
    expect(source).toContain("paused");
    expect(source).toContain("toast?.id");
  });

  test("AnnouncementQuickModal renders accessible quick-edit dialog with live Hero preview, role=switch, and PATCH /api/admin/settings integration", () => {
    const closedHtml = renderToStaticMarkup(
      createElement(AnnouncementQuickModal, {
        open: false,
        initialText: "ประกาศทดสอบ",
        initialVisible: true,
        onClose: vi.fn(),
        onSaved: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );
    expect(closedHtml).toBe("");

    const openHtml = renderToStaticMarkup(
      createElement(AnnouncementQuickModal, {
        open: true,
        initialText: "แจ้งปิดปรับปรุงห้องประชุมเวลา 17:00 น.",
        initialVisible: true,
        onClose: vi.fn(),
        onSaved: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain("z-50");
    expect(openHtml).toContain('role="switch"');
    expect(openHtml).toContain('aria-checked="true"');
    expect(openHtml).toContain("แจ้งปิดปรับปรุงห้องประชุมเวลา 17:00 น.");
    expect(openHtml).toContain("tabular-nums");
    expect(openHtml).toContain("/ 300");
    expect(openHtml).toContain("บันทึกประกาศทันที");

    const hiddenHtml = renderToStaticMarkup(
      createElement(AnnouncementQuickModal, {
        open: true,
        initialText: "ข้อความที่ซ่อนอยู่",
        initialVisible: false,
        onClose: vi.fn(),
        onSaved: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );
    expect(hiddenHtml).toContain('aria-checked="false"');
    expect(hiddenHtml).toContain("แถบประกาศถูกซ่อนบนหน้าแรก");

    const source = readFileSync(
      path.join(process.cwd(), "src/components/admin/AnnouncementQuickModal.tsx"),
      "utf8",
    );
    expect(source).toContain('"/api/admin/settings"');
    expect(source).toContain('method: "PATCH"');
    expect(source).toContain("announcementVisible");
    expect(source).toContain("announcementText");
    expect(source).toContain("previouslyFocused");
  });

  test("ConfirmDialog uses Typeform Light modal styling while keeping dialog accessibility", () => {
    const html = renderToStaticMarkup(
      createElement(ConfirmDialog, {
        open: true,
        title: "ยืนยันการลบรายการ",
        description: "การลบไม่สามารถย้อนกลับได้",
        onConfirm: vi.fn(),
        onCancel: vi.fn(),
      }),
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("rounded-[28px]");
    expect(html).toContain("border-[#E5E1E5]");
    expect(html).toContain("#2A222B");
    expect(html).toContain("#BE123C");
    expect(html).not.toContain("bg-slate-950");
    expect(html).not.toContain("border-slate-200");
  });
});
