"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ExternalLink,
  Film,
  Loader2,
  Megaphone,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  buildCloudinaryPlaybackUrl,
  buildCloudinaryPosterUrl,
  hasConfiguredFeaturedVideoUrl,
  isAllowedFeaturedVideoUrl,
} from "@/lib/media/cloudinary-video";
import { updateSettingsSchema } from "@/lib/security/validation";
import {
  extractApiError,
  mergeExternalSettings,
  type SiteSettingDto,
} from "./helpers";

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
  const prevSettingsRef = useRef<SiteSettingDto>(settings);
  const [draft, setDraft] = useState<SiteSettingDto>(settings);
  const [saving, setSaving] = useState(false);

  // Non-destructively sync external updates (e.g. from topbar Announcement Quick Modal)
  // without wiping unrelated unsaved edits in this form.
  useEffect(() => {
    const previousSaved = prevSettingsRef.current;
    prevSettingsRef.current = settings;
    setDraft((currentDraft) =>
      mergeExternalSettings(currentDraft, previousSaved, settings),
    );
  }, [settings]);

  function updateField<K extends keyof SiteSettingDto>(
    key: K,
    value: SiteSettingDto[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  const isDirty =
    draft.siteTitle !== settings.siteTitle ||
    draft.heroBadge !== settings.heroBadge ||
    draft.heroHeadline !== settings.heroHeadline ||
    draft.heroSubtitle !== settings.heroSubtitle ||
    draft.announcementText !== settings.announcementText ||
    draft.announcementVisible !== settings.announcementVisible ||
    draft.projectsTitle !== settings.projectsTitle ||
    draft.projectsSubtitle !== settings.projectsSubtitle ||
    draft.galleryTitle !== settings.galleryTitle ||
    draft.gallerySubtitle !== settings.gallerySubtitle ||
    draft.footerText !== settings.footerText ||
    draft.featuredVideoEnabled !== settings.featuredVideoEnabled ||
    draft.featuredVideoUrl !== settings.featuredVideoUrl ||
    draft.featuredVideoEyebrow !== settings.featuredVideoEyebrow ||
    draft.featuredVideoTitle !== settings.featuredVideoTitle ||
    draft.featuredVideoCaption !== settings.featuredVideoCaption ||
    draft.featuredVideoLoop !== settings.featuredVideoLoop;

  const trimmedVideoUrl = draft.featuredVideoUrl.trim();
  const hasInvalidVideoUrl =
    trimmedVideoUrl.length > 0 && !isAllowedFeaturedVideoUrl(trimmedVideoUrl);
  const hasValidVideoPreview = hasConfiguredFeaturedVideoUrl(trimmedVideoUrl);
  const previewPlaybackUrl = hasValidVideoPreview
    ? buildCloudinaryPlaybackUrl(trimmedVideoUrl)
    : "";
  const previewPosterUrl = hasValidVideoPreview
    ? buildCloudinaryPosterUrl(trimmedVideoUrl)
    : undefined;

  function handleReset() {
    setDraft(settings);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    const candidate = {
      siteTitle: draft.siteTitle.trim(),
      heroBadge: draft.heroBadge.trim(),
      heroHeadline: draft.heroHeadline.trim(),
      heroSubtitle: draft.heroSubtitle.trim(),
      announcementText: draft.announcementText.trim(),
      announcementVisible: draft.announcementVisible,
      projectsTitle: draft.projectsTitle.trim(),
      projectsSubtitle: draft.projectsSubtitle.trim(),
      galleryTitle: draft.galleryTitle.trim(),
      gallerySubtitle: draft.gallerySubtitle.trim(),
      footerText: draft.footerText.trim(),
      featuredVideoEnabled: draft.featuredVideoEnabled,
      featuredVideoUrl: draft.featuredVideoUrl.trim(),
      featuredVideoEyebrow: draft.featuredVideoEyebrow.trim(),
      featuredVideoTitle: draft.featuredVideoTitle.trim(),
      featuredVideoCaption: draft.featuredVideoCaption.trim(),
      featuredVideoLoop: draft.featuredVideoLoop,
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
        const saved = (payload as { settings: SiteSettingDto }).settings;
        prevSettingsRef.current = saved;
        setDraft(saved);
        onSettingsChange(saved);
      }

      onNotify("success", "บันทึกข้อความและการตั้งค่าหน้าเว็บเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกข้อมูลได้");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12"
      noValidate
    >
      {/* Left Split Column (7 cols): Hero, Announcement, Sections & Footer */}
      <div className="space-y-6 xl:col-span-7">
        {/* Hero & Brand */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_10px_30px_-22px_rgba(42,34,43,0.14)]">
          <div className="border-b border-[#EFEBF0] pb-3.5">
            <p className="font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
              HERO &amp; BRAND
            </p>
            <h3 className="mt-1 text-base font-semibold text-[#2A222B]">
              ข้อมูลหลักและส่วนหัวหน้าแรก (Hero Section)
            </h3>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-site-title"
                className="block text-sm font-medium text-[#2A222B]"
              >
                ชื่อเว็บไซต์ / แบรนด์ <span className="text-[#BE123C]">*</span>
              </label>
              <input
                id="settings-site-title"
                type="text"
                maxLength={120}
                required
                value={draft.siteTitle}
                onChange={(e) => updateField("siteTitle", e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-hero-badge"
                className="block text-sm font-medium text-[#2A222B]"
              >
                ป้ายข้อความด้านบน Hero (Badge)
              </label>
              <input
                id="settings-hero-badge"
                type="text"
                maxLength={120}
                value={draft.heroBadge}
                onChange={(e) => updateField("heroBadge", e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-hero-headline"
              className="block text-sm font-medium text-[#2A222B]"
            >
              หัวข้อหลัก (Hero Headline){" "}
              <span className="text-[#BE123C]">*</span>
            </label>
            <input
              id="settings-hero-headline"
              type="text"
              maxLength={200}
              required
              value={draft.heroHeadline}
              onChange={(e) => updateField("heroHeadline", e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-hero-subtitle"
              className="block text-sm font-medium text-[#2A222B]"
            >
              คำอธิบายรอง (Hero Subtitle)
            </label>
            <textarea
              id="settings-hero-subtitle"
              rows={3}
              maxLength={500}
              value={draft.heroSubtitle}
              onChange={(e) => updateField("heroSubtitle", e.target.value)}
              className="w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm leading-[1.6] text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>
        </section>

        {/* Announcement Banner */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_10px_30px_-22px_rgba(42,34,43,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF0] pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3E6F8] text-[#8A45A3]">
                <Megaphone className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold text-[#2A222B]">
                แถบประกาศข่าวสาร (Announcement)
              </h3>
            </div>
            <label className="flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-1.5 text-sm font-medium text-[#2A222B]">
              <input
                type="checkbox"
                checked={draft.announcementVisible}
                onChange={(e) =>
                  updateField("announcementVisible", e.target.checked)
                }
                className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
              />
              เปิดแสดงแถบประกาศบนหน้าแรก
            </label>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-announcement-text"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ข้อความประกาศ
            </label>
            <input
              id="settings-announcement-text"
              type="text"
              maxLength={300}
              value={draft.announcementText}
              onChange={(e) => updateField("announcementText", e.target.value)}
              placeholder="ข้อความแจ้งเตือนหรือข่าวสารสั้นๆ สำหรับทีมงาน"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>
        </section>

        {/* Sections & Footer */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_10px_30px_-22px_rgba(42,34,43,0.14)]">
          <div className="border-b border-[#EFEBF0] pb-3.5">
            <p className="font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
              SECTIONS &amp; FOOTER
            </p>
            <h3 className="mt-1 text-base font-semibold text-[#2A222B]">
              หัวข้อส่วนต่างๆ และส่วนท้ายหน้าเว็บ (Sections &amp; Footer)
            </h3>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-projects-title"
                className="block text-sm font-medium text-[#2A222B]"
              >
                หัวข้อส่วนลิงก์ระบบงาน{" "}
                <span className="text-[#BE123C]">*</span>
              </label>
              <input
                id="settings-projects-title"
                type="text"
                maxLength={120}
                required
                value={draft.projectsTitle}
                onChange={(e) => updateField("projectsTitle", e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-projects-subtitle"
                className="block text-sm font-medium text-[#2A222B]"
              >
                คำอธิบายส่วนลิงก์ระบบงาน
              </label>
              <input
                id="settings-projects-subtitle"
                type="text"
                maxLength={300}
                value={draft.projectsSubtitle}
                onChange={(e) =>
                  updateField("projectsSubtitle", e.target.value)
                }
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-gallery-title"
                className="block text-sm font-medium text-[#2A222B]"
              >
                หัวข้อส่วนผลงานของทีม{" "}
                <span className="text-[#BE123C]">*</span>
              </label>
              <input
                id="settings-gallery-title"
                type="text"
                maxLength={120}
                required
                value={draft.galleryTitle}
                onChange={(e) => updateField("galleryTitle", e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-gallery-subtitle"
                className="block text-sm font-medium text-[#2A222B]"
              >
                คำอธิบายส่วนผลงานของทีม
              </label>
              <input
                id="settings-gallery-subtitle"
                type="text"
                maxLength={300}
                value={draft.gallerySubtitle}
                onChange={(e) => updateField("gallerySubtitle", e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-footer-text"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ข้อความส่วนท้ายเว็บ (Footer)
            </label>
            <input
              id="settings-footer-text"
              type="text"
              maxLength={300}
              value={draft.footerText}
              onChange={(e) => updateField("footerText", e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>
        </section>
      </div>

      {/* Right Split Column (5 cols): Featured Video Studio + Sticky Save/Reset Bar */}
      <div className="space-y-6 xl:col-span-5">
        {/* Featured Video (Apple-style Inline Motion via Cloudinary) */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_10px_30px_-22px_rgba(42,34,43,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF0] pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3E6F8] text-[#8A45A3]">
                <Film className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold text-[#2A222B]">
                วิดีโอหลักหน้าเว็บ (Featured Video — Cloudinary)
              </h3>
            </div>
            <label className="flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-1.5 text-sm font-medium text-[#2A222B]">
              <input
                type="checkbox"
                checked={draft.featuredVideoEnabled}
                onChange={(e) =>
                  updateField("featuredVideoEnabled", e.target.checked)
                }
                className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
              />
              เปิดแสดงโซนวิดีโอบนหน้าแรก
            </label>
          </div>

          {draft.featuredVideoEnabled && trimmedVideoUrl.length === 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/40 bg-[#FEF3C7] px-4 py-3 text-sm text-[#78350F]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                aria-hidden="true"
              />
              <span>
                เปิดแสดงโซนวิดีโอไว้แล้ว แต่ยังไม่ได้วางลิงก์วิดีโอ —
                หน้าเว็บจริงจะซ่อนโซนนี้ไว้จนกว่าจะวางลิงก์ Cloudinary ที่ถูกต้อง
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="settings-featured-video-url"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ลิงก์วิดีโอจาก Cloudinary (MP4 / MOV / WebM)
            </label>
            <input
              id="settings-featured-video-url"
              type="url"
              maxLength={2048}
              value={draft.featuredVideoUrl}
              onChange={(e) => updateField("featuredVideoUrl", e.target.value)}
              placeholder="https://res.cloudinary.com/ชื่อบัญชี/video/upload/.../clip.mp4"
              aria-invalid={hasInvalidVideoUrl}
              className={`min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] focus:outline-none focus:ring-2 ${
                hasInvalidVideoUrl
                  ? "border-[#FDA4AF] focus:border-[#BE123C] focus:ring-[#BE123C]/20"
                  : "border-[#D5CED7] hover:border-[#A25FBA] focus:border-[#8A45A3] focus:ring-[#8A45A3]/20"
              }`}
            />
            {hasInvalidVideoUrl && (
              <p role="alert" className="text-xs font-medium text-[#BE123C]">
                กรุณาวางลิงก์วิดีโอจาก Cloudinary
                (https://res.cloudinary.com/.../video/upload/...) เท่านั้น
              </p>
            )}
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-2.5 text-xs leading-relaxed text-[#2A222B] sm:text-sm">
            <input
              type="checkbox"
              checked={draft.featuredVideoLoop}
              onChange={(e) =>
                updateField("featuredVideoLoop", e.target.checked)
              }
              className="h-4 w-4 shrink-0 rounded border-[#D5CED7] accent-[#8A45A3]"
            />
            <span>
              เล่นวนซ้ำอัตโนมัติ (Loop) — หากปิด วิดีโอจะเล่น 1
              รอบแล้วค้างเฟรมสุดท้ายพร้อมปุ่มเล่นซ้ำแบบ Apple
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-featured-video-eyebrow"
                className="block text-sm font-medium text-[#2A222B]"
              >
                ป้ายกำกับด้านบน (Eyebrow)
              </label>
              <input
                id="settings-featured-video-eyebrow"
                type="text"
                maxLength={120}
                value={draft.featuredVideoEyebrow}
                onChange={(e) =>
                  updateField("featuredVideoEyebrow", e.target.value)
                }
                placeholder="FEATURED MOTION"
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-featured-video-title"
                className="block text-sm font-medium text-[#2A222B]"
              >
                หัวข้อโซนวิดีโอ (ไม่บังคับ)
              </label>
              <input
                id="settings-featured-video-title"
                type="text"
                maxLength={120}
                value={draft.featuredVideoTitle}
                onChange={(e) =>
                  updateField("featuredVideoTitle", e.target.value)
                }
                placeholder="เช่น ภาพรวมการทำงานของทีม Communication Center"
                className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-featured-video-caption"
              className="block text-sm font-medium text-[#2A222B]"
            >
              คำอธิบายวิดีโอสั้น ๆ (ไม่บังคับ)
            </label>
            <textarea
              id="settings-featured-video-caption"
              rows={2}
              maxLength={400}
              value={draft.featuredVideoCaption}
              onChange={(e) =>
                updateField("featuredVideoCaption", e.target.value)
              }
              placeholder="ข้อความอธิบายประกอบวิดีโอ 1–2 บรรทัด"
              className="w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm leading-[1.6] text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          {hasValidVideoPreview ? (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-[#5E5560]">
                ตัวอย่างวิดีโอ
                (หน้าเว็บจริงจะโหลดเฟรมแรกอัตโนมัติและเล่นแบบปิดเสียงเมื่อเลื่อนมาถึง)
              </p>
              <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[#E5E1E5] bg-[#2A222B] shadow-xs">
                <video
                  key={previewPlaybackUrl}
                  src={previewPlaybackUrl}
                  poster={previewPosterUrl}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  loop={draft.featuredVideoLoop}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5E1E5] bg-[#FAF9FB] px-4 py-3.5 text-xs leading-relaxed text-[#5E5560]">
              <p className="font-semibold text-[#2A222B]">
                วิธีนำวิดีโอจาก Cloudinary มาใส่ (ฟรี 0 บาท):
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>
                  เข้า Cloudinary Media Library แล้วอัปโหลดไฟล์วิดีโอ (MP4, MOV
                  หรือ WebM)
                </li>
                <li>
                  คลิกปุ่ม <strong>Copy URL</strong> ที่ไฟล์วิดีโอนั้น
                  (ลิงก์จะขึ้นต้นด้วย{" "}
                  <code className="break-all rounded bg-[#EFEBF0] px-1.5 py-0.5 font-mono text-[11px] text-[#2A222B]">
                    https://res.cloudinary.com/.../video/upload/...
                  </code>
                  )
                </li>
                <li>
                  นำลิงก์มาวางในช่องด้านบน ติ๊กเปิดแสดงโซนวิดีโอ แล้วกด{" "}
                  <strong>บันทึกการตั้งค่าทั้งหมด</strong>
                </li>
              </ol>
            </div>
          )}
        </section>

        {/* Sticky Save & Publish Control Panel */}
        <section className="rounded-[24px] border border-[#E5E1E5] bg-white p-5 shadow-[0_14px_38px_-22px_rgba(42,34,43,0.2)] xl:sticky xl:bottom-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                isDirty
                  ? "bg-[#FEF3C7] text-[#B45309]"
                  : "bg-[#DCFCE7] text-[#15803D]"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isDirty ? "bg-[#F59E0B]" : "bg-[#16A34A]"
                }`}
              />
              {isDirty
                ? "มีการแก้ไขที่ยังไม่ได้บันทึก"
                : "ข้อมูลตรงกับค่าที่เผยแพร่อยู่ล่าสุด"}
            </span>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#8A45A3] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              ดูหน้าเว็บจริง
            </a>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty || saving}
              className="tf-btn-secondary inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              คืนค่าเดิม
            </button>

            <button
              type="submit"
              disabled={saving}
              className="tf-btn-primary inline-flex min-h-[44px] flex-[2] cursor-pointer items-center justify-center gap-2 px-5 py-2 text-sm font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-55"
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
                  <span>บันทึกการตั้งค่าทั้งหมด</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </form>
  );
}
