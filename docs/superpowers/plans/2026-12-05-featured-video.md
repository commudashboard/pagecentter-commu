# Apple-Style Featured Video Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a single, Apple-style widescreen (`16:9`) Featured Video section (`#video`) hosted on Cloudinary to the public `Communication_center` portal, with self-service management and live preview inside `/admin`.

**Architecture:** Extend the singleton `SiteSetting` Prisma model with 6 additive defaulted columns so zero existing data or routes break. A pure media helper (`src/lib/media/cloudinary-video.ts`) validates narrow URL allowlists (`https://res.cloudinary.com/.../video/upload/...` plus Stage-2 `/videos/` and `/api/uploads/` `.mp4`/`.webm` paths) and derives optimized playback URLs (`f_auto,q_auto`, `.mov` → `.mp4`) and frame-0 `.jpg` posters (`so_0,f_auto,q_auto`). A new client component (`FeaturedVideoSection`) implements `IntersectionObserver`-driven lazy source attachment, muted scroll autoplay, `prefers-reduced-motion` respect, frosted `44×44px` circular controls, and clean auto-hiding when unconfigured.

**Tech Stack:** Next.js 15 (App Router, React 19), TypeScript, Tailwind CSS v4, Prisma 6 + Neon PostgreSQL, Zod 4, Framer Motion, Lucide React, Vitest (`environment: "node"`, `react-dom/server` for markup checks).

**Spec:** `docs/superpowers/specs/2026-12-05-featured-video-design.md`

## Global Constraints

- Free tier only (\$0 ongoing cost): video delivery uses Cloudinary URLs (`https://res.cloudinary.com/...`) pasted in `/admin`, never uploaded through `/api/admin/*` or stored in Vercel Blob.
- Strict CSP in `next.config.ts`: add only `https://res.cloudinary.com` to `img-src` and add `media-src 'self' https://res.cloudinary.com` (never wildcard `https:`).
- Additive Prisma schema only: all 6 new `SiteSetting` columns have safe defaults so `prisma db push` migrates live Neon Postgres (`commucenter-db`) with zero data loss; `db:push` MUST run strictly before `git push origin main`.
- Portal UI matches existing `.portal-theme` editorial palette (`#FAF9FB`, `#FFFFFF`, `#E5E1E5`, `#2A222B`, `#5E5560`, `#8A45A3`), Thai typography (`Noto Serif Thai`, `IBM Plex Sans Thai`, `line-height >= 1.55`, `letter-spacing: 0`), `>= 44×44px` circular controls, visible `:focus-visible` outlines, and `prefers-reduced-motion: reduce` support.
- Vitest runs in `environment: "node"` (`vitest.config.ts`) — unit tests use pure functions and `renderToStaticMarkup` from `react-dom/server` (no `jsdom` assumption).

## Review Focus

