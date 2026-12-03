"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  ExternalLink,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  Link2,
  MessageSquare,
  MonitorCog,
  Radio,
  Wrench,
} from "lucide-react";
import { createPopUpVariants, PORTAL_VIEWPORT } from "@/lib/motion";
import type { PortalProjectLink } from "@/lib/portal-data";
import { safeUrlSchema } from "@/lib/security/validation";
import { ScrollReveal } from "./ScrollReveal";

interface ProjectHubSectionProps {
  title: string;
  subtitle: string;
  links: PortalProjectLink[];
}

function ProjectIcon({
  iconKey,
  className = "h-6 w-6",
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "CalendarClock":
      return <CalendarClock className={className} aria-hidden="true" />;
    case "MonitorCog":
      return <MonitorCog className={className} aria-hidden="true" />;
    case "Radio":
      return <Radio className={className} aria-hidden="true" />;
    case "Wrench":
      return <Wrench className={className} aria-hidden="true" />;
    case "FileSpreadsheet":
      return <FileSpreadsheet className={className} aria-hidden="true" />;
    case "MessageSquare":
      return <MessageSquare className={className} aria-hidden="true" />;
    case "FolderKanban":
      return <FolderKanban className={className} aria-hidden="true" />;
    case "Globe":
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}

function resolveSafeHref(rawUrl: string): string {
  const parsed = safeUrlSchema.safeParse(rawUrl);
  return parsed.success ? parsed.data : "#";
}

export function ProjectHubSection({
  title,
  subtitle,
  links,
}: ProjectHubSectionProps) {
  return (
    <section
      id="projects"
      className="relative scroll-mt-24 overflow-x-clip px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <ScrollReveal className="mb-10 text-center sm:mb-12">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-slate-900/70 px-3.5 py-1 text-xs font-medium text-cyan-300">
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-display uppercase">Command Portal Hub</span>
          </div>
          <h2 className="text-2xl font-bold leading-snug text-white sm:text-3xl lg:text-4xl">
            {title}
          </h2>
          {subtitle.trim().length > 0 && (
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {subtitle}
            </p>
          )}
        </ScrollReveal>

        {links.length === 0 ? (
          <ScrollReveal delay={0.08}>
            <div className="mx-auto max-w-2xl rounded-3xl border border-dashed border-cyan-400/25 bg-slate-900/55 p-10 text-center backdrop-blur-md">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                <Link2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                ยังไม่มีระบบงานที่เปิดแสดงในหน้าพอร์ทัล
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                ผู้ดูแลระบบสามารถเพิ่มหรือเปิดแสดงการ์ดทางลัดระบบงานได้จากหน้า Admin
              </p>
              <Link
                href="/admin"
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-200 transition-colors hover:bg-cyan-400/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                ตั้งค่าลิงก์ในหน้า Admin
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {links.map((link, index) => {
              const safeHref = resolveSafeHref(link.url);
              const isPlaceholderAnchor = safeHref.startsWith("#");
              const shouldOpenNewTab = link.openInNewTab && !isPlaceholderAnchor;
              const statusBadge =
                link.badgeText?.trim() ||
                (isPlaceholderAnchor ? "รอตั้งค่าลิงก์ใน Admin" : null);

              return (
                <motion.div
                  key={link.id}
                  variants={createPopUpVariants({
                    delay: Math.min(index * 0.06, 0.3),
                    yOffset: 24,
                  })}
                  initial="hidden"
                  whileInView="visible"
                  viewport={PORTAL_VIEWPORT}
                  className="h-full"
                >
                  <a
                    href={safeHref}
                    target={shouldOpenNewTab ? "_blank" : undefined}
                    rel={shouldOpenNewTab ? "noopener noreferrer" : undefined}
                    className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-cyan-400/15 bg-slate-900/60 p-6 backdrop-blur-md transition-transform duration-200 ease-out hover:-translate-y-1 hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                  >
                    {/* GPU opacity hover border glow */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-3xl border border-cyan-400/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-br from-cyan-400/8 via-transparent to-blue-500/10 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                    />

                    <div className="relative z-10 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300 transition-transform duration-200 group-hover:scale-105">
                          <ProjectIcon iconKey={link.iconKey} className="h-6 w-6" />
                        </div>

                        <span className="font-display text-xs font-semibold text-slate-500 tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold leading-snug text-white transition-colors group-hover:text-cyan-200">
                            {link.title}
                          </h3>
                        </div>

                        {statusBadge && (
                          <div>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                isPlaceholderAnchor
                                  ? "border border-amber-400/30 bg-amber-400/10 text-amber-200"
                                  : "border border-cyan-400/25 bg-cyan-400/10 text-cyan-200"
                              }`}
                            >
                              {statusBadge}
                            </span>
                          </div>
                        )}

                        {link.description.trim().length > 0 && (
                          <p className="text-sm leading-relaxed text-slate-300">
                            {link.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="relative z-10 mt-6 flex items-center justify-between border-t border-cyan-400/10 pt-4 text-xs font-medium">
                      <span
                        className={
                          isPlaceholderAnchor ? "text-amber-200/90" : "text-cyan-300"
                        }
                      >
                        {isPlaceholderAnchor
                          ? "รอตั้งค่าลิงก์ปลายทาง"
                          : shouldOpenNewTab
                            ? "เปิดระบบในแท็บใหม่"
                            : "เปิดใช้งานระบบ"}
                      </span>

                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-400/20 bg-slate-950/60 text-cyan-300 transition-transform duration-200 group-hover:translate-x-0.5">
                        {shouldOpenNewTab ? (
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                    </div>
                  </a>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
