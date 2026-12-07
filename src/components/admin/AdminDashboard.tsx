"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MotionConfig } from "framer-motion";
import {
  Bell,
  BellRing,
  CheckCircle2,
  ExternalLink,
  FileText,
  Images,
  Link2,
  Loader2,
  LogOut,
  Menu,
  Radio,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { AdminAlertsModal } from "./AdminAlertsModal";
import { AdminNotificationCenter } from "./AdminNotificationCenter";
import {
  buildAdminHealthAlerts,
  type AdminIdentity,
  type AdminTabId,
  type AdminToast,
  type ProjectLinkDto,
  type ShowcaseItemDto,
  type SiteSettingDto,
  type TeamMemberDto,
  extractApiError,
} from "./helpers";
import { LinksManager } from "./LinksManager";
import { SecurityManager } from "./SecurityManager";
import { SettingsManager } from "./SettingsManager";
import { ShowcaseManager } from "./ShowcaseManager";
import { TeamMembersManager } from "./TeamMembersManager";

interface AdminDashboardProps {
  admin: AdminIdentity;
  initialSettings: SiteSettingDto;
  initialLinks: ProjectLinkDto[];
  initialShowcase: ShowcaseItemDto[];
  initialMembers?: TeamMemberDto[];
}

const DRAWER_FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function AdminDashboard({
  admin,
  initialSettings,
  initialLinks,
  initialShowcase,
  initialMembers = [],
}: AdminDashboardProps) {
  const router = useRouter();
  const toastIdRef = useRef(0);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const mobileDrawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const drawerPointerDownOnBackdropRef = useRef(false);

  const [activeTab, setActiveTab] = useState<AdminTabId>("showcase");
  const [settings, setSettings] = useState<SiteSettingDto>(initialSettings);
  const [links, setLinks] = useState<ProjectLinkDto[]>(initialLinks);
  const [showcase, setShowcase] = useState<ShowcaseItemDto[]>(initialShowcase);
  const [members, setMembers] = useState<TeamMemberDto[]>(initialMembers);
  const [toast, setToast] = useState<AdminToast | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    toastIdRef.current += 1;
    setToast({
      id: toastIdRef.current,
      tone,
      message,
    });
  }, []);

  // Mobile drawer focus management, body scroll lock, Escape close, and Tab trap
  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (mobileDrawerCloseRef.current) {
      mobileDrawerCloseRef.current.focus();
    } else {
      mobileDrawerRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileMenuOpen(false);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const container = mobileDrawerRef.current;
      if (!container) {
        return;
      }

      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(DRAWER_FOCUSABLE_SELECTOR),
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
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [mobileMenuOpen]);

  const handleUnauthorized = useCallback(() => {
    notify("error", "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง");
    router.replace("/admin/login");
    router.refresh();
  }, [notify, router]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        notify("error", extractApiError(payload, "ไม่สามารถออกจากระบบได้"));
        setLoggingOut(false);
        return;
      }

      router.replace("/admin/login");
      router.refresh();
    } catch {
      notify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อออกจากระบบได้");
      setLoggingOut(false);
    }
  }, [loggingOut, notify, router]);

  const tabs: ReadonlyArray<{
    id: AdminTabId;
    label: string;
    subtitle: string;
    count?: number;
    icon: typeof Images;
  }> = [
    {
      id: "showcase",
      label: "จัดการรูปผลงานทีม",
      subtitle: "อัปโหลด จัดลำดับสลับซ้าย/ขวา และควบคุมการแสดงผลผลงาน",
      count: showcase.length,
      icon: Images,
    },
    {
      id: "members",
      label: "จัดการสมาชิกทีม",
      subtitle: "เพิ่ม แก้ไขรูปประจำตัว จัดลำดับ และควบคุมรายชื่อสมาชิกหน้าเว็บ",
      count: members.length,
      icon: Users,
    },
    {
      id: "links",
      label: "จัดการลิงก์โปรเจกต์",
      subtitle: "เพิ่ม แก้ไข และเรียงลำดับการ์ดทางลัดระบบงานภายในทีม",
      count: links.length,
      icon: Link2,
    },
    {
      id: "settings",
      label: "แก้ไขข้อความหน้าเว็บ",
      subtitle: "ปรับหัวข้อหน้าแรก แถบประกาศ วิดีโอหลัก และข้อความส่วนท้าย",
      icon: FileText,
    },
    {
      id: "security",
      label: "ความปลอดภัยบัญชี",
      subtitle: "เปลี่ยนรหัสผ่านผู้ดูแลระบบและจัดการเซสชันการใช้งาน",
      icon: ShieldCheck,
    },
  ];

  const activeTabMeta = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];
  const visibleShowcaseCount = showcase.filter((item) => item.isVisible).length;
  const visibleMembersCount = members.filter((member) => member.isVisible).length;
  const visibleLinksCount = links.filter((link) => link.isVisible).length;
  const isAnnouncementLive =
    settings.announcementVisible &&
    settings.announcementText.trim().length > 0;
  const isVideoConfigured =
    settings.featuredVideoEnabled &&
    settings.featuredVideoUrl.trim().length > 0;

  const alerts = useMemo(
    () => buildAdminHealthAlerts({ settings, links, showcase, members }),
    [settings, links, showcase, members],
  );
  const warnCount = alerts.filter((a) => a.severity === "warn").length;
  const totalAlerts = alerts.length;
  const topAlert = alerts[0] ?? null;

  function selectTab(tabId: AdminTabId) {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  }

  function handleNavigateFromAlert(tabId: AdminTabId) {
    setActiveTab(tabId);
    setAlertsModalOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function renderAlertsButton(compactFullWidth: boolean) {
    const hasWarnings = warnCount > 0;
    const hasAlerts = totalAlerts > 0;

    return (
      <button
        type="button"
        onClick={() => setAlertsModalOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={alertsModalOpen}
        className={`group inline-flex min-h-[46px] cursor-pointer items-center justify-between gap-2.5 rounded-full border-2 py-1.5 pr-2 pl-2.5 text-left transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] active:scale-[0.98] ${
          compactFullWidth
            ? "w-full max-w-xl"
            : "xl:max-w-[440px] 2xl:max-w-[560px]"
        } ${
          hasWarnings
            ? "border-[#F59E0B] bg-[#FEF3C7] text-[#78350F] shadow-[0_12px_28px_-10px_rgba(217,119,6,0.42)] hover:bg-[#FDE68A]"
            : hasAlerts
              ? "border-[#A25FBA] bg-[#2A222B] text-white shadow-[0_12px_28px_-10px_rgba(138,69,163,0.52)] hover:bg-[#3A2E3D]"
              : "border-[#2A222B]/15 bg-[#2A222B] text-white shadow-[0_10px_24px_-12px_rgba(42,34,43,0.45)] hover:bg-[#3A2E3D]"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              hasWarnings
                ? "bg-[#D97706] text-white"
                : hasAlerts
                  ? "bg-[#8A45A3] text-white"
                  : "bg-[#15803D] text-white"
            }`}
          >
            {hasWarnings ? (
              <BellRing className="h-4 w-4" aria-hidden="true" />
            ) : hasAlerts ? (
              <Bell className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            )}

            {hasWarnings && (
              <span
                aria-hidden="true"
                className="admin-live-dot-ring pointer-events-none absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#E11D48]"
              />
            )}
            <span
              aria-hidden="true"
              className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ${
                hasWarnings
                  ? "bg-[#E11D48] ring-[#FEF3C7]"
                  : hasAlerts
                    ? "bg-[#DFC4EB] ring-[#2A222B]"
                    : "bg-[#30C963] ring-[#2A222B]"
              }`}
            />
          </span>

          <span className="min-w-0">
            <span
              className={`block truncate text-xs font-semibold leading-tight ${
                hasWarnings ? "text-[#78350F]" : "text-[#F7EDFC]"
              }`}
            >
              {hasWarnings
                ? `แจ้งเตือนระบบ: ควรตรวจสอบ ${warnCount} รายการ`
                : hasAlerts
                  ? `แจ้งเตือนระบบ: มีข้อแนะนำ ${totalAlerts} รายการ`
                  : "แจ้งเตือนระบบ: ระบบพร้อมใช้งานครบถ้วน"}
            </span>
            <span
              className={`block truncate text-[11px] leading-tight ${
                hasWarnings ? "text-[#92400E]" : "text-[#D5CBD8]"
              }`}
            >
              {topAlert
                ? topAlert.title
                : "ลิงก์ วิดีโอ ประกาศ และรูปผลงานพร้อมแสดงผลครบ"}
            </span>
          </span>
        </span>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors ${
            hasWarnings
              ? "bg-[#78350F] text-white group-hover:bg-[#451A03]"
              : "bg-white text-[#2A222B] group-hover:bg-[#F7EDFC]"
          }`}
        >
          {hasAlerts ? `ตรวจสอบ (${totalAlerts})` : "ดูสถานะ"}
        </span>
      </button>
    );
  }

  function renderSidebarContent(isMobileDrawer: boolean) {
    return (
      <div className="flex h-full flex-col">
        {/* Brand Block */}
        <div className="flex items-center justify-between gap-2 border-b border-[#EFEBF0] px-5 py-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#2A222B] text-[#DFC4EB] shadow-xs">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#2A222B]">
                Communication_center
              </p>
              <p className="font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                ADMIN STUDIO
              </p>
            </div>
          </div>

          {isMobileDrawer && (
            <button
              ref={mobileDrawerCloseRef}
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="ปิดแถบเมนู"
              className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#5E5560] hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Tabs + Live Snapshot */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4">
          <p className="mb-2 px-2.5 font-display text-[11px] font-semibold tracking-[0.08em] text-[#5E5560] uppercase">
            WORKSPACE
          </p>

          <nav
            role={isMobileDrawer ? undefined : "tablist"}
            aria-orientation={isMobileDrawer ? undefined : "vertical"}
            aria-label="หมวดหมู่การจัดการระบบ"
            className="space-y-1.5"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={isMobileDrawer ? undefined : `admin-tab-${tab.id}`}
                  role={isMobileDrawer ? undefined : "tab"}
                  type="button"
                  aria-selected={isMobileDrawer ? undefined : isActive}
                  aria-controls={
                    isMobileDrawer ? undefined : `admin-panel-${tab.id}`
                  }
                  onClick={() => selectTab(tab.id)}
                  className={`flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] ${
                    isActive
                      ? "bg-[#2A222B] text-white shadow-xs"
                      : "text-[#5E5560] hover:bg-[#EFEBF0] hover:text-[#2A222B]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#DFC4EB]" : "text-[#8A45A3]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{tab.label}</span>
                  </span>

                  {typeof tab.count === "number" && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        isActive
                          ? "bg-white/15 text-[#DFC4EB]"
                          : "bg-[#F5F3F6] text-[#5E5560]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Portal Live Overview Card */}
          <div className="mt-6 rounded-2xl border border-[#E5E1E5] bg-[#F7EDFC]/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                LIVE SNAPSHOT
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                <span className="h-2 w-2 rounded-full bg-[#30C963]" />
                Online
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-[#E5E1E5] bg-white/90 px-2.5 py-2">
                <dt className="text-[11px] text-[#5E5560]">ผลงานแสดง</dt>
                <dd className="mt-0.5 font-display text-sm font-semibold text-[#2A222B] tabular-nums">
                  {visibleShowcaseCount}/{showcase.length}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E5E1E5] bg-white/90 px-2.5 py-2">
                <dt className="text-[11px] text-[#5E5560]">ลิงก์แสดง</dt>
                <dd className="mt-0.5 font-display text-sm font-semibold text-[#2A222B] tabular-nums">
                  {visibleLinksCount}/{links.length}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E5E1E5] bg-white/90 px-2.5 py-2">
                <dt className="text-[11px] text-[#5E5560]">ประกาศ</dt>
                <dd
                  className={`mt-0.5 font-semibold ${
                    isAnnouncementLive ? "text-[#15803D]" : "text-[#B45309]"
                  }`}
                >
                  {isAnnouncementLive ? "เปิดแสดง" : "ปิดอยู่"}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E5E1E5] bg-white/90 px-2.5 py-2">
                <dt className="text-[11px] text-[#5E5560]">วิดีโอหลัก</dt>
                <dd
                  className={`mt-0.5 font-semibold ${
                    isVideoConfigured ? "text-[#15803D]" : "text-[#5E5560]"
                  }`}
                >
                  {isVideoConfigured ? "เปิดแสดง" : "ปิดอยู่"}
                </dd>
              </div>
              <div className="col-span-2 flex items-center justify-between rounded-xl border border-[#E5E1E5] bg-white/90 px-2.5 py-2">
                <dt className="text-[11px] text-[#5E5560]">สมาชิกทีมแสดง</dt>
                <dd className="font-display text-sm font-semibold text-[#2A222B] tabular-nums">
                  {visibleMembersCount}/{members.length}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Admin Identity & Sign Out Footer */}
        <div className="space-y-2.5 border-t border-[#EFEBF0] p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3 py-2 text-xs">
            <span className="truncate text-[#5E5560]">
              ผู้ดูแล:{" "}
              <strong className="font-semibold text-[#2A222B]">
                {admin.username}
              </strong>
            </span>
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[#30C963]"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E5E1E5] bg-white px-3.5 py-2 text-sm font-medium text-[#5E5560] transition-colors hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#BE123C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="admin-theme min-h-screen w-full bg-[#FAF9FB] text-[#2A222B] lg:flex">
        {/* Desktop Persistent Sticky Left Sidebar (264px) */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[264px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E5E1E5] lg:bg-white">
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile & Tablet Slide-Over Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            onPointerDown={(event) => {
              drawerPointerDownOnBackdropRef.current =
                event.target === event.currentTarget;
            }}
            onClick={(event) => {
              if (
                drawerPointerDownOnBackdropRef.current &&
                event.target === event.currentTarget
              ) {
                setMobileMenuOpen(false);
              }
              drawerPointerDownOnBackdropRef.current = false;
            }}
            className="fixed inset-0 z-50 flex bg-[#2A222B]/45 backdrop-blur-xs lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="เมนูการจัดการระบบ"
          >
            <div
              ref={mobileDrawerRef}
              tabIndex={-1}
              className="h-full w-[280px] max-w-[85vw] bg-white shadow-2xl focus:outline-none"
            >
              {renderSidebarContent(true)}
            </div>
          </div>
        )}

        {/* Right Full-Width Fluid Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Full-Width Sticky Top Command Bar */}
          <header className="sticky top-0 z-30 border-b border-[#E5E1E5] bg-[#FAF9FB]/94 backdrop-blur-md">
            <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:items-center xl:gap-4 xl:px-10">
              {/* Left: Mobile Drawer Button + Active Section Title */}
              <div className="flex min-w-0 items-center gap-3 xl:justify-self-start">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="เปิดเมนูการจัดการระบบ"
                  className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E5E1E5] bg-white text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="min-w-0">
                  <h1 className="truncate font-display text-xl font-semibold leading-[1.28] text-[#2A222B] sm:text-2xl">
                    {activeTabMeta.label}
                  </h1>
                  <p className="hidden truncate text-xs text-[#5E5560] sm:block">
                    {activeTabMeta.subtitle}
                  </p>
                </div>
              </div>

              {/* Center (Wide Desktop xl+): Eye-Catching Center System Alerts Pill */}
              <div className="hidden xl:flex xl:min-w-0 xl:justify-self-center">
                {renderAlertsButton(false)}
              </div>

              {/* Right: Live Portal Preview Button */}
              <div className="flex shrink-0 items-center gap-2 xl:justify-self-end">
                <a
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tf-btn-secondary inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-3.5 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:px-4 sm:text-sm"
                >
                  <ExternalLink
                    className="h-4 w-4 text-[#8A45A3]"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">เปิดดูหน้าเว็บจริง</span>
                  <span className="sm:hidden">หน้าเว็บ</span>
                </a>
              </div>
            </div>

            {/* Dedicated Centered System Alerts Row below xl (< 1280px) */}
            <div className="flex justify-center border-t border-[#EFEBF0] bg-white/85 px-4 py-2.5 sm:px-6 lg:px-8 xl:hidden">
              {renderAlertsButton(true)}
            </div>
          </header>

          {/* Edge-to-Edge Main Workspace (Zero max-w-6xl Bottleneck) */}
          <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10">
            {activeTab === "showcase" && (
              <div
                id="admin-panel-showcase"
                role="tabpanel"
                aria-labelledby="admin-tab-showcase"
              >
                <ShowcaseManager
                  items={showcase}
                  onItemsChange={setShowcase}
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
                />
              </div>
            )}

            {activeTab === "members" && (
              <div
                id="admin-panel-members"
                role="tabpanel"
                aria-labelledby="admin-tab-members"
              >
                <TeamMembersManager
                  members={members}
                  onMembersChange={setMembers}
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
                />
              </div>
            )}

            {activeTab === "links" && (
              <div
                id="admin-panel-links"
                role="tabpanel"
                aria-labelledby="admin-tab-links"
              >
                <LinksManager
                  links={links}
                  onLinksChange={setLinks}
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
                />
              </div>
            )}

            {activeTab === "settings" && (
              <div
                id="admin-panel-settings"
                role="tabpanel"
                aria-labelledby="admin-tab-settings"
              >
                <SettingsManager
                  settings={settings}
                  onSettingsChange={setSettings}
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
                />
              </div>
            )}

            {activeTab === "security" && (
              <div
                id="admin-panel-security"
                role="tabpanel"
                aria-labelledby="admin-tab-security"
              >
                <SecurityManager
                  admin={admin}
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
                  onLogout={handleLogout}
                  loggingOut={loggingOut}
                />
              </div>
            )}
          </main>
        </div>

        {/* Admin System Health Alerts Modal triggered by Center Topbar Button */}
        <AdminAlertsModal
          open={alertsModalOpen}
          alerts={alerts}
          onClose={() => setAlertsModalOpen(false)}
          onNavigateTab={handleNavigateFromAlert}
        />

        {/* Center-Screen Eye-Catching Feedback Notification (z-[60]) */}
        <AdminNotificationCenter toast={toast} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
