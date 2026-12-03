"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Images,
  Link2,
  Loader2,
  LogOut,
  Radio,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  type AdminIdentity,
  type AdminToast,
  type ProjectLinkDto,
  type ShowcaseItemDto,
  type SiteSettingDto,
  extractApiError,
} from "./helpers";
import { LinksManager } from "./LinksManager";
import { SecurityManager } from "./SecurityManager";
import { SettingsManager } from "./SettingsManager";
import { ShowcaseManager } from "./ShowcaseManager";

type AdminTabId = "showcase" | "links" | "settings" | "security";

interface AdminDashboardProps {
  admin: AdminIdentity;
  initialSettings: SiteSettingDto;
  initialLinks: ProjectLinkDto[];
  initialShowcase: ShowcaseItemDto[];
}

export function AdminDashboard({
  admin,
  initialSettings,
  initialLinks,
  initialShowcase,
}: AdminDashboardProps) {
  const router = useRouter();
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);

  const [activeTab, setActiveTab] = useState<AdminTabId>("showcase");
  const [settings, setSettings] = useState<SiteSettingDto>(initialSettings);
  const [links, setLinks] = useState<ProjectLinkDto[]>(initialLinks);
  const [showcase, setShowcase] = useState<ShowcaseItemDto[]>(initialShowcase);
  const [toast, setToast] = useState<AdminToast | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastIdRef.current += 1;
    setToast({
      id: toastIdRef.current,
      tone,
      message,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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
    count?: number;
    icon: typeof Images;
  }> = [
    {
      id: "showcase",
      label: "จัดการรูปผลงานทีม",
      count: showcase.length,
      icon: Images,
    },
    {
      id: "links",
      label: "จัดการลิงก์โปรเจกต์",
      count: links.length,
      icon: Link2,
    },
    {
      id: "settings",
      label: "แก้ไขข้อความหน้าเว็บ",
      icon: FileText,
    },
    {
      id: "security",
      label: "ความปลอดภัยบัญชี",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-cyan-300 shadow-xs">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Communication_center Admin
              </h1>
              <p className="text-xs text-slate-500">
                ผู้ดูแลระบบ: <span className="font-medium text-slate-700">{admin.username}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 sm:text-sm"
            >
              <ExternalLink className="h-4 w-4 text-cyan-700" aria-hidden="true" />
              เปิดดูหน้าเว็บจริง
            </a>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 sm:text-sm"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              ออกจากระบบ
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <nav
            role="tablist"
            aria-label="หมวดหมู่การจัดการระบบ"
            className="flex gap-1.5 overflow-x-auto pb-2"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`admin-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`admin-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        isActive
                          ? "bg-white/15 text-cyan-200"
                          : "bg-slate-200/80 text-slate-700"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Toast Feedback */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-40 flex max-w-md flex-col gap-2 sm:right-6 sm:bottom-6"
      >
        {toast && (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm shadow-lg ${
              toast.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            {toast.tone === "success" ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
            )}
            <span className="font-medium">{toast.message}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="ปิดการแจ้งเตือน"
              className="ml-2 rounded-md p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Active Tab Panel */}
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-8">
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
  );
}
