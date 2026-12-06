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

import { AdminDashboard } from "@/components/admin/AdminDashboard";
import {
  AdminNotificationCenter,
  isFocusLeavingContainer,
  shouldPauseNotification,
} from "@/components/admin/AdminNotificationCenter";
import { AnnouncementQuickModal } from "@/components/admin/AnnouncementQuickModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DEFAULT_SITE_SETTINGS } from "@/components/admin/helpers";
import { LinksManager } from "@/components/admin/LinksManager";
import { LoginForm } from "@/components/admin/LoginForm";
import { SecurityManager } from "@/components/admin/SecurityManager";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { ShowcaseManager } from "@/components/admin/ShowcaseManager";

describe("Admin & Login Typeform Light redesign", () => {
  test("LoginForm renders full-viewport 50/50 Typeform Light editorial split layout with mobile-first form focus", () => {
    const html = renderToStaticMarkup(createElement(LoginForm));

    expect(html).toContain("admin-theme");
    expect(html).toContain("lg:grid-cols-12");
    expect(html).toContain("#F7EDFC");
    expect(html).toContain("#FAF9FB");
    expect(html).toContain("#2A222B");
    expect(html).toContain("font-display");
    expect(html).toContain("font-semibold");
    expect(html).not.toContain("font-serif");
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
    expect(source).toContain("SpotlightCard");
    expect(source).toContain("key={toast.id}");
    expect(source).toContain("relatedTarget");
    expect(source).toContain('event.key === "Tab"');
    expect(source).toContain('[aria-modal="true"]');

    // Behavioral pause/focus-leaving helper checks (Review Focus #3)
    expect(shouldPauseNotification(false, false)).toBe(false);
    expect(shouldPauseNotification(true, false)).toBe(true);
    expect(shouldPauseNotification(false, true)).toBe(true);
    expect(shouldPauseNotification(true, true)).toBe(true);

    const innerButton = {} as Node;
    const outsideButton = {} as Node;
    const mockContainer = {
      contains: (node: Node | null) => node === innerButton,
    };
    expect(isFocusLeavingContainer(mockContainer, innerButton)).toBe(false);
    expect(isFocusLeavingContainer(mockContainer, outsideButton)).toBe(true);
    expect(isFocusLeavingContainer(mockContainer, null)).toBe(true);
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
    // Mobile viewport scroll safety (Review Fix #5)
    expect(openHtml).toContain("max-h-[calc(100dvh-2rem)]");
    expect(openHtml).toContain("overflow-y-auto");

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

  test("AdminDashboard renders edge-to-edge full-width shell (no max-w-6xl), 264px left sidebar, and prominent centered Announcement button", () => {
    const sampleShowcase = [
      {
        id: "sc-1",
        title: "ศูนย์สื่อสารกลาง",
        caption: "ระบบควบคุมห้องประชุม",
        category: "Operations",
        imageUrl: "/placeholders/showcase-1.svg",
        storageKey: null,
        sortOrder: 0,
        isVisible: true,
        createdAt: "2026-12-06T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
    ];
    const sampleLinks = [
      {
        id: "lk-1",
        title: "ตาราง OT ประจำเดือน",
        description: "ตรวจสอบเวร OT",
        url: "https://internal.example.com/ot",
        iconKey: "CalendarClock",
        badgeText: "หลัก",
        sortOrder: 0,
        isVisible: true,
        openInNewTab: true,
        createdAt: "2026-12-06T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
    ];

    const liveHtml = renderToStaticMarkup(
      createElement(AdminDashboard, {
        admin: { id: "adm-1", username: "admin" },
        initialSettings: {
          ...DEFAULT_SITE_SETTINGS,
          announcementVisible: true,
          announcementText: "แจ้งเปิดใช้งานพอร์ทัลโฉมใหม่",
        },
        initialLinks: sampleLinks,
        initialShowcase: sampleShowcase,
      }),
    );

    expect(liveHtml).toContain("admin-theme");
    expect(liveHtml).toContain("lg:w-[264px]");
    // Single-row 3-column command bar activates at xl (>=1280px) so 1024px-1180px never crowds (Review Fix #3)
    expect(liveHtml).toContain("xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(liveHtml).toContain("xl:hidden");
    expect(liveHtml).toContain('role="tablist"');
    expect(liveHtml).toContain("จัดการรูปผลงานทีม");
    expect(liveHtml).toContain("จัดการลิงก์โปรเจกต์");
    expect(liveHtml).toContain("แก้ไขข้อความหน้าเว็บ");
    expect(liveHtml).toContain("ความปลอดภัยบัญชี");
    expect(liveHtml).toContain('aria-haspopup="dialog"');
    expect(liveHtml).toContain("ประกาศแจ้งเตือน: เปิดแสดง");
    expect(liveHtml).toContain("แจ้งเปิดใช้งานพอร์ทัลโฉมใหม่");
    expect(liveHtml).toContain("แก้ไขด่วน");
    // WCAG AA contrast: WORKSPACE heading must not use sub-AA #8A7F8D (Review Fix #7)
    expect(liveHtml).not.toContain('text-[#8A7F8D] uppercase">WORKSPACE');
    // No narrow max-w-6xl cap and no legacy bottom-right toast container
    expect(liveHtml).not.toContain("max-w-6xl");
    expect(liveHtml).not.toContain("fixed right-4 bottom-4");
    expect(liveHtml).not.toContain("min-h-screen bg-slate-100");

    // Mobile drawer focus trap & body scroll lock contract (Review Fix #4)
    const dashboardSource = readFileSync(
      path.join(process.cwd(), "src/components/admin/AdminDashboard.tsx"),
      "utf8",
    );
    expect(dashboardSource).toContain("mobileDrawerRef");
    expect(dashboardSource).toContain("previouslyFocused");
    expect(dashboardSource).toContain("document.body.style.overflow");

    const offHtml = renderToStaticMarkup(
      createElement(AdminDashboard, {
        admin: { id: "adm-1", username: "admin" },
        initialSettings: {
          ...DEFAULT_SITE_SETTINGS,
          announcementVisible: false,
          announcementText: "",
        },
        initialLinks: sampleLinks,
        initialShowcase: sampleShowcase,
      }),
    );
    expect(offHtml).toContain("ประกาศแจ้งเตือน: ปิดอยู่");
    expect(offHtml).toContain("เปิดใช้งาน");
  });

  test("ShowcaseManager renders full-width xl:grid-cols-12 split workspace with scrollable sticky upload card and Typeform Light styling", () => {
    const html = renderToStaticMarkup(
      createElement(ShowcaseManager, {
        items: [
          {
            id: "s-1",
            title: "งานห้องประชุมใหญ่",
            caption: "ติดตั้งระบบควบคุมภาพเสียง",
            category: "Operations",
            imageUrl: "/placeholders/showcase-1.svg",
            storageKey: null,
            sortOrder: 0,
            isVisible: true,
            createdAt: "2026-12-06T00:00:00.000Z",
            updatedAt: "2026-12-06T00:00:00.000Z",
          },
          {
            id: "s-2",
            title: "ศูนย์ปฏิบัติการสื่อสาร",
            caption: "ดูแลเครือข่ายทีมงาน",
            category: "Infrastructure",
            imageUrl: "/placeholders/showcase-2.svg",
            storageKey: null,
            sortOrder: 1,
            isVisible: true,
            createdAt: "2026-12-06T00:00:00.000Z",
            updatedAt: "2026-12-06T00:00:00.000Z",
          },
        ],
        onItemsChange: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );

    expect(html).toContain("xl:grid-cols-12");
    expect(html).toContain("xl:col-span-5");
    expect(html).toContain("xl:col-span-7");
    expect(html).toContain("xl:max-h-[calc(100vh-116px)]");
    expect(html).toContain("xl:overflow-y-auto");
    expect(html).toContain("ฝั่งซ้าย (คี่)");
    expect(html).toContain("ฝั่งขวา (คู่)");
    expect(html).toContain("tf-btn-primary");
    // Mobile >= 44px touch targets (Review Fix #6)
    expect(html).toContain("min-h-[44px] md:min-h-[40px]");
    expect(html).not.toContain("bg-slate-900");
    expect(html).not.toContain("bg-cyan-50");
    expect(html).not.toContain("border-slate-200");
  });

  test("LinksManager renders full-width xl:grid-cols-12 split workspace with 2xl:grid-cols-2 link grid and Typeform lavender icon badges", () => {
    const html = renderToStaticMarkup(
      createElement(LinksManager, {
        links: [
          {
            id: "l-1",
            title: "ตาราง OT ประจำเดือน",
            description: "ลงเวลาและตรวจสอบตาราง OT",
            url: "https://internal.example.com/ot",
            iconKey: "CalendarClock",
            badgeText: "ระบบหลัก",
            sortOrder: 0,
            isVisible: true,
            openInNewTab: true,
            createdAt: "2026-12-06T00:00:00.000Z",
            updatedAt: "2026-12-06T00:00:00.000Z",
          },
        ],
        onLinksChange: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );

    expect(html).toContain("xl:grid-cols-12");
    expect(html).toContain("xl:col-span-5");
    expect(html).toContain("xl:col-span-7");
    expect(html).toContain("xl:max-h-[calc(100vh-116px)]");
    expect(html).toContain("xl:overflow-y-auto");
    expect(html).toContain("2xl:grid-cols-2");
    expect(html).toContain("bg-[#F7EDFC]");
    expect(html).toContain("text-[#8A45A3]");
    expect(html).toContain("tf-btn-primary");
    // Mobile >= 44px touch targets & WCAG AA index contrast (Review Fix #6 & #7)
    expect(html).toContain("min-h-[44px] md:min-h-[40px]");
    expect(html).not.toContain('text-[#8A7F8D] tabular-nums">#01');
    expect(html).not.toContain("bg-slate-900");
    expect(html).not.toContain("bg-cyan-600");
    expect(html).not.toContain("border-slate-200");
  });

  test("SettingsManager renders full-width xl:grid-cols-12 two-column studio layout and uses mergeExternalSettings for non-destructive sync", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        settings: DEFAULT_SITE_SETTINGS,
        onSettingsChange: vi.fn(),
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
      }),
    );

    expect(html).toContain("xl:grid-cols-12");
    expect(html).toContain("xl:col-span-7");
    expect(html).toContain("xl:col-span-5");
    expect(html).toContain("tf-btn-primary");
    expect(html).toContain("settings-featured-video-url");
    // Mobile >= 44px touch targets (Review Fix #6)
    expect(html).toContain("min-h-[44px] md:min-h-[40px]");
    expect(html).not.toContain("bg-slate-900");
    expect(html).not.toContain("focus:border-cyan-600");
    expect(html).not.toContain("border-slate-200");

    const source = readFileSync(
      path.join(process.cwd(), "src/components/admin/SettingsManager.tsx"),
      "utf8",
    );
    expect(source).toContain("mergeExternalSettings");
  });

  test("SecurityManager renders full-width xl:grid-cols-12 split layout with deep plum active session card and Typeform Light controls", () => {
    const html = renderToStaticMarkup(
      createElement(SecurityManager, {
        admin: { id: "adm-1", username: "admin" },
        onNotify: vi.fn(),
        onUnauthorized: vi.fn(),
        onLogout: vi.fn(),
        loggingOut: false,
      }),
    );

    expect(html).toContain("xl:grid-cols-12");
    expect(html).toContain("xl:col-span-7");
    expect(html).toContain("xl:col-span-5");
    expect(html).toContain("bg-[#2A222B]");
    expect(html).toContain("tf-btn-primary");
    // Mobile >= 44px touch targets on show/hide password toggle (Review Fix #6)
    expect(html).toContain("min-h-[44px] md:min-h-[40px]");
    expect(html).not.toContain("bg-slate-900");
    expect(html).not.toContain("focus:border-cyan-600");
    expect(html).not.toContain("border-slate-200");
  });
});
