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

import { AdminAlertsModal } from "@/components/admin/AdminAlertsModal";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import {
  AdminNotificationCenter,
  isFocusLeavingContainer,
  shouldPauseNotification,
} from "@/components/admin/AdminNotificationCenter";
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

  test("AdminAlertsModal renders system health alerts with jump-to-tab CTAs, healthy empty state, and pointerDown backdrop guard", () => {
    const closedHtml = renderToStaticMarkup(
      createElement(AdminAlertsModal, {
        open: false,
        alerts: [],
        onClose: vi.fn(),
        onNavigateTab: vi.fn(),
      }),
    );
    expect(closedHtml).toBe("");

    const alertsHtml = renderToStaticMarkup(
      createElement(AdminAlertsModal, {
        open: true,
        alerts: [
          {
            id: "placeholder-links",
            severity: "warn",
            title: "มีลิงก์ระบบงาน 1 รายการที่ยังไม่ได้ใส่ URL จริง",
            description: "รายการที่ยังใช้ #: ตาราง OT ประจำเดือน",
            actionLabel: "ไปใส่ลิงก์จริง",
            targetTab: "links",
          },
          {
            id: "hidden-showcase",
            severity: "info",
            title: "มีรูปผลงานทีมที่ซ่อนอยู่ 1 รายการ",
            description: "สามารถเปิดแสดงผลได้ทุกเมื่อจากแท็บจัดการรูปผลงาน",
            actionLabel: "ดูรูปผลงาน",
            targetTab: "showcase",
          },
        ],
        onClose: vi.fn(),
        onNavigateTab: vi.fn(),
      }),
    );
    expect(alertsHtml).toContain('role="dialog"');
    expect(alertsHtml).toContain('aria-modal="true"');
    expect(alertsHtml).toContain("z-50");
    expect(alertsHtml).toContain("ศูนย์แจ้งเตือนระบบหลังบ้าน");
    expect(alertsHtml).toContain("มีลิงก์ระบบงาน 1 รายการที่ยังไม่ได้ใส่ URL จริง");
    expect(alertsHtml).toContain("ไปใส่ลิงก์จริง");
    expect(alertsHtml).toContain("ดูรูปผลงาน");
    expect(alertsHtml).toContain("max-h-[calc(100dvh-2rem)]");
    expect(alertsHtml).toContain("overflow-y-auto");

    const healthyHtml = renderToStaticMarkup(
      createElement(AdminAlertsModal, {
        open: true,
        alerts: [],
        onClose: vi.fn(),
        onNavigateTab: vi.fn(),
      }),
    );
    expect(healthyHtml).toContain("ระบบพร้อมใช้งานครบถ้วน");

    const source = readFileSync(
      path.join(process.cwd(), "src/components/admin/AdminAlertsModal.tsx"),
      "utf8",
    );
    expect(source).toContain("pointerDownOnBackdropRef");
    expect(source).toContain("previouslyFocused");
  });

  test("ConfirmDialog uses Typeform Light modal styling, dialog accessibility, and pointerDown backdrop guard", () => {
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

    const confirmSource = readFileSync(
      path.join(process.cwd(), "src/components/admin/ConfirmDialog.tsx"),
      "utf8",
    );
    expect(confirmSource).toContain("pointerDownOnBackdropRef");
    expect(confirmSource).toContain("document.body.style.overflow");
  });

  test("AdminDashboard renders edge-to-edge full-width shell (no max-w-6xl), 264px left sidebar, and prominent centered System Alerts button", () => {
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
        url: "#ot-schedule",
        iconKey: "CalendarClock",
        badgeText: "หลัก",
        sortOrder: 0,
        isVisible: true,
        openInNewTab: true,
        createdAt: "2026-12-06T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
    ];

    const warnHtml = renderToStaticMarkup(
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

    expect(warnHtml).toContain("admin-theme");
    expect(warnHtml).toContain("lg:w-[264px]");
    // Single-row 3-column command bar activates at xl (>=1280px) so 1024px-1180px never crowds (Review Fix #3)
    expect(warnHtml).toContain("xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(warnHtml).toContain("xl:hidden");
    expect(warnHtml).toContain('role="tablist"');
    expect(warnHtml).toContain("จัดการรูปผลงานทีม");
    expect(warnHtml).toContain("จัดการสมาชิกทีม");
    expect(warnHtml).toContain("จัดการลิงก์โปรเจกต์");
    expect(warnHtml).toContain("แก้ไขข้อความหน้าเว็บ");
    expect(warnHtml).toContain("ความปลอดภัยบัญชี");
    // Ensure "จัดการสมาชิกทีม" sits immediately after "จัดการรูปผลงานทีม" and before "จัดการลิงก์โปรเจกต์"
    expect(warnHtml.indexOf("จัดการรูปผลงานทีม")).toBeLessThan(
      warnHtml.indexOf("จัดการสมาชิกทีม"),
    );
    expect(warnHtml.indexOf("จัดการสมาชิกทีม")).toBeLessThan(
      warnHtml.indexOf("จัดการลิงก์โปรเจกต์"),
    );
    expect(warnHtml).toContain('aria-haspopup="dialog"');
    expect(warnHtml).toContain("แจ้งเตือนระบบ:");
    expect(warnHtml).toContain("ตรวจสอบ");
    // WCAG AA contrast: WORKSPACE heading must not use sub-AA #8A7F8D (Review Fix #7)
    expect(warnHtml).not.toContain('text-[#8A7F8D] uppercase">WORKSPACE');
    // No narrow max-w-6xl cap and no legacy bottom-right toast container
    expect(warnHtml).not.toContain("max-w-6xl");
    expect(warnHtml).not.toContain("fixed right-4 bottom-4");
    expect(warnHtml).not.toContain("min-h-screen bg-slate-100");

    // Mobile drawer focus trap & body scroll lock contract (Review Fix #4)
    const dashboardSource = readFileSync(
      path.join(process.cwd(), "src/components/admin/AdminDashboard.tsx"),
      "utf8",
    );
    expect(dashboardSource).toContain("mobileDrawerRef");
    expect(dashboardSource).toContain("previouslyFocused");
    expect(dashboardSource).toContain("document.body.style.overflow");

    const healthyHtml = renderToStaticMarkup(
      createElement(AdminDashboard, {
        admin: { id: "adm-1", username: "admin" },
        initialSettings: {
          ...DEFAULT_SITE_SETTINGS,
          announcementVisible: true,
          announcementText: "ประกาศปกติ",
          featuredVideoEnabled: false,
        },
        initialLinks: [
          {
            ...sampleLinks[0],
            url: "https://internal.example.com/ot",
          },
        ],
        initialShowcase: [
          {
            ...sampleShowcase[0],
            storageKey: "uploaded.png",
          },
        ],
      }),
    );
    expect(healthyHtml).toContain("ระบบพร้อมใช้งานครบถ้วน");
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