1. **Cloudinary URLs with existing transforms, nested folders, `.mov` extensions, and `?_a=...` tracking query params** (e.g., `https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90`) must preserve existing transforms without duplicating `f_auto`/`q_auto`, convert `.mov` → `.mp4` for playback, strip `_a`, and emit a valid frame-0 `.jpg` poster URL — pinned in Task 1.
2. **Host spoofing, image-resource Cloudinary URLs, path traversal, and dangerous schemes** (`https://res.cloudinary.com.evil.com/video/upload/x.mp4`, `https://res.cloudinary.com/demo/image/upload/x.jpg`, `/videos/../secret.mp4`, `javascript:alert(1)`) must fail URL validation and return HTTP `400` on `PATCH /api/admin/settings` — pinned in Task 1 and Task 2.
3. **Signed Cloudinary delivery URLs (`/s--AbCdEf12--/`)** must never have their path mutated (which would break Cloudinary's signature) and must safely return `undefined` for auto-poster derivation — pinned in Task 1.
4. **Enabled-without-URL state (`featuredVideoEnabled: true`, `featuredVideoUrl: ""`)** must still allow saving in `/admin` (with an amber guidance notice), while `/` cleanly hides `FeaturedVideoSection` (`null`) and `Navbar` omits `#video` — pinned in Task 2, Task 3, and Task 4.
5. **Browser `video.play()` rejection, `prefers-reduced-motion: reduce`, and manual pause override** must never throw unhandled promise rejections, must disable scroll autoplay when reduced motion is active, and must keep the video paused when the user explicitly clicked Pause — pinned in Task 3.

---

## File Map

- **Create:** `src/lib/media/cloudinary-video.ts` — URL allowlist validation, playback URL optimization (`f_auto,q_auto`, `.mov` → `.mp4`), and frame-0 poster URL derivation (`so_0,f_auto,q_auto` `.jpg`).
- **Create:** `src/components/portal/FeaturedVideoSection.tsx` — Apple-style `16:9` inline video section with `IntersectionObserver` preload/autoplay, poster cross-fade, `44×44px` frosted controls, error fallback, and exported pure display/autoplay helpers.
- **Modify:** `next.config.ts` — narrow CSP updates for `img-src` and `media-src`.
- **Modify:** `src/lib/security/validation.ts` — `featuredVideoUrlSchema` and 6 new optional fields on `updateSettingsSchema`.
- **Modify:** `prisma/schema.prisma` — 6 additive columns on `SiteSetting`.
- **Modify:** `prisma/seed.ts`, `src/lib/portal-data.ts`, `src/app/api/admin/settings/route.ts`, `src/components/admin/helpers.ts`, `src/app/admin/page.tsx` — synchronized defaults, DTO types, and mappers.
- **Modify:** `src/components/portal/Navbar.tsx`, `src/app/page.tsx` — mount `FeaturedVideoSection` between `ProjectHubSection` and `TeamShowcaseSection`, conditional `#video` nav item.
- **Modify:** `src/components/admin/SettingsManager.tsx` — Featured Video management card with toggles, URL validation, 3-step Thai Cloudinary guide, live `16:9` preview, and copy fields.
- **Tests:** `tests/unit/cloudinary-video.test.ts`, `tests/unit/featured-video-section.test.ts`, `tests/unit/featured-video-admin.test.ts`, plus updates to `tests/unit/portal-data.test.ts` and `tests/unit/admin-apis.test.ts`.

---

### Task 1: Cloudinary Video URL Helper, Settings Validation & CSP Allowlist

**Files:**
- Create: `src/lib/media/cloudinary-video.ts`
- Modify: `src/lib/security/validation.ts:171-188`
- Modify: `next.config.ts:5-16`
- Test: `tests/unit/cloudinary-video.test.ts`

**Interfaces:**
- Produces (`src/lib/media/cloudinary-video.ts`):
  - `isAllowedFeaturedVideoUrl(raw: string): boolean`
  - `hasConfiguredFeaturedVideoUrl(raw: string): boolean`
  - `buildCloudinaryPlaybackUrl(rawUrl: string): string`
  - `buildCloudinaryPosterUrl(rawUrl: string): string | undefined`
- Produces (`src/lib/security/validation.ts`):
  - `featuredVideoUrlSchema: z.ZodType<string>`
  - Extended `updateSettingsSchema` accepting optional `featuredVideoEnabled` (boolean), `featuredVideoUrl` (`featuredVideoUrlSchema`), `featuredVideoEyebrow` (string max 120), `featuredVideoTitle` (string max 120), `featuredVideoCaption` (string max 400), `featuredVideoLoop` (boolean).

- [ ] **Step 1: Write the failing unit tests in `tests/unit/cloudinary-video.test.ts`**

```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import {
  buildCloudinaryPlaybackUrl,
  buildCloudinaryPosterUrl,
  hasConfiguredFeaturedVideoUrl,
  isAllowedFeaturedVideoUrl,
} from "@/lib/media/cloudinary-video";
import { updateSettingsSchema } from "@/lib/security/validation";

describe("cloudinary-video helper and CSP contract", () => {
  test("accepts empty string, standard/signed/query Cloudinary video URLs, and Stage-2 local video paths", () => {
    const valid = [
      "",
      "   ",
      "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mp4",
      "https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90",
      "https://res.cloudinary.com/demo/video/upload/s--AbCdEf12--/v1733412345/clip.mp4",
      "/videos/team-reel.mp4",
      "/api/uploads/550e8400-e29b-41d4-a716-446655440000.webm",
    ];
    for (const url of valid) {
      expect(isAllowedFeaturedVideoUrl(url), `Expected valid: ${url}`).toBe(true);
    }
    expect(hasConfiguredFeaturedVideoUrl("")).toBe(false);
    expect(hasConfiguredFeaturedVideoUrl("   ")).toBe(false);
    expect(hasConfiguredFeaturedVideoUrl("/videos/team-reel.mp4")).toBe(true);
  });

  test("rejects spoofed hosts, image uploads, traversal, control chars, and dangerous schemes", () => {
    const invalid = [
      "https://res.cloudinary.com.evil.com/demo/video/upload/clip.mp4",
      "http://res.cloudinary.com/demo/video/upload/clip.mp4",
      "https://res.cloudinary.com/demo/image/upload/v1/photo.jpg",
      "https://youtu.be/dQw4w9WgXcQ",
      "/uploads/clip.mp4",
      "/videos/../secret.mp4",
      "/videos/clip.svg",
      "//res.cloudinary.com/demo/video/upload/clip.mp4",
      "javascript:alert(1)",
      "data:video/mp4;base64,AAAA",
      "https://res.cloudinary.com/demo/video/upload/clip.mp4\n",
    ];
    for (const url of invalid) {
      expect(isAllowedFeaturedVideoUrl(url), `Expected rejected: ${url}`).toBe(false);
    }
  });

  test("normalizes unsigned Cloudinary playback URLs with f_auto,q_auto, strips _a, converts .mov -> .mp4, and keeps signed/local URLs intact", () => {
    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mp4?_a=BAMClq90",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/v1733412345/team/intro.mp4",
    );

    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/c_scale,w_1280/v1733412345/team/intro.mp4",
    );

    // Avoids duplicating f_auto/q_auto when already present in first transform segment
    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/q_auto,f_auto/v1733412345/intro.mp4",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/q_auto,f_auto/v1733412345/intro.mp4",
    );

    // Preserves signed delivery URLs verbatim
    const signed =
      "https://res.cloudinary.com/demo/video/upload/s--AbCdEf12--/v1733412345/clip.mp4";
    expect(buildCloudinaryPlaybackUrl(signed)).toBe(signed);
    expect(buildCloudinaryPosterUrl(signed)).toBeUndefined();

    // Preserves local Docker video paths verbatim
    expect(buildCloudinaryPlaybackUrl("/videos/intro.mp4")).toBe("/videos/intro.mp4");
    expect(buildCloudinaryPosterUrl("/videos/intro.mp4")).toBeUndefined();
  });

  test("derives frame-0 JPEG poster URLs for unsigned Cloudinary videos including nested folders and .mov", () => {
    expect(
      buildCloudinaryPosterUrl(
        "https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/c_scale,w_1280/v1733412345/team/intro.jpg",
    );

    expect(
      buildCloudinaryPosterUrl(
        "https://res.cloudinary.com/demo/video/upload/v1/clip",
      ),
    ).toBe("https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1/clip.jpg");
  });

  test("updateSettingsSchema accepts featured video fields and rejects disallowed video URLs", () => {
    expect(
      updateSettingsSchema.safeParse({
        featuredVideoEnabled: true,
        featuredVideoUrl:
          "https://res.cloudinary.com/demo/video/upload/v1/intro.mp4",
        featuredVideoEyebrow: "FEATURED MOTION",
        featuredVideoTitle: "ภาพรวมการทำงานของทีม",
        featuredVideoCaption: "คำอธิบายวิดีโอสั้น ๆ",
        featuredVideoLoop: false,
      }).success,
    ).toBe(true);

    expect(
      updateSettingsSchema.safeParse({
        featuredVideoEnabled: true,
        featuredVideoUrl: "",
      }).success,
    ).toBe(true);

    expect(
      updateSettingsSchema.safeParse({
        featuredVideoUrl: "https://evil.example/video.mp4",
      }).success,
    ).toBe(false);
  });

  test("next.config.ts CSP explicitly allows https://res.cloudinary.com in media-src and img-src without wildcard https:", () => {
    const configSource = readFileSync(
      path.join(process.cwd(), "next.config.ts"),
      "utf8",
    );
    expect(configSource).toContain("https://res.cloudinary.com");
    expect(configSource).toContain("media-src 'self' https://res.cloudinary.com");
    expect(configSource).not.toMatch(/media-src[^"]*https:\s/);
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npx vitest run tests/unit/cloudinary-video.test.ts`
Expected: FAIL (`Cannot find module '@/lib/media/cloudinary-video'`).

- [ ] **Step 3: Implement `src/lib/media/cloudinary-video.ts`**

Implement the four exported functions with these rules:
- Reject any string matching `/[\u0000-\u001f\u007f]/`.
- `isAllowedFeaturedVideoUrl(raw)`: trimmed empty string returns `true`. Local path must match `/^\/(videos|api\/uploads)\/[A-Za-z0-9][A-Za-z0-9._/-]*\.(mp4|webm)$/i` and contain no `..`, `//`, or `\`. Remote URL must parse via `new URL()` with `protocol === "https:"`, exact `hostname === "res.cloudinary.com"`, and `pathname` matching `/^\/[A-Za-z0-9_-]+\/video\/upload\/.+/` (no `..` segments).
- `hasConfiguredFeaturedVideoUrl(raw)`: `raw.trim().length > 0 && isAllowedFeaturedVideoUrl(raw)`.
- `buildCloudinaryPlaybackUrl(rawUrl)`: if not a valid `https://res.cloudinary.com/.../video/upload/...` URL, return `rawUrl.trim()`. Parse URL, delete `_a` query param; split pathname on `/video/upload/` into `[prefix, rest]`. If `rest` starts with `s--` (signed), return `rawUrl.trim()` untouched. Inspect the first path segment of `rest`: if it does not already contain both `f_` and `q_` directives (comma-separated tokens), prepend `f_auto,q_auto/` before `rest` (or only missing tokens). Replace trailing `.mov` (case-insensitive) on the final path segment with `.mp4`.
- `buildCloudinaryPosterUrl(rawUrl)`: return `undefined` unless valid unsigned `https://res.cloudinary.com/.../video/upload/...` URL (no `s--` signature segment). Split on `/video/upload/`, prepend `so_0,f_auto,q_auto/` before `rest` (avoiding duplicating `so_0`), strip query/hash, replace trailing `.mp4`/`.mov`/`.webm`/`.m4v`/`.ogv` with `.jpg` (or append `.jpg` if no extension on the final segment).

- [ ] **Step 4: Update `src/lib/security/validation.ts` and `next.config.ts`**

In `src/lib/security/validation.ts`:
- Import `isAllowedFeaturedVideoUrl` from `@/lib/media/cloudinary-video`.
- Export `featuredVideoUrlSchema = z.string().trim().max(2048, "URL วิดีโอยาวเกินกำหนด").refine(isAllowedFeaturedVideoUrl, { message: "กรุณาวางลิงก์วิดีโอจาก Cloudinary (https://res.cloudinary.com/.../video/upload/...) เท่านั้น" })`.
- Add 6 optional fields to `updateSettingsSchema`:
  - `featuredVideoEnabled: z.boolean().optional()`
  - `featuredVideoUrl: featuredVideoUrlSchema.optional()`
  - `featuredVideoEyebrow: z.string().trim().max(120).optional()`
  - `featuredVideoTitle: z.string().trim().max(120).optional()`
  - `featuredVideoCaption: z.string().trim().max(400).optional()`
  - `featuredVideoLoop: z.boolean().optional()`

In `next.config.ts`:
- Update `img-src` directive to `"img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://res.cloudinary.com"`.
- Add `"media-src 'self' https://res.cloudinary.com"` to `cspDirectives`.

- [ ] **Step 5: Run tests to verify Task 1 passes**

Run: `npx vitest run tests/unit/cloudinary-video.test.ts tests/unit/validation.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 6: Commit Task 1**

```powershell
git add src/lib/media/cloudinary-video.ts src/lib/security/validation.ts next.config.ts tests/unit/cloudinary-video.test.ts
git commit -m "feat: add Cloudinary video URL normalizer, validation, and CSP allowlist"
```

---

### Task 2: Prisma Schema, Seed, Portal Data & Settings API Sync

**Files:**
- Modify: `prisma/schema.prisma:42-56`
- Modify: `prisma/seed.ts:6-22`
- Modify: `src/lib/portal-data.ts:3-97`
- Modify: `src/app/api/admin/settings/route.ts:13-29`
- Modify: `src/components/admin/helpers.ts:39-88`
- Modify: `src/app/admin/page.tsx:36-52`
- Test: `tests/unit/portal-data.test.ts`, `tests/unit/admin-apis.test.ts`

**Interfaces:**
- Consumes: `hasConfiguredFeaturedVideoUrl` from `src/lib/media/cloudinary-video.ts` (Task 1); extended `updateSettingsSchema` from `src/lib/security/validation.ts` (Task 1).
- Produces:
  - 6 new `SiteSetting` columns in Prisma schema & client: `featuredVideoEnabled`, `featuredVideoUrl`, `featuredVideoEyebrow`, `featuredVideoTitle`, `featuredVideoCaption`, `featuredVideoLoop`.
  - Updated `PortalSiteSetting` & `SiteSettingDto` including all 6 fields.
  - `hasActiveFeaturedVideo(settings: Pick<PortalSiteSetting, "featuredVideoEnabled" | "featuredVideoUrl">): boolean` exported from `src/lib/portal-data.ts`.

- [ ] **Step 1: Add failing assertions to `tests/unit/portal-data.test.ts` and `tests/unit/admin-apis.test.ts`**

In `tests/unit/portal-data.test.ts`:
- Assert `DEFAULT_PORTAL_SITE_SETTING` has `featuredVideoEnabled: false`, `featuredVideoUrl: ""`, `featuredVideoEyebrow: "FEATURED MOTION"`, `featuredVideoTitle: ""`, `featuredVideoCaption: ""`, `featuredVideoLoop: true`.
- Update the mocked `siteSetting` row in the second test to include the 6 featured video fields and assert `getPortalData()` maps them cleanly.
- Add a test asserting `hasActiveFeaturedVideo` returns `false` when disabled, `false` when enabled with empty/invalid URL, and `true` only when `featuredVideoEnabled: true` and URL is a valid Cloudinary/local video URL.

In `tests/unit/admin-apis.test.ts`:
- Update `FakeSiteSetting` interface to include the 6 new fields.
- Extend the `GET and PATCH /api/admin/settings` test to verify patching `featuredVideoEnabled: true`, `featuredVideoUrl: "https://res.cloudinary.com/demo/video/upload/v1/reel.mp4"`, `featuredVideoLoop: false`, `featuredVideoTitle: "ไฮไลต์ทีม"` persists cleanly (`200`), and patching a disallowed URL (`"https://evil.example/a.mp4"`) returns `400`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/portal-data.test.ts tests/unit/admin-apis.test.ts`
Expected: FAIL (missing `hasActiveFeaturedVideo` export and missing featured video fields).

- [ ] **Step 3: Add the 6 additive columns to `prisma/schema.prisma` and regenerate Prisma Client**

Add to `model SiteSetting` in `prisma/schema.prisma`:
```prisma
  featuredVideoEnabled Boolean  @default(false)
  featuredVideoUrl     String   @default("")
  featuredVideoEyebrow String   @default("FEATURED MOTION")
  featuredVideoTitle   String   @default("")
  featuredVideoCaption String   @default("")
  featuredVideoLoop    Boolean  @default(true)
```
Run: `npx prisma generate`
Expected: `Generated Prisma Client` with exit code 0.

- [ ] **Step 4: Sync defaults, DTOs, and mappers across the 5 application files**

Update with exact default values (`featuredVideoEnabled: false`, `featuredVideoUrl: ""`, `featuredVideoEyebrow: "FEATURED MOTION"`, `featuredVideoTitle: ""`, `featuredVideoCaption: ""`, `featuredVideoLoop: true`):
1. `prisma/seed.ts` (`DEFAULT_SITE_SETTING`)
2. `src/lib/portal-data.ts` (`PortalSiteSetting`, `DEFAULT_PORTAL_SITE_SETTING`, `getPortalData`, and export `hasActiveFeaturedVideo`)
3. `src/app/api/admin/settings/route.ts` (`DEFAULT_SITE_SETTING`)
4. `src/components/admin/helpers.ts` (`SiteSettingDto`, `DEFAULT_SITE_SETTINGS`)
5. `src/app/admin/page.tsx` (`initialSettings` object)

- [ ] **Step 5: Run tests and typecheck to verify Task 2 passes**

Run: `npx vitest run tests/unit/portal-data.test.ts tests/unit/admin-apis.test.ts; npm run typecheck`
Expected: PASS (0 test failures, 0 TypeScript errors).

- [ ] **Step 6: Commit Task 2**

```powershell
git add prisma/schema.prisma prisma/seed.ts src/lib/portal-data.ts src/app/api/admin/settings/route.ts src/components/admin/helpers.ts src/app/admin/page.tsx tests/unit/portal-data.test.ts tests/unit/admin-apis.test.ts
git commit -m "feat: extend SiteSetting schema, portal data, and settings API for featured video"
```

---

### Task 3: Apple-Style `FeaturedVideoSection`, `Navbar` Conditional Link & Homepage Mount

**Files:**
- Create: `src/components/portal/FeaturedVideoSection.tsx`
- Modify: `src/components/portal/Navbar.tsx:7-17,20-119`
- Modify: `src/app/page.tsx:1-55`
- Test: `tests/unit/featured-video-section.test.ts`

**Interfaces:**
- Consumes:
  - `buildCloudinaryPlaybackUrl`, `buildCloudinaryPosterUrl`, `hasConfiguredFeaturedVideoUrl` from `src/lib/media/cloudinary-video.ts` (Task 1)
  - `PortalSiteSetting`, `hasActiveFeaturedVideo` from `src/lib/portal-data.ts` (Task 2)
- Produces (`src/components/portal/FeaturedVideoSection.tsx`):
  - `resolveFeaturedVideoMedia(settings: Pick<PortalSiteSetting, "featuredVideoEnabled" | "featuredVideoUrl">): { active: false } | { active: true; playbackUrl: string; posterUrl?: string }`
  - `shouldAutoplayVideo(state: { inView: boolean; prefersReducedMotion: boolean; userPaused: boolean; hasEnded: boolean; hasError: boolean }): boolean`
  - `FeaturedVideoSection({ settings }: { settings: PortalSiteSetting })`
- Produces (`src/components/portal/Navbar.tsx`):
  - `Navbar({ siteTitle, showVideoNav = false }: { siteTitle: string; showVideoNav?: boolean })`

- [ ] **Step 1: Write the failing unit tests in `tests/unit/featured-video-section.test.ts`**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  FeaturedVideoSection,
  resolveFeaturedVideoMedia,
  shouldAutoplayVideo,
} from "@/components/portal/FeaturedVideoSection";
import { Navbar } from "@/components/portal/Navbar";
import { DEFAULT_PORTAL_SITE_SETTING } from "@/lib/portal-data";

