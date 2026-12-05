"use client";

import { useEffect, useState, type FormEvent } from "react";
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
  const [featuredVideoEnabled, setFeaturedVideoEnabled] = useState(
    settings.featuredVideoEnabled,
  );
  const [featuredVideoUrl, setFeaturedVideoUrl] = useState(
    settings.featuredVideoUrl,
  );
  const [featuredVideoEyebrow, setFeaturedVideoEyebrow] = useState(
    settings.featuredVideoEyebrow,
  );
  const [featuredVideoTitle, setFeaturedVideoTitle] = useState(
    settings.featuredVideoTitle,
  );
  const [featuredVideoCaption, setFeaturedVideoCaption] = useState(
    settings.featuredVideoCaption,
  );
  const [featuredVideoLoop, setFeaturedVideoLoop] = useState(
    settings.featuredVideoLoop,
  );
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
    setFeaturedVideoEnabled(settings.featuredVideoEnabled);
    setFeaturedVideoUrl(settings.featuredVideoUrl);
    setFeaturedVideoEyebrow(settings.featuredVideoEyebrow);
    setFeaturedVideoTitle(settings.featuredVideoTitle);
    setFeaturedVideoCaption(settings.featuredVideoCaption);
    setFeaturedVideoLoop(settings.featuredVideoLoop);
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
    footerText !== settings.footerText ||
    featuredVideoEnabled !== settings.featuredVideoEnabled ||
    featuredVideoUrl !== settings.featuredVideoUrl ||
    featuredVideoEyebrow !== settings.featuredVideoEyebrow ||
    featuredVideoTitle !== settings.featuredVideoTitle ||
    featuredVideoCaption !== settings.featuredVideoCaption ||
    featuredVideoLoop !== settings.featuredVideoLoop;

  const trimmedVideoUrl = featuredVideoUrl.trim();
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
    setFeaturedVideoEnabled(settings.featuredVideoEnabled);
    setFeaturedVideoUrl(settings.featuredVideoUrl);
    setFeaturedVideoEyebrow(settings.featuredVideoEyebrow);
    setFeaturedVideoTitle(settings.featuredVideoTitle);
    setFeaturedVideoCaption(settings.featuredVideoCaption);
    setFeaturedVideoLoop(settings.featuredVideoLoop);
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
      featuredVideoEnabled,
      featuredVideoUrl: featuredVideoUrl.trim(),
      featuredVideoEyebrow: featuredVideoEyebrow.trim(),
      featuredVideoTitle: featuredVideoTitle.trim(),
      featuredVideoCaption: featuredVideoCaption.trim(),
      featuredVideoLoop,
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

      {/* Featured Video (Apple-style Inline Motion via Cloudinary) */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-cyan-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              วิดีโอหลักหน้าเว็บ (Featured Video — Cloudinary)
            </h3>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={featuredVideoEnabled}
              onChange={(e) => setFeaturedVideoEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-cyan-600"
            />
            เปิดแสดงโซนวิดีโอบนหน้าแรก
          </label>
        </div>

        {featuredVideoEnabled && trimmedVideoUrl.length === 0 && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <span>
              เปิดแสดงโซนวิดีโอไว้แล้ว แต่ยังไม่ได้วางลิงก์วิดีโอ — หน้าเว็บจริงจะซ่อนโซนนี้ไว้จนกว่าจะวางลิงก์ Cloudinary ที่ถูกต้อง
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="settings-featured-video-url"
            className="block text-sm font-medium text-slate-700"
          >
            ลิงก์วิดีโอจาก Cloudinary (MP4 / MOV / WebM)
          </label>
          <input
            id="settings-featured-video-url"
            type="url"
            maxLength={2048}
            value={featuredVideoUrl}
            onChange={(e) => setFeaturedVideoUrl(e.target.value)}
            placeholder="https://res.cloudinary.com/ชื่อบัญชี/video/upload/.../clip.mp4"
            aria-invalid={hasInvalidVideoUrl}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
              hasInvalidVideoUrl
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-slate-300 focus:border-cyan-600 focus:ring-cyan-600/20"
            }`}
          />
          {hasInvalidVideoUrl && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              กรุณาวางลิงก์วิดีโอจาก Cloudinary (https://res.cloudinary.com/.../video/upload/...) เท่านั้น
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={featuredVideoLoop}
            onChange={(e) => setFeaturedVideoLoop(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-cyan-600"
          />
          <span>
            เล่นวนซ้ำอัตโนมัติ (Loop) — หากปิด วิดีโอจะเล่น 1 รอบแล้วค้างเฟรมสุดท้ายพร้อมปุ่มเล่นซ้ำแบบ Apple
          </span>
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-featured-video-eyebrow"
              className="block text-sm font-medium text-slate-700"
            >
              ป้ายกำกับด้านบน (Eyebrow)
            </label>
            <input
              id="settings-featured-video-eyebrow"
              type="text"
              maxLength={120}
              value={featuredVideoEyebrow}
              onChange={(e) => setFeaturedVideoEyebrow(e.target.value)}
              placeholder="FEATURED MOTION"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-featured-video-title"
              className="block text-sm font-medium text-slate-700"
            >
              หัวข้อโซนวิดีโอ (ไม่บังคับ)
            </label>
            <input
              id="settings-featured-video-title"
              type="text"
              maxLength={120}
              value={featuredVideoTitle}
              onChange={(e) => setFeaturedVideoTitle(e.target.value)}
              placeholder="เช่น ภาพรวมการทำงานของทีม Communication Center"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="settings-featured-video-caption"
            className="block text-sm font-medium text-slate-700"
          >
            คำอธิบายวิดีโอสั้น ๆ (ไม่บังคับ)
          </label>
          <textarea
            id="settings-featured-video-caption"
            rows={2}
            maxLength={400}
            value={featuredVideoCaption}
            onChange={(e) => setFeaturedVideoCaption(e.target.value)}
            placeholder="ข้อความอธิบายประกอบวิดีโอ 1–2 บรรทัด"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
          />
        </div>

        {hasValidVideoPreview ? (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-slate-600">
              ตัวอย่างวิดีโอ (หน้าเว็บจริงจะโหลดเฟรมแรกอัตโนมัติและเล่นแบบปิดเสียงเมื่อเลื่อนมาถึง)
            </p>
            <div className="aspect-video w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-xs">
              <video
                key={previewPlaybackUrl}
                src={previewPlaybackUrl}
                poster={previewPosterUrl}
                controls
                muted
                playsInline
                preload="metadata"
                loop={featuredVideoLoop}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-800">
              วิธีนำวิดีโอจาก Cloudinary มาใส่ (ฟรี 0 บาท):
            </p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li>
                เข้า Cloudinary Media Library แล้วอัปโหลดไฟล์วิดีโอ (MP4, MOV หรือ WebM)
              </li>
              <li>
                คลิกปุ่ม <strong>Copy URL</strong> ที่ไฟล์วิดีโอนั้น (ลิงก์จะขึ้นต้นด้วย{" "}
                <code className="break-all rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] text-slate-800">
                  https://res.cloudinary.com/.../video/upload/...
                </code>
                )
              </li>
              <li>
                นำลิงก์มาวางในช่องด้านบน ติ๊กเปิดแสดงโซนวิดีโอ แล้วกด <strong>บันทึกการตั้งค่าทั้งหมด</strong>
              </li>
            </ol>
          </div>
        )}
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
