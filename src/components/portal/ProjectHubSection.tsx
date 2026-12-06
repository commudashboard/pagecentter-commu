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
  className = "h-5 w-5",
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
      className="relative scroll-mt-24 overflow-x-clip bg-[#F5F3F6] px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16"
    >
      <div className="mx-auto w-full max-w-[1600px]">
        <ScrollReveal className="mb-12 text-center sm:mb-16">
          <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
            PROJECT PORTAL HUB
          </p>
          <h2 className="font-display text-3xl font-semibold leading-[1.28] text-[#2A222B] sm:text-4xl lg:text-[2.65rem]">
            {title}
          </h2>
          {subtitle.trim().length > 0 && (
            <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-[1.65] text-[#5E5560] sm:text-base">
              {subtitle}
            </p>
          )}
        </ScrollReveal>

        {links.length === 0 ? (
          <ScrollReveal delay={0.08}>
            <div className="mx-auto max-w-2xl rounded-[28px] border border-dashed border-[#D5CED7] bg-white p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3]">
                <Link2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#2A222B]">
                ยังไม่มีระบบงานที่เปิดแสดงในหน้าพอร์ทัล
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5E5560]">
                ผู้ดูแลระบบสามารถเพิ่มหรือเปิดแสดงการ์ดทางลัดระบบงานได้จากหน้า Admin
              </p>
              <Link
                href="/admin"
                className="tf-btn-primary mt-6 inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
              >
                <span>ตั้งค่าลิงก์ในหน้า Admin</span>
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
                    yOffset: 22,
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
                    className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[24px] border border-[#E5E1E5] bg-white p-6 transition-[border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-1 hover:border-[#A25FBA]/65 hover:shadow-[0_20px_44px_-26px_rgba(42,34,43,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:p-7"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3] transition-colors duration-200 group-hover:bg-[#2A222B] group-hover:text-white">
                          <ProjectIcon iconKey={link.iconKey} className="h-5 w-5" />
                        </div>

                        <span className="font-display text-xs font-semibold text-[#8A7F8D] tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <h3 className="text-lg font-semibold leading-snug text-[#2A222B] transition-colors group-hover:text-[#8A45A3]">
                          {link.title}
                        </h3>

                        {statusBadge && (
                          <div>
                            <span
                              className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-medium ${
                                isPlaceholderAnchor
                                  ? "bg-[#FEF3C7] text-[#92400E]"
                                  : "bg-[#F3E6F8] text-[#7A3B91]"
                              }`}
                            >
                              {statusBadge}
                            </span>
                          </div>
                        )}

                        {link.description.trim().length > 0 && (
                          <p className="text-sm leading-[1.65] text-[#5E5560]">
                            {link.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-7 flex items-center justify-between border-t border-[#EFEBF0] pt-4 text-xs font-medium">
                      <span
                        className={
                          isPlaceholderAnchor ? "text-[#92400E]" : "text-[#2A222B]"
                        }
                      >
                        {isPlaceholderAnchor
                          ? "รอตั้งค่าลิงก์ปลายทาง"
                          : shouldOpenNewTab
                            ? "เปิดระบบในแท็บใหม่"
                            : "เปิดใช้งานระบบ"}
                      </span>

                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF9FB] text-[#2A222B] transition-[background-color,color,transform] duration-200 group-hover:translate-x-0.5 group-hover:bg-[#2A222B] group-hover:text-white">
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