describe("FeaturedVideoSection and Navbar conditional #video link", () => {
  test("auto-hides completely when disabled or when URL is empty/invalid", () => {
    expect(resolveFeaturedVideoMedia(DEFAULT_PORTAL_SITE_SETTING)).toEqual({
      active: false,
    });

    const disabledHtml = renderToStaticMarkup(
      createElement(FeaturedVideoSection, { settings: DEFAULT_PORTAL_SITE_SETTING }),
    );
    expect(disabledHtml).toBe("");

    const emptyUrlHtml = renderToStaticMarkup(
      createElement(FeaturedVideoSection, {
        settings: {
          ...DEFAULT_PORTAL_SITE_SETTING,
          featuredVideoEnabled: true,
          featuredVideoUrl: "",
        },
      }),
    );
    expect(emptyUrlHtml).toBe("");
  });

  test("renders Apple-style muted inline <video> with preload=none, frame-0 poster, and accessible 44px controls when active", () => {
    const activeSettings = {
      ...DEFAULT_PORTAL_SITE_SETTING,
      featuredVideoEnabled: true,
      featuredVideoUrl:
        "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mov?_a=BAMClq90",
      featuredVideoEyebrow: "FEATURED MOTION",
      featuredVideoTitle: "เบื้องหลังศูนย์ปฏิบัติการสื่อสาร",
      featuredVideoCaption: "ชมภาพรวมการทำงานของทีม Communication Center",
      featuredVideoLoop: true,
    };

    const resolved = resolveFeaturedVideoMedia(activeSettings);
    expect(resolved).toEqual({
      active: true,
      playbackUrl:
        "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/v1733412345/team/intro.mp4",
      posterUrl:
        "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1733412345/team/intro.jpg",
    });

    const html = renderToStaticMarkup(
      createElement(FeaturedVideoSection, { settings: activeSettings }),
    );
    expect(html).toContain('id="video"');
    expect(html).toContain("เบื้องหลังศูนย์ปฏิบัติการสื่อสาร");
    expect(html).toContain("preload=\"none\"");
    expect(html.toLowerCase()).toContain("playsinline");
    expect(html).toContain("so_0,f_auto,q_auto/v1733412345/team/intro.jpg");
    expect(html).toContain("เปิดเสียงวิดีโอ");
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("min-w-[44px]");
  });

  test("shouldAutoplayVideo enforces reduced-motion, manual-pause, ended, and error guards", () => {
    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(true);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: true,
        userPaused: false,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: true,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: false,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: true,
        hasError: false,
      }),
    ).toBe(false);
  });

  test("Navbar includes #video link only when showVideoNav is true", () => {
    const withoutVideo = renderToStaticMarkup(
      createElement(Navbar, { siteTitle: "Communication_center", showVideoNav: false }),
    );
    expect(withoutVideo).not.toContain('href="#video"');

    const withVideo = renderToStaticMarkup(
      createElement(Navbar, { siteTitle: "Communication_center", showVideoNav: true }),
    );
    expect(withVideo).toContain('href="#video"');
    expect(withVideo).toContain("วิดีโอ");
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npx vitest run tests/unit/featured-video-section.test.ts`
Expected: FAIL (`Cannot find module '@/components/portal/FeaturedVideoSection'`).

- [ ] **Step 3: Implement `src/components/portal/FeaturedVideoSection.tsx`**

Implement with all spec requirements:
- Export `resolveFeaturedVideoMedia` and `shouldAutoplayVideo`.
- Return `null` immediately when `!media.active`.
- Outer wrapper: `<section id="video" className="relative scroll-mt-24 overflow-x-clip bg-[#FAF9FB] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">` containing a pure-white rounded-XL stage (`max-w-[1360px] rounded-[28px] sm:rounded-[36px] border border-[#E5E1E5]/70 bg-white px-4 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-16`) so it pairs seamlessly with `ToolsMarqueeSection`.
- Optional header (eyebrow, `Noto Serif Thai` `h2` with `leading-[1.32]`, optional caption with `leading-[1.65]`) wrapped in `ScrollReveal`.
- Cinema frame (`aspect-video overflow-hidden rounded-[20px] sm:rounded-[24px] bg-[#1A151B] border border-[#2A222B]/14 shadow-[0_28px_60px_-28px_rgba(42,34,43,0.34)]`):
  - Underneath layer: crisp frame-0 poster `<img src={media.posterUrl} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />` when `media.posterUrl` exists.
  - `<video>` element: `ref={videoRef}`, `muted={isMuted}`, `playsInline`, `loop={settings.featuredVideoLoop}`, `preload="none"`, `poster={media.posterUrl}`, `src={shouldLoadSource ? media.playbackUrl : undefined}`, fading from `opacity-0` to `opacity-100` once `isVideoReady` (`onLoadedData` / `onCanPlay`).
  - Two `IntersectionObserver`s (or one preload observer with `rootMargin: "300px 0px"` + one visibility observer with `threshold: [0, 0.45]`):
    - Preload observer sets `shouldLoadSource = true` once near viewport (disconnects after triggering).
    - Visibility observer updates `isInView` (`entry.intersectionRatio >= 0.45`).
    - When `shouldAutoplayVideo(...)` is true, call `void video.play().catch(() => { setIsPlaying(false); })` (never unhandled rejection); when `!isInView`, call `video.pause()`.
  - Listen to `window.matchMedia("(prefers-reduced-motion: reduce)")` to set `prefersReducedMotion`.
  - Top-left subtle glass pill: when playing & muted, shows clickable `"ปิดเสียงอยู่ · แตะเปิดเสียง"` button (so users instantly know sound can be unmuted); hides once unmuted or errored.
  - Bottom-right Apple-style circular glass controls (`min-h-[44px] min-w-[44px] rounded-full border border-white/20 bg-[#2A222B]/72 text-white backdrop-blur-md hover:bg-[#2A222B]/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]`):
    - Mute/Unmute button (`aria-label={isMuted ? "เปิดเสียงวิดีโอ" : "ปิดเสียงวิดีโอ"}`, `aria-pressed={!isMuted}`, icons `VolumeX` / `Volume2`).
    - Play/Pause/Replay button (`aria-label` in Thai for `"เล่นวิดีโออีกครั้ง"` when ended, `"หยุดวิดีโอชั่วคราว"` when playing, `"เล่นวิดีโอ"` when paused; shows `Loader2 animate-spin` if buffering, `RotateCcw` if ended, `Pause` if playing, `Play` if paused; clicking sets `userPaused` appropriately and attaches source immediately if clicked before preload!).
  - Error overlay (`hasError`): displays dark backdrop over frame with Thai recovery message `"ไม่สามารถโหลดวิดีโอจากลิงก์นี้ได้ในขณะนี้"` and a `44px` retry button `"ลองโหลดใหม่"` that increments a `reloadNonce` and clears `hasError`.

- [ ] **Step 4: Update `src/components/portal/Navbar.tsx` and `src/app/page.tsx`**

In `src/components/portal/Navbar.tsx`:
- Add optional `showVideoNav?: boolean` prop (defaults to `false`).
- Compute `navLinks` inserting `{ href: "#video", label: "วิดีโอ" }` right after `{ href: "#projects", label: "ระบบงาน" }` when `showVideoNav` is `true`.

In `src/app/page.tsx`:
- Import `FeaturedVideoSection` and `hasActiveFeaturedVideo`.
- Compute `const showFeaturedVideo = hasActiveFeaturedVideo(settings);`.
- Pass `showVideoNav={showFeaturedVideo}` to `<Navbar />`.
- Render `<FeaturedVideoSection settings={settings} />` between `<ProjectHubSection />` and `<TeamShowcaseSection />`.

- [ ] **Step 5: Run tests to verify Task 3 passes**

Run: `npx vitest run tests/unit/featured-video-section.test.ts tests/unit/portal-redesign.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 6: Commit Task 3**

```powershell
git add src/components/portal/FeaturedVideoSection.tsx src/components/portal/Navbar.tsx src/app/page.tsx tests/unit/featured-video-section.test.ts
git commit -m "feat: add Apple-style FeaturedVideoSection and conditional video nav link"
```

---

### Task 4: Admin Backoffice Featured Video Management Card (`SettingsManager.tsx`)

**Files:**
- Modify: `src/components/admin/SettingsManager.tsx:1-432`
- Test: `tests/unit/featured-video-admin.test.ts`

**Interfaces:**
- Consumes:
  - `SiteSettingDto` from `src/components/admin/helpers.ts` (Task 2)
  - `buildCloudinaryPlaybackUrl`, `buildCloudinaryPosterUrl`, `hasConfiguredFeaturedVideoUrl`, `isAllowedFeaturedVideoUrl` from `src/lib/media/cloudinary-video.ts` (Task 1)
  - `updateSettingsSchema` from `src/lib/security/validation.ts` (Task 1)

- [ ] **Step 1: Write the failing unit tests in `tests/unit/featured-video-admin.test.ts`**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { DEFAULT_SITE_SETTINGS } from "@/components/admin/helpers";

describe("SettingsManager featured video controls", () => {
  const noopProps = {
    onSettingsChange: vi.fn(),
    onNotify: vi.fn(),
    onUnauthorized: vi.fn(),
  };

  test("renders Featured Video section with Cloudinary 3-step guide when URL is empty", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        ...noopProps,
        settings: DEFAULT_SITE_SETTINGS,
      }),
    );
    expect(html).toContain("วิดีโอหลักหน้าเว็บ");
    expect(html).toContain("Cloudinary");
    expect(html).toContain("settings-featured-video-url");
    expect(html).toContain("เปิดแสดงโซนวิดีโอบนหน้าแรก");
    expect(html).toContain("เล่นวนซ้ำอัตโนมัติ");
  });

  test("shows amber notice when featured video is enabled without a URL", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        ...noopProps,
        settings: {
          ...DEFAULT_SITE_SETTINGS,
          featuredVideoEnabled: true,
          featuredVideoUrl: "",
        },
      }),
    );
    expect(html).toContain("ยังไม่ได้วางลิงก์วิดีโอ");
  });

  test("renders compact muted <video> preview using normalized Cloudinary playback and poster URLs when valid URL is set", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        ...noopProps,
        settings: {
          ...DEFAULT_SITE_SETTINGS,
          featuredVideoEnabled: true,
          featuredVideoUrl:
            "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mov?_a=BAMClq90",
        },
      }),
    );
    expect(html).toContain("<video");
    expect(html).toContain(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/v1733412345/team/intro.mp4",
    );
    expect(html).toContain(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1733412345/team/intro.jpg",
    );
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npx vitest run tests/unit/featured-video-admin.test.ts`
Expected: FAIL (missing `วิดีโอหลักหน้าเว็บ` and `settings-featured-video-url` in rendered HTML).

- [ ] **Step 3: Add the Featured Video section to `src/components/admin/SettingsManager.tsx`**

Wire state, `useEffect` sync, `isDirty`, `handleReset`, and `handleSubmit` candidate for all 6 fields (`featuredVideoEnabled`, `featuredVideoUrl`, `featuredVideoEyebrow`, `featuredVideoTitle`, `featuredVideoCaption`, `featuredVideoLoop`).
Add a new `<section>` card right after the Announcement Banner card:
- Header with `Film` icon from `lucide-react`, heading `"วิดีโอหลักหน้าเว็บ (Featured Video — Cloudinary)"`, and right-side toggle checkbox `"เปิดแสดงโซนวิดีโอบนหน้าแรก"`.
- If `featuredVideoEnabled && !featuredVideoUrl.trim()`, render an inline amber warning box: `"เปิดแสดงโซนวิดีโอไว้แล้ว แต่ยังไม่ได้วางลิงก์วิดีโอ — หน้าเว็บจริงจะซ่อนโซนนี้ไว้จนกว่าจะวางลิงก์ที่ถูกต้อง"`.
- URL input (`id="settings-featured-video-url"`) with placeholder `"https://res.cloudinary.com/ชื่อบัญชี/video/upload/.../clip.mp4"`, inline red error message when non-empty and `!isAllowedFeaturedVideoUrl(featuredVideoUrl)`.
- Loop toggle checkbox (`"เล่นวนซ้ำอัตโนมัติ (Loop) — หากปิด วิดีโอจะเล่น 1 รอบแล้วค้างเฟรมสุดท้ายพร้อมปุ่มเล่นซ้ำแบบ Apple"`).
- Eyebrow (`id="settings-featured-video-eyebrow"`, maxLength 120), Title (`id="settings-featured-video-title"`, maxLength 120), and Caption (`id="settings-featured-video-caption"`, maxLength 400).
- When `hasConfiguredFeaturedVideoUrl(featuredVideoUrl)`: render a compact `aspect-video max-w-xl` dark preview frame containing `<video src={buildCloudinaryPlaybackUrl(featuredVideoUrl)} poster={buildCloudinaryPosterUrl(featuredVideoUrl)} controls muted playsInline preload="metadata" loop={featuredVideoLoop} className="h-full w-full object-cover" />` with a label noting `"ตัวอย่างวิดีโอ (หน้าเว็บจริงจะเล่นอัตโนมัติแบบปิดเสียงเมื่อเลื่อนมาถึง)"`.
- When URL is empty: render a crisp 3-step Thai helper box explaining: (1) อัปโหลดไฟล์ `.mp4`/`.mov` ขึ้น Cloudinary Media Library (ฟรี), (2) กด Copy URL ของไฟล์วิดีโอนั้น, (3) วางลิงก์ลงช่องด้านบนแล้วกดบันทึก.

- [ ] **Step 4: Run tests to verify Task 4 passes**

Run: `npx vitest run tests/unit/featured-video-admin.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 4**

```powershell
git add src/components/admin/SettingsManager.tsx tests/unit/featured-video-admin.test.ts
git commit -m "feat: add Featured Video Cloudinary management card to Admin settings"
```

---

### Task 5: Full Verification, Visual Inspection (`1440px` & `375px`), Neon Schema Push & Vercel Rollout

**Files:**
- Verify only (no new product files unless visual/lint/build verification catches a defect).

- [ ] **Step 1: Run full static, unit test, and production build checks**

Run:
```powershell
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run build }
```
Expected: All 4 pass with exit code 0 (0 TS errors, 0 ESLint errors, all Vitest files passing, Next.js production build succeeds).

- [ ] **Step 2: Local browser visual verification at `1440px` and `375px`**

Verify the rendered Featured Video section locally (using a clean local verification run or sample `.mp4`/Cloudinary test URL without modifying live Neon data) in the browser subagent at both `1440px` desktop and `375px` mobile:
- Zero horizontal overflow (`scrollWidth <= innerWidth`), zero clipped Thai headings/captions, readable contrast on both white stage card and dark glass controls.
- Confirm `44×44px` circular Mute/Unmute and Play/Pause/Replay controls, keyboard Tab focus rings, poster display, and error recovery state.
- Zero browser console errors.

- [ ] **Step 3: Push Prisma schema to live Neon Postgres (`commucenter-db`) BEFORE pushing Git**

Run `npm run db:push` targeting the unpooled Neon connection string (`DATABASE_URL_UNPOOLED`) so all 6 new defaulted columns exist on live `SiteSetting` before Vercel deploys the updated Prisma client.
Expected: `"Your database is now in sync with your Prisma schema."` and exit code 0.

- [ ] **Step 4: Commit approved spec/plan if untracked, push `main` to GitHub, and verify live Vercel production**

```powershell
git status -sb
git push origin main
```
Wait for Vercel auto-deployment of `pagecentter-commu` to reach **Ready**, then smoke-test in the browser subagent:
- `https://pagecentter-commu.vercel.app/` returns `200 OK` with zero errors (and cleanly hides `#video` until the user pastes their Cloudinary URL).
- `https://pagecentter-commu.vercel.app/admin` Settings tab renders the new Featured Video Cloudinary card cleanly with zero console errors.
