"use client";

import { useState } from "react";
import { User } from "lucide-react";
import { safeUrlSchema } from "@/lib/security/validation";

export interface TeamMemberCardData {
  name: string;
  role: string;
  department?: string | null;
  bio?: string | null;
  imageUrl?: string | null;
}

interface TeamMemberCardProps {
  member: TeamMemberCardData;
  /**
   * "portal" renders the responsive 375px horizontal / 768px+ vertical card.
   * "preview" renders the vertical editorial studio card for the Admin live preview.
   */
  variant?: "portal" | "preview";
  /**
   * Allows client-local `blob:` preview URLs ONLY inside the Admin Studio preview.
   * Public portal rendering strictly enforces `safeUrlSchema`.
   */
  allowBlobPreview?: boolean;
  /**
   * Optional placeholder strings used when previewing an incomplete Admin draft.
   */
  placeholderName?: string;
  placeholderRole?: string;
}

const THAI_LEADING_VOWEL_RE = /^[เแโใไ]$/;
const IGNORABLE_PREFIX_RE = /^[\p{P}\p{S}]$/u;

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter("th", { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

function pickInitialGrapheme(token: string): string {
  const graphemes = splitGraphemes(token);
  if (graphemes.length === 0) {
    return "";
  }

  for (let i = 0; i < graphemes.length; i += 1) {
    const g = graphemes[i];
    if (IGNORABLE_PREFIX_RE.test(g)) {
      continue;
    }
    if (THAI_LEADING_VOWEL_RE.test(g) && i + 1 < graphemes.length) {
      continue;
    }
    return g;
  }

  return graphemes[0] ?? "";
}

/**
 * Extracts 1–2 grapheme-aware initials using `Intl.Segmenter` so Thai combining
 * vowels/tone marks never split and Thai leading vowels do not dangle alone.
 */
export function extractMemberInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "";
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return "";
  }

  if (tokens.length === 1) {
    const graphemes = splitGraphemes(tokens[0]).filter(
      (g) => !IGNORABLE_PREFIX_RE.test(g),
    );
    const startIdx =
      graphemes.length > 1 && THAI_LEADING_VOWEL_RE.test(graphemes[0] ?? "")
        ? 1
        : 0;
    return graphemes
      .slice(startIdx, startIdx + 2)
      .join("")
      .toUpperCase();
  }

  const first = pickInitialGrapheme(tokens[0]);
  const last = pickInitialGrapheme(tokens[tokens.length - 1]);
  return `${first}${last}`.toUpperCase();
}

function resolveMemberImageSrc(
  rawUrl: string | null | undefined,
  allowBlobPreview: boolean,
): string | null {
  if (!rawUrl || rawUrl.trim().length === 0) {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (allowBlobPreview && trimmed.startsWith("blob:")) {
    return trimmed;
  }
  const parsed = safeUrlSchema.safeParse(trimmed);
  if (!parsed.success || parsed.data.startsWith("#")) {
    return null;
  }
  return parsed.data;
}

export function TeamMemberCard({
  member,
  variant = "portal",
  allowBlobPreview = false,
  placeholderName,
  placeholderRole,
}: TeamMemberCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const displayName = member.name.trim() || placeholderName || "";
  const displayRole = member.role.trim() || placeholderRole || "";
  const displayDepartment = member.department?.trim() || null;
  const displayBio = member.bio?.trim() || null;

  const resolvedSrc = resolveMemberImageSrc(member.imageUrl, allowBlobPreview);
  const showImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);
  const initials = extractMemberInitials(member.name);

  const isPreview = variant === "preview";

  return (
    <article
      className={
        isPreview
          ? "flex flex-col rounded-[20px] border border-[#E5E1E5] bg-white shadow-[0_12px_28px_-22px_rgba(42,34,43,0.16)]"
          : "flex flex-row items-start gap-3.5 rounded-[20px] border border-[#E5E1E5] bg-white p-2 shadow-[0_12px_28px_-22px_rgba(42,34,43,0.14)] transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#D5CED7] motion-reduce:transition-none sm:flex-col sm:items-stretch sm:gap-0 sm:p-0"
      }
    >
      {/* Framed 4:5 editorial portrait with 8px (p-2) white mat */}
      <div className={isPreview ? "p-2 pb-0" : "shrink-0 sm:p-2 sm:pb-0"}>
        <div
          className={
            isPreview
              ? "relative aspect-[4/5] w-full overflow-hidden rounded-[12px] border border-[#D5CED7] bg-[#F7EDFC]"
              : "relative h-[120px] w-[96px] overflow-hidden rounded-[12px] border border-[#D5CED7] bg-[#F7EDFC] sm:aspect-[4/5] sm:h-auto sm:w-full"
          }
        >
          {showImage && resolvedSrc ? (
            <>
              {/* Standard <img> supports /api/uploads/*, Vercel Blob URLs, and Admin blob: previews */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolvedSrc}
                alt=""
                loading={isPreview ? "eager" : "lazy"}
                onError={() => setFailedSrc(resolvedSrc)}
                className="h-full w-full object-cover object-top"
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="flex h-full w-full items-center justify-center bg-[#F7EDFC] text-[#8A45A3] select-none"
            >
              {initials ? (
                <span
                  className={
                    isPreview
                      ? "font-display text-3xl font-semibold leading-none tracking-normal"
                      : "font-display text-2xl font-semibold leading-none tracking-normal sm:text-4xl"
                  }
                >
                  {initials}
                </span>
              ) : (
                <User
                  className={
                    isPreview
                      ? "h-10 w-10 text-[#8A45A3]/70"
                      : "h-8 w-8 text-[#8A45A3]/70 sm:h-11 sm:w-11"
                  }
                  aria-hidden="true"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Member identity & editorial metadata */}
      <div
        className={
          isPreview
            ? "flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4"
            : "flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-1 pr-2 sm:justify-start sm:px-4 sm:pt-3.5 sm:pb-4"
        }
      >
        <h3
          className={`font-display text-base font-semibold leading-[1.3] tracking-normal break-words sm:text-[1.0625rem] ${
            member.name.trim() ? "text-[#2A222B]" : "text-[#5E5560]"
          }`}
        >
          {displayName}
        </h3>

        {displayRole && (
          <p className="text-sm leading-[1.55] tracking-normal break-words text-[#5E5560]">
            {displayRole}
          </p>
        )}

        {displayDepartment && (
          <div className="pt-0.5">
            <span className="inline-flex max-w-full items-center rounded-full bg-[#F3E6F8] px-2.5 py-0.5 text-xs font-medium leading-[1.45] tracking-normal break-words text-[#7A3B91]">
              {displayDepartment}
            </span>
          </div>
        )}

        {displayBio && (
          <p className="mt-1 line-clamp-2 text-xs leading-[1.6] tracking-normal text-[#5E5560]">
            {displayBio}
          </p>
        )}
      </div>
    </article>
  );
}
