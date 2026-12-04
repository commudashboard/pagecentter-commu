"use client";

import type { MarqueeLogoItem } from "@/config/marquee-logos";
import {
  LOWER_ROW_LOGOS,
  TOOLS_MARQUEE_COPY,
  UPPER_ROW_LOGOS,
} from "@/config/marquee-logos";
import { safeUrlSchema } from "@/lib/security/validation";
import { ScrollReveal } from "./ScrollReveal";

interface ToolsMarqueeSectionProps {
  eyebrow?: string;
  heading?: string;
  upperRow?: MarqueeLogoItem[];
  lowerRow?: MarqueeLogoItem[];
}

function resolveOptionalSafeUrl(rawUrl?: string): string | null {
  if (!rawUrl) {
    return null;
  }
  const parsed = safeUrlSchema.safeParse(rawUrl);
  if (!parsed.success || parsed.data.startsWith("#")) {
    return null;
  }
  return parsed.data;
}

/**
 * Repeats a logo list enough times to form one full-width half-track so the CSS
 * `-50%` loop stays seamless even on wide monitors with short custom lists.
 */
export function buildSeamlessHalfTrack(
  items: MarqueeLogoItem[],
  minTilesPerHalf = 10,
): MarqueeLogoItem[] {
  if (items.length === 0) {
    return [];
  }

  const repeatCount = Math.max(1, Math.ceil(minTilesPerHalf / items.length));
  const result: MarqueeLogoItem[] = [];
  for (let cycle = 0; cycle < repeatCount; cycle += 1) {
    for (const item of items) {
      result.push({
        ...item,
        id: `${item.id}-r${cycle}`,
      });
    }
  }
  return result;
}

function LogoTile({
  item,
  decorative = false,
}: {
  item: MarqueeLogoItem;
  decorative?: boolean;
}) {
  const safeImageSrc = resolveOptionalSafeUrl(item.imageSrc);
  const safeHref = resolveOptionalSafeUrl(item.href);

  const innerContent = safeImageSrc ? (
    /* Standard <img> lets the user drop .png, .svg, .webp directly into public/logos/ */
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={safeImageSrc}
      alt={decorative ? "" : item.name}
      loading="lazy"
      className="max-h-10 max-w-[144px] object-contain transition-transform duration-200 group-hover/tile:scale-105"
    />
  ) : (
    <div className="flex items-center gap-2.5 text-[#2A222B]/80 transition-colors duration-200 group-hover/tile:text-[#2A222B]">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#B7A9BC] bg-white/80 text-[10px] font-semibold text-[#8A45A3]"
      >
        +
      </span>
      <span className="truncate font-display text-sm font-semibold">
        {item.name}
      </span>
    </div>
  );

  const tileClasses =
    "group/tile flex h-[68px] w-[168px] shrink-0 items-center justify-center rounded-2xl border border-transparent bg-[#FAF9FB] px-5 transition-[background-color,border-color,transform] duration-200 hover:border-[#DCD3E0] hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:h-[80px] sm:w-[200px]";

  if (safeHref && !decorative) {
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={item.name}
        className={tileClasses}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <div className={tileClasses} title={decorative ? undefined : item.name}>
      {innerContent}
    </div>
  );
}

function MarqueeRow({
  items,
  direction,
  rowLabel,
}: {
  items: MarqueeLogoItem[];
  direction: "left" | "right";
  rowLabel: string;
}) {
  const halfTrack = buildSeamlessHalfTrack(items);
  if (halfTrack.length === 0) {
    return null;
  }

  const trackClass =
    direction === "left" ? "tf-marquee-track-upper" : "tf-marquee-track-lower";

  return (
    <div className="tf-marquee-row overflow-hidden" aria-label={rowLabel}>
      <div className={trackClass}>
        {/* Primary track half (accessible to screen readers & keyboard) */}
        <div className="flex shrink-0 items-center gap-4 pr-4">
          {halfTrack.map((item) => (
            <LogoTile key={`primary-${item.id}`} item={item} />
          ))}
        </div>

        {/* Duplicate track half for mathematically seamless -50% infinite loop */}
        <div
          aria-hidden="true"
          className="flex shrink-0 items-center gap-4 pr-4"
        >
          {halfTrack.map((item) => (
            <LogoTile key={`clone-${item.id}`} item={item} decorative />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ToolsMarqueeSection({
  eyebrow = TOOLS_MARQUEE_COPY.eyebrow,
  heading = TOOLS_MARQUEE_COPY.heading,
  upperRow = UPPER_ROW_LOGOS,
  lowerRow = LOWER_ROW_LOGOS,
}: ToolsMarqueeSectionProps) {
  return (
    <section
      id="tools"
      className="relative scroll-mt-24 overflow-x-clip bg-[#FAF9FB] px-4 py-12 sm:px-6 sm:py-16 lg:px-10"
    >
      <div className="mx-auto max-w-[1360px]">
        {/* Typeform signature pure-white rounded-XL container card */}
        <div className="overflow-hidden rounded-[28px] border border-[#E5E1E5]/70 bg-white py-12 sm:rounded-[36px] sm:py-16 lg:py-20">
          <ScrollReveal className="mx-auto mb-10 max-w-3xl px-6 text-center sm:mb-14">
            <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
              {eyebrow}
            </p>
            <h2 className="text-2xl font-normal leading-[1.35] text-[#2A222B] sm:text-3xl lg:text-[2.25rem]">
              {heading}
            </h2>
          </ScrollReveal>

          {/* Dual opposing scrolling rows (hover or focus pauses both tracks) */}
          <div className="tf-marquee-viewport space-y-4">
            <MarqueeRow
              items={upperRow}
              direction="left"
              rowLabel="แถวโลโก้เครื่องมือด้านบน"
            />
            <MarqueeRow
              items={lowerRow}
              direction="right"
              rowLabel="แถวโลโก้เครื่องมือด้านล่าง"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
