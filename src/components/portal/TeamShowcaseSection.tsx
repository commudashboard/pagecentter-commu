"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Images } from "lucide-react";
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
      className="relative scroll-mt-24 overflow-x-clip bg-[#FAF9FB] px-4 py-16 sm:px-6 sm:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-[1200px]">
        <ScrollReveal className="mb-14 text-center sm:mb-20">
          <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
            TEAM SHOWCASE
          </p>
          <h2 className="font-serif text-3xl font-normal leading-[1.32] text-[#2A222B] sm:text-4xl lg:text-[2.75rem]">
            {title}
          </h2>
          {subtitle.trim().length > 0 && (
            <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-[1.65] text-[#5E5560] sm:text-base">
              {subtitle}
            </p>
          )}
        </ScrollReveal>

        {items.length === 0 ? (
          <ScrollReveal delay={0.08}>
            <div className="mx-auto max-w-2xl rounded-[28px] border border-dashed border-[#D5CED7] bg-white p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3]">
                <Images className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#2A222B]">
                ยังไม่มีภาพผลงานทีมที่เผยแพร่ในขณะนี้
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5E5560]">
                ผู้ดูแลระบบสามารถอัปโหลดและจัดลำดับภาพผลงานของทีมได้จากหน้า Admin
              </p>
              <Link
                href="/admin"
                className="tf-btn-primary mt-6 inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
              >
                <span>อัปโหลดภาพผลงานใน Admin</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        ) : (
          <div className="space-y-16 sm:space-y-24">
            {items.map((item, index) => {
              const imageDirection = getShowcaseSlideDirection(index);
              const textDirection = getShowcaseTextDirection(index);
              const imageFirstOnDesktop = imageDirection === "left";
              const safeImageSrc = resolveSafeImageSrc(item.imageUrl);

              return (
                <article
                  key={item.id}
                  className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-16"
                >
                  {/* Typeform 50/50 Framed Media Column */}
                  <motion.div
                    variants={createSlideVariants(imageDirection, {
                      distance: 60,
                      duration: 0.65,
                    })}
                    initial="hidden"
                    whileInView="visible"
                    viewport={PORTAL_VIEWPORT}
                    className={`group lg:col-span-6 ${
                      imageFirstOnDesktop ? "lg:order-1" : "lg:order-2"
                    }`}
                  >
                    <div className="relative overflow-hidden rounded-[24px] border border-[#2A222B]/12 bg-white p-2 shadow-[0_24px_50px_-28px_rgba(42,34,43,0.22)]">
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-[#2A222B]">
                        {/* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs cleanly */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={safeImageSrc}
                          alt={item.title}
                          loading={index === 0 ? "eager" : "lazy"}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                        />

                        <span className="font-display absolute top-3 left-3 rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-[#2A222B] shadow-sm backdrop-blur-sm tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Typeform 50/50 Editorial Copy Column */}
                  <motion.div
                    variants={createSlideVariants(textDirection, {
                      distance: 24,
                      delay: 0.1,
                      duration: 0.55,
                    })}
                    initial="hidden"
                    whileInView="visible"
                    viewport={PORTAL_VIEWPORT}
                    className={`space-y-4 lg:col-span-6 ${
                      imageFirstOnDesktop ? "lg:order-2" : "lg:order-1"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                        {item.category}
                      </span>
                      <span aria-hidden="true" className="text-[#D5CED7]">
                        ·
                      </span>
                      <span className="text-xs font-medium text-[#756A78] tabular-nums">
                        ลำดับที่ {index + 1}
                      </span>
                    </div>

                    <h3 className="text-2xl font-medium leading-[1.35] text-[#2A222B] sm:text-3xl lg:text-[2rem]">
                      {item.title}
                    </h3>

                    {item.caption.trim().length > 0 && (
                      <p className="text-base leading-[1.7] text-[#5E5560]">
                        {item.caption}
                      </p>
                    )}

                    <div className="pt-2">
                      <div className="h-[2px] w-14 rounded-full bg-[#E5D4EC]" />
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
