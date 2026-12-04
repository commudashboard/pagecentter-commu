"use client";

import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Images,
  Layers,
  Link2,
  Megaphone,
} from "lucide-react";
import { createPopUpVariants } from "@/lib/motion";
import type { PortalProjectLink, PortalSiteSetting } from "@/lib/portal-data";
import { safeUrlSchema } from "@/lib/security/validation";

interface HeroSectionProps {
  settings: PortalSiteSetting;
  links: PortalProjectLink[];
  linkCount: number;
  showcaseCount: number;
  toolCount: number;
}

function resolveSafeHref(rawUrl: string): string {
  const parsed = safeUrlSchema.safeParse(rawUrl);
  return parsed.success ? parsed.data : "#projects";
}

export function HeroSection({
  settings,
  links,
  linkCount,
  showcaseCount,
  toolCount,
}: HeroSectionProps) {
  const showAnnouncement =
    settings.announcementVisible && settings.announcementText.trim().length > 0;
  const featuredLinks = links.slice(0, 2);

  return (
    <section
      id="top"
      className="relative scroll-mt-24 overflow-x-clip px-4 pt-4 pb-12 sm:px-6 sm:pt-6 sm:pb-16 lg:px-10"
    >
      <div className="mx-auto max-w-[1360px]">
        {/* Typeform-inspired Contained Pastel Lavender Hero Card */}
        <div className="relative overflow-hidden rounded-[28px] bg-[#F7EDFC] px-6 py-10 sm:rounded-[36px] sm:px-12 sm:py-14 lg:px-16 lg:py-20">
          {/* Typeform diagonal soft-white geometric spotlight */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1118 602"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full text-[#FAF9FB]"
            fill="currentColor"
          >
            <path d="M56 32C56 14.3269 70.3269 0 88 0H392C412 0 432 4 452 10L1044 176C1086 188 1118 224 1118 270V534C1118 571.555 1087.56 602 1050 602H592C566 602 541 590 524 570L98 202C71 178 56 144 56 108V32Z" />
          </svg>

          <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Editorial Headline & Actions */}
            <div className="lg:col-span-7">
              {showAnnouncement && (
                <motion.div
                  variants={createPopUpVariants({ delay: 0, yOffset: 16 })}
                  initial="hidden"
                  animate="visible"
                  className="mb-6"
                >
                  <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#E5E1E5] bg-white/95 px-4 py-2 text-xs text-[#2A222B] shadow-[0_2px_10px_rgba(42,34,43,0.04)] sm:text-sm">
                    <Megaphone
                      className="h-3.5 w-3.5 shrink-0 text-[#8A45A3]"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">
                      {settings.announcementText}
                    </span>
                  </div>
                </motion.div>
              )}

              {settings.heroBadge.trim().length > 0 && (
                <motion.p
                  variants={createPopUpVariants({ delay: 0.04, yOffset: 16 })}
                  initial="hidden"
                  animate="visible"
                  className="mb-4 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase sm:text-[0.8125rem]"
                >
                  {settings.heroBadge}
                </motion.p>
              )}

              <motion.h1
                variants={createPopUpVariants({ delay: 0.08, yOffset: 22 })}
                initial="hidden"
                animate="visible"
                className="font-serif text-[2.25rem] font-normal leading-[1.32] text-[#2A222B] sm:text-[3.1rem] sm:leading-[1.28] lg:text-[3.65rem] lg:leading-[1.24]"
              >
                {settings.heroHeadline}
              </motion.h1>

              {settings.heroSubtitle.trim().length > 0 && (
                <motion.p
                  variants={createPopUpVariants({ delay: 0.14, yOffset: 20 })}
                  initial="hidden"
                  animate="visible"
                  className="mt-5 max-w-xl text-base leading-[1.65] text-[#5E5560] sm:text-lg"
                >
                  {settings.heroSubtitle}
                </motion.p>
              )}

              <motion.div
                variants={createPopUpVariants({ delay: 0.2, yOffset: 20 })}
                initial="hidden"
                animate="visible"
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <a
                  href="#projects"
                  className="tf-btn-primary group inline-flex min-h-[48px] items-center gap-2.5 px-6 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:text-base"
                >
                  <span>เข้าสู่ศูนย์รวมระบบงาน</span>
                  <ArrowDown
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href="#tools"
                  className="tf-btn-secondary inline-flex min-h-[48px] items-center gap-2 px-6 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:text-base"
                >
                  <Layers
                    className="h-4 w-4 text-[#8A45A3]"
                    aria-hidden="true"
                  />
                  <span>ดูเครื่องมือเชื่อมต่อ</span>
                </a>
              </motion.div>
            </div>

            {/* Right Column: Framed Editorial Portal Preview Card (Typeform Roll-card rhythm) */}
            <motion.div
              variants={createPopUpVariants({ delay: 0.22, yOffset: 24 })}
              initial="hidden"
              animate="visible"
              className="lg:col-span-5"
            >
              <div className="overflow-hidden rounded-[24px] border border-[#2A222B]/12 bg-[#2A222B] p-6 text-[#FAF9FB] shadow-[0_26px_60px_-24px_rgba(42,34,43,0.38)] sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-xs font-semibold tracking-[0.08em] text-[#DFC4EB] uppercase">
                    Portal Snapshot
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#FAF9FB]">
                    <span className="h-2 w-2 rounded-full bg-[#30C963]" />
                    <span>Online</span>
                  </span>
                </div>

                {/* Live Telemetry Metrics */}
                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl bg-white/[0.07] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#D5CBD8]">
                      <Link2 className="h-3.5 w-3.5 text-[#DFC4EB]" aria-hidden="true" />
                      <span>ระบบงาน</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
                      {linkCount}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/[0.07] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#D5CBD8]">
                      <Images className="h-3.5 w-3.5 text-[#DFC4EB]" aria-hidden="true" />
                      <span>ผลงานทีม</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
                      {showcaseCount}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/[0.07] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#D5CBD8]">
                      <Layers className="h-3.5 w-3.5 text-[#DFC4EB]" aria-hidden="true" />
                      <span>เครื่องมือ</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
                      {toolCount}
                    </p>
                  </div>
                </div>

                {/* Quick Access Preview List */}
                <div className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                  <p className="text-xs font-medium text-[#D5CBD8]">
                    ทางลัดที่ใช้งานบ่อย
                  </p>

                  {featuredLinks.length > 0 ? (
                    featuredLinks.map((item) => {
                      const safeHref = resolveSafeHref(item.url);
                      const isAnchor = safeHref.startsWith("#");
                      const openNew = item.openInNewTab && !isAnchor;

                      return (
                        <a
                          key={item.id}
                          href={safeHref}
                          target={openNew ? "_blank" : undefined}
                          rel={openNew ? "noopener noreferrer" : undefined}
                          className="group flex min-h-[48px] items-center justify-between gap-3 rounded-2xl bg-white/[0.08] px-4 py-3 text-sm transition-colors hover:bg-white/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]"
                        >
                          <span className="truncate font-medium text-white">
                            {item.title}
                          </span>
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-[#F7EDFC] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </a>
                      );
                    })
                  ) : (
                    <a
                      href="#projects"
                      className="flex min-h-[48px] items-center justify-between rounded-2xl bg-white/[0.08] px-4 py-3 text-sm text-[#EFEBF0] transition-colors hover:bg-white/[0.14]"
                    >
                      <span>ดูรายการระบบงานทั้งหมด</span>
                      <ArrowUpRight className="h-4 w-4 text-[#DFC4EB]" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
