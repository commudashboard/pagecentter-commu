"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ExternalLink,
  Loader2,
  Megaphone,
  RotateCcw,
  Save,
} from "lucide-react";
import { updateSettingsSchema } from "@/lib/security/validation";
import { extractApiError, type SiteSettingDto } from "./helpers";

interface SettingsManagerProps {
  settings: SiteSettingDto;
  onSettingsChange: (settings: SiteSettingDto) => void;
  onNotify: (tone: "success" | "error", message: string) => void;
  onUnauthorized: () => void;
}

export function SettingsManager({
  settings,
  onSettingsChange,
  onNotify,
  onUnauthorized,
}: SettingsManagerProps) {
  const [siteTitle, setSiteTitle] = useState(settings.siteTitle);
  const [heroBadge, setHeroBadge] = useState(settings.heroBadge);
  const [heroHeadline, setHeroHeadline] = useState(settings.heroHeadline);
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle);
  const [announcementText, setAnnouncementText] = useState(
    settings.announcementText,
  );
  const [announcementVisible, setAnnouncementVisible] = useState(
    settings.announcementVisible,
  );
  const [projectsTitle, setProjectsTitle] = useState(settings.projectsTitle);
  const [projectsSubtitle, setProjectsSubtitle] = useState(
    settings.projectsSubtitle,
  );
  const [galleryTitle, setGalleryTitle] = useState(settings.galleryTitle);
  const [gallerySubtitle, setGallerySubtitle] = useState(
    settings.gallerySubtitle,
  );
  const [footerText, setFooterText] = useState(settings.footerText);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSiteTitle(settings.siteTitle);
    setHeroBadge(settings.heroBadge);
    setHeroHeadline(settings.heroHeadline);
    setHeroSubtitle(settings.heroSubtitle);
    setAnnouncementText(settings.announcementText);
    setAnnouncementVisible(settings.announcementVisible);
    setProjectsTitle(settings.projectsTitle);
    setProjectsSubtitle(settings.projectsSubtitle);
    setGalleryTitle(settings.galleryTitle);
    setGallerySubtitle(settings.gallerySubtitle);
    setFooterText(settings.footerText);
  }, [settings]);

  const isDirty =
    siteTitle !== settings.siteTitle ||
    heroBadge !== settings.heroBadge ||
    heroHeadline !== settings.heroHeadline ||
    heroSubtitle !== settings.heroSubtitle ||
    announcementText !== settings.announcementText ||
    announcementVisible !== settings.announcementVisible ||
    projectsTitle !== settings.projectsTitle ||
    projectsSubtitle !== settings.projectsSubtitle ||
    galleryTitle !== settings.galleryTitle ||
    gallerySubtitle !== settings.gallerySubtitle ||
    footerText !== settings.footerText;

  function handleReset() {
    setSiteTitle(settings.siteTitle);
    setHeroBadge(settings.heroBadge);
    setHeroHeadline(settings.heroHeadline);
    setHeroSubtitle(settings.heroSubtitle);
    setAnnouncementText(settings.announcementText);
    setAnnouncementVisible(settings.announcementVisible);
    setProjectsTitle(settings.projectsTitle);
    setProjectsSubtitle(settings.projectsSubtitle);
    setGalleryTitle(settings.galleryTitle);
    setGallerySubtitle(settings.gallerySubtitle);
    setFooterText(settings.footerText);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    const candidate = {
      siteTitle: siteTitle.trim(),
      heroBadge: heroBadge.trim(),
      heroHeadline: heroHeadline.trim(),
      heroSubtitle: heroSubtitle.trim(),
      announcementText: announcementText.trim(),
      announcementVisible,
      projectsTitle: projectsTitle.trim(),
      projectsSubtitle: projectsSubtitle.trim(),
      galleryTitle: galleryTitle.trim(),
      gallerySubtitle: gallerySubtitle.trim(),
      footerText: footerText.trim(),
    };

    const parsed = updateSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      onNotify(
        "error",
        parsed.error.issues[0]?.message ?? "ข้อมูลการตั้งค่าเว็บไซต์ไม่ถูกต้อง",
      );
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถบันทึกการตั้งค่าเว็บไซต์ได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "settings" in payload
      ) {
        onSettingsChange((payload as { settings: SiteSettingDto }).settings);
      }

      onNotify("success", "บันทึกข้อความและการตั้งค่าหน้าเว็บเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกข้อมูลได้");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            แก้ไขข้อความและการตั้งค่าหน้าเว็บ
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            ข้อความที่บันทึกจะแสดงผลบนพอร์ทัลหลักทันที
          </p>
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
        >
          <ExternalLink className="h-4 w-4 text-cyan-700" aria-hidden="true" />
          เปิดดูหน้าเว็บจริง
        </a>
      </div>

      {/* Hero & Brand */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">
          ข้อมูลหลักและส่วนหัวหน้าแรก (Hero Section)
        </h3>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-site-title"
              className="block text-sm font-medium text-slate-700"
            >
              ชื่อเว็บไซต์ / แบรนด์ <span className="text-rose-600">*</span>
            </label>
            <input
              id="settings-site-title"
              type="text"
              maxLength={120}
              required
              value={siteTitle}
              onChange={(e) => setSiteTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-hero-badge"
              className="block text-sm font-medium text-slate-700"
            >
              ป้ายข้อความด้านบน Hero (Badge)
            </label>
            <input
              id="settings-hero-badge"
              type="text"
              maxLength={120}
              value={heroBadge}
              onChange={(e) => setHeroBadge(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="settings-hero-headline"
            className="block text-sm font-medium text-slate-700"
          >
            หัวข้อหลัก (Hero Headline) <span className="text-rose-600">*</span>
          </label>
          <input
            id="settings-hero-headline"
            type="text"
            maxLength={200}
            required
            value={heroHeadline}
            onChange={(e) => setHeroHeadline(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="settings-hero-subtitle"
            className="block text-sm font-medium text-slate-700"
          >
            คำอธิบายรอง (Hero Subtitle)
          </label>
          <textarea
            id="settings-hero-subtitle"
            rows={3}
            maxLength={500}
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
          />
        </div>
      </section>

      {/* Announcement Banner */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-cyan-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              แถบประกาศข่าวสาร (Announcement)
            </h3>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={announcementVisible}
              onChange={(e) => setAnnouncementVisible(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-cyan-600"
            />
            เปิดแสดงแถบประกาศบนหน้าแรก
          </label>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="settings-announcement-text"
            className="block text-sm font-medium text-slate-700"
          >
            ข้อความประกาศ
          </label>
          <input
            id="settings-announcement-text"
            type="text"
            maxLength={300}
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            placeholder="ข้อความแจ้งเตือนหรือข่าวสารสั้นๆ สำหรับทีมงาน"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
          />
        </div>
      </section>

      {/* Sections & Footer */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">
          หัวข้อส่วนต่างๆ และส่วนท้ายหน้าเว็บ (Sections & Footer)
        </h3>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-projects-title"
              className="block text-sm font-medium text-slate-700"
            >
              หัวข้อส่วนลิงก์ระบบงาน <span className="text-rose-600">*</span>
            </label>
            <input
              id="settings-projects-title"
              type="text"
              maxLength={120}
              required
              value={projectsTitle}
              onChange={(e) => setProjectsTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-projects-subtitle"
              className="block text-sm font-medium text-slate-700"
            >
              คำอธิบายส่วนลิงก์ระบบงาน
            </label>
            <input
              id="settings-projects-subtitle"
              type="text"
              maxLength={300}
              value={projectsSubtitle}
              onChange={(e) => setProjectsSubtitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-gallery-title"
              className="block text-sm font-medium text-slate-700"
            >
              หัวข้อส่วนผลงานของทีม <span className="text-rose-600">*</span>
            </label>
            <input
              id="settings-gallery-title"
              type="text"
              maxLength={120}
              required
              value={galleryTitle}
              onChange={(e) => setGalleryTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-gallery-subtitle"
              className="block text-sm font-medium text-slate-700"
            >
              คำอธิบายส่วนผลงานของทีม
            </label>
            <input
              id="settings-gallery-subtitle"
              type="text"
              maxLength={300}
              value={gallerySubtitle}
              onChange={(e) => setGallerySubtitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="settings-footer-text"
            className="block text-sm font-medium text-slate-700"
          >
            ข้อความส่วนท้ายเว็บ (Footer)
          </label>
          <input
            id="settings-footer-text"
            type="text"
            maxLength={300}
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <span className="text-xs text-slate-500">
          {isDirty
            ? "มีการแก้ไขที่ยังไม่ได้บันทึก"
            : "ข้อมูลตรงกับค่าที่เผยแพร่อยู่ล่าสุด"}
        </span>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            disabled={!isDirty || saving}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            คืนค่าเดิม
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                กำลังบันทึก...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                บันทึกการตั้งค่าทั้งหมด
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
