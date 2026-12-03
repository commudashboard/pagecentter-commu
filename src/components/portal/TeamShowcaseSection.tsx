"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Images, Sparkles } from "lucide-react";
import {
  createSlideVariants,
  getShowcaseSlideDirection,
  getShowcaseTextDirection,
  PORTAL_VIEWPORT,
} from "@/lib/motion";
import type { PortalShowcaseItem } from "@/lib/portal-data";
import { safeUrlSchema } from "@/lib/security/validation";
import { ScrollReveal } from "./ScrollReveal";

interface TeamShowcaseSectionProps {
  title: string;
  subtitle: string;
  items: PortalShowcaseItem[];
}

function resolveSafeImageSrc(rawUrl: string): string {
  const parsed = safeUrlSchema.safeParse(rawUrl);
  if (!parsed.success || parsed.data.startsWith("#")) {
    return "/placeholders/showcase-1.svg";
  }
  return parsed.data;
}

export function TeamShowcaseSection({
  title,
  subtitle,
  items,
}: TeamShowcaseSectionProps) {
  return (
    <section
      id="showcase"
      className="relative scroll-mt-24 overflow-x-clip px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <ScrollReveal className="mb-12 text-center sm:mb-16">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-slate-900/70 px-3.5 py-1 text-xs font-medium text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-display uppercase">Team Showcase</span>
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

        {items.length === 0 ? (
          <ScrollReveal delay={0.08}>
            <div className="mx-auto max-w-2xl rounded-3xl border border-dashed border-cyan-400/25 bg-slate-900/55 p-10 text-center backdrop-blur-md">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                <Images className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                ยังไม่มีภาพผลงานทีมที่เผยแพร่ในขณะนี้
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                ผู้ดูแลระบบสามารถอัปโหลดและจัดลำดับภาพผลงานของทีมได้จากหน้า Admin
              </p>
              <Link
                href="/admin"
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-200 transition-colors hover:bg-cyan-400/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                อัปโหลดภาพผลงานใน Admin
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        ) : (
          <div className="space-y-14 sm:space-y-20">
            {items.map((item, index) => {
              const imageDirection = getShowcaseSlideDirection(index);
              const textDirection = getShowcaseTextDirection(index);
              const imageFirstOnDesktop = imageDirection === "left";
              const safeImageSrc = resolveSafeImageSrc(item.imageUrl);

              return (
                <article
                  key={item.id}
                  className="grid grid-cols-1 items-center gap-8 overflow-x-clip lg:grid-cols-12 lg:gap-12"
                >
                  {/* Visual Showcase Card (alternates Left/Right on desktop, always top on mobile) */}
                  <motion.div
                    variants={createSlideVariants(imageDirection, {
                      distance: 60,
                      duration: 0.65,
                    })}
                    initial="hidden"
                    whileInView="visible"
                    viewport={PORTAL_VIEWPORT}
                    className={`group lg:col-span-7 ${
                      imageFirstOnDesktop ? "lg:order-1" : "lg:order-2"
                    }`}
                  >
                    <div className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-slate-900/75 p-2 backdrop-blur-md">
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#060b16]">
                        {/* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs cleanly */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={safeImageSrc}
                          alt={item.title}
                          loading={index === 0 ? "eager" : "lazy"}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                        />

                        {/* Subtle bottom vignette overlay for crisp contrast */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#060b16]/75 via-[#060b16]/20 to-transparent"
                        />

                        <span className="font-display absolute top-3 left-3 rounded-full border border-cyan-400/30 bg-[#060b16]/80 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur-md tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Story & Metadata Column (staggered gentle opposite slide-in) */}
                  <motion.div
                    variants={createSlideVariants(textDirection, {
                      distance: 24,
                      delay: 0.1,
                      duration: 0.55,
                    })}
                    initial="hidden"
                    whileInView="visible"
                    viewport={PORTAL_VIEWPORT}
                    className={`space-y-4 ${
                      imageFirstOnDesktop ? "lg:order-2" : "lg:order-1"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-display text-xs font-semibold text-cyan-300">
                        {item.category}
                      </span>
                      <span className="text-xs font-medium text-slate-400 tabular-nums">
                        ลำดับที่ {index + 1}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold leading-snug text-white sm:text-3xl">
                      {item.title}
                    </h3>

                    {item.caption.trim().length > 0 && (
                      <p className="text-base leading-relaxed text-slate-300">
                        {item.caption}
                      </p>
                    )}

                    <div className="pt-2">
                      <div className="h-px w-20 bg-gradient-to-r from-cyan-400/70 to-transparent" />
                    </div>
                  </motion.div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
