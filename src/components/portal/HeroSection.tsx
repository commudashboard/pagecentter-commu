"use client";

import { motion } from "framer-motion";
import { ArrowDown, Images, Link2, Megaphone, Radio } from "lucide-react";
import { createPopUpVariants } from "@/lib/motion";
import type { PortalSiteSetting } from "@/lib/portal-data";

interface HeroSectionProps {
  settings: PortalSiteSetting;
  linkCount: number;
  showcaseCount: number;
}

export function HeroSection({
  settings,
  linkCount,
  showcaseCount,
}: HeroSectionProps) {
  const showAnnouncement =
    settings.announcementVisible && settings.announcementText.trim().length > 0;

  return (
    <section
      id="top"
      className="relative scroll-mt-28 overflow-x-clip px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-24 lg:px-8"
    >
      <div className="mx-auto max-w-5xl text-center">
        {/* Optional Admin-Controlled Announcement Pill */}
        {showAnnouncement && (
          <motion.div
            variants={createPopUpVariants({ delay: 0, yOffset: 16 })}
            initial="hidden"
            animate="visible"
            className="mb-6 flex justify-center"
          >
            <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-cyan-400/25 bg-slate-900/75 px-4 py-2 text-xs text-cyan-100 shadow-sm backdrop-blur-md sm:text-sm">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="portal-live-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
              </span>
              <Megaphone
                className="h-3.5 w-3.5 shrink-0 text-cyan-300"
                aria-hidden="true"
              />
              <span className="text-left leading-relaxed">
                {settings.announcementText}
              </span>
            </div>
          </motion.div>
        )}

        {/* Command Hub Badge */}
        {settings.heroBadge.trim().length > 0 && (
          <motion.div
            variants={createPopUpVariants({ delay: 0.04, yOffset: 18 })}
            initial="hidden"
            animate="visible"
            className="mb-5 flex justify-center"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 font-display text-xs font-semibold text-cyan-300">
              <Radio className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>{settings.heroBadge}</span>
            </span>
          </motion.div>
        )}

        {/* Pop-up Display Headline */}
        <motion.h1
          variants={createPopUpVariants({ delay: 0.08, yOffset: 24 })}
          initial="hidden"
          animate="visible"
          className="mx-auto max-w-4xl text-3xl font-bold leading-[1.35] text-white sm:text-5xl sm:leading-[1.3] lg:text-[3.35rem]"
        >
          <span className="inline-block bg-gradient-to-r from-white via-cyan-100 to-cyan-300 bg-clip-text py-1.5 text-transparent">
            {settings.heroHeadline}
          </span>
        </motion.h1>

        {/* Subtitle */}
        {settings.heroSubtitle.trim().length > 0 && (
          <motion.p
            variants={createPopUpVariants({ delay: 0.14, yOffset: 24 })}
            initial="hidden"
            animate="visible"
            className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
          >
            {settings.heroSubtitle}
          </motion.p>
        )}

        {/* Primary & Secondary CTAs */}
        <motion.div
          variants={createPopUpVariants({ delay: 0.2, yOffset: 22 })}
          initial="hidden"
          animate="visible"
          className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
        >
          <a
            href="#projects"
            className="group inline-flex min-h-[48px] items-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:text-base"
          >
            <span>เข้าสู่ศูนย์รวมระบบงาน</span>
            <ArrowDown
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5"
              aria-hidden="true"
            />
          </a>

          <a
            href="#showcase"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-cyan-400/25 bg-slate-900/65 px-6 py-3 text-sm font-medium text-slate-100 backdrop-blur-md transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:border-cyan-400/50 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 sm:text-base"
          >
            <Images className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>ชมผลงานของทีม</span>
          </a>
        </motion.div>

        {/* Portal Status Telemetry Strip */}
        <motion.div
          variants={createPopUpVariants({ delay: 0.26, yOffset: 20 })}
          initial="hidden"
          animate="visible"
          className="mx-auto mt-12 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-cyan-400/15 bg-slate-900/55 px-4 py-3 backdrop-blur-md">
            <Link2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span className="text-xs text-slate-300 sm:text-sm">
              ระบบงานเชื่อมต่อ{" "}
              <strong className="font-display font-semibold text-white tabular-nums">
                {linkCount}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-cyan-400/15 bg-slate-900/55 px-4 py-3 backdrop-blur-md">
            <Images className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <span className="text-xs text-slate-300 sm:text-sm">
              ผลงานที่เผยแพร่{" "}
              <strong className="font-display font-semibold text-white tabular-nums">
                {showcaseCount}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-cyan-400/15 bg-slate-900/55 px-4 py-3 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs text-slate-300 sm:text-sm">
              สถานะพอร์ทัล{" "}
              <strong className="font-display font-semibold text-emerald-300">
                Online
              </strong>
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
