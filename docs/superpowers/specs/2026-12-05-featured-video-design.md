# Design Spec: Apple-Style Featured Video Section (Cloudinary)

**Date:** 2026-12-05  
**Project:** `Communication_center` (`d:\commucenter`)  
**Status:** Approved

---

## 1. Intent & Why

Add a prominent, Apple-inspired widescreen (`16:9`) Featured Video showcase to the public `Communication_center` portal (`/`) so the team can highlight a flagship motion clip (e.g., team intro, operations overview, or highlight reel) without losing page speed, without YouTube branding clutter, and at **\$0 ongoing cost**.

Because Vercel Blob's Hobby free tier is capped at 5 GB/month bandwidth (suitable for showcase photos, not multi-MB video streaming), video assets are hosted on **Cloudinary Free Tier** (`https://res.cloudinary.com/...`) while the admin pastes the Cloudinary video URL directly inside `/admin`.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Render one prominent `16:9` **Featured Video** section (`id="video"`) on `/` between `ProjectHubSection` and `TeamShowcaseSection`.
- Replicate Apple's smooth inline `<video>` presentation:
  - True HTML5 `<video>` with `muted`, `playsInline`, and `preload="none"` (no eager download on initial page load).
  - Automatic Cloudinary **start-frame poster** (`.jpg` derived from frame `0` via `so_0,f_auto,q_auto`) displayed underneath the video so visitors never see a black box or spinner flash while loading.
  - **Viewport-driven lazy loading & playback** via `IntersectionObserver`: attach video `src` when approaching the viewport (`rootMargin: "300px 0px"`), autoplay silently when `>= 45%` visible, and pause automatically when scrolled out of view.
  - Respect `prefers-reduced-motion: reduce`: do not autoplay; display the crisp start-frame poster with an explicit Play button.
  - Minimal Apple-style floating circular controls (`>= 44×44px` touch targets, frosted dark glass, keyboard-accessible) at the bottom-right corner: **Mute / Unmute** (`VolumeX` / `Volume2`) and **Play / Pause / Replay** (`Play` / `Pause` / `RotateCcw`).
  - Support both **Loop mode** (default `true`) and **Play-once & hold end-frame** mode (`featuredVideoLoop: false`, switching the button to Replay when ended).
- Provide complete self-service management inside `/admin` → **แก้ไขข้อความหน้าเว็บ (`SettingsManager`)**: enable/disable toggle, Cloudinary video URL input with validation + live preview, loop toggle, eyebrow, title, and caption.
- Auto-hide cleanly on `/` (and omit the `#video` link in `Navbar`) whenever `featuredVideoEnabled` is `false` or `featuredVideoUrl` is empty/invalid.
- Remain compatible with Stage 2 on-prem Docker by also accepting safe local `/videos/...` and `/api/uploads/...` `.mp4`/`.webm` paths in URL validation alongside `https://res.cloudinary.com/...` *(validation-only in Stage 1; Range-capable local video file streaming is deferred to Stage 2 Docker)*.

### Non-Goals
- Uploading video files through `/api/admin/*` routes (Vercel serverless request bodies cap at 4.5 MB, and Cloudinary's Media Library already gives the admin a simple web uploader).
- Multi-video playlists or adding video support inside `TeamShowcaseSection` items (Approach 2/3 — out of scope for this change).
- YouTube / Vimeo `<iframe>` embedding.
- Creating a new database table (extending the singleton `SiteSetting` model keeps the schema simple and additive).
- Local filesystem video streaming / HTTP `206 Partial Content` Range route for Stage 2 Docker (deferred until Stage 2).

### Anti-Goals
- Autoplaying video with sound enabled (blocked by browsers and disruptive in office environments).
- Downloading video bytes during initial above-the-fold page load before scrolling near the video section.
- Showing an empty placeholder box or broken video frame on `/` when no video URL is configured.
- Loosening CSP with wildcard `https:` rules in `media-src` or `img-src`.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| --- | --- | --- | --- |
| **Approach 1: Dedicated Widescreen Featured Video Section (`SiteSetting`)** | Single `16:9` Apple-style inline video section between Project Hub and Team Showcase, managed in `/admin` Settings | High visual impact, clean additive schema (no new table), fastest to build and maintain; limited to 1 active flagship video at a time | **Selected by user** |
| **Approach 2: Mixed Photo/Video items in `TeamShowcaseSection`** | Allow each 50/50 showcase card to be either an uploaded image or a Cloudinary video | Supports multiple videos mixed with photos, but smaller half-width frame and requires extending `ShowcaseItem` CRUD + reorder UI | Not selected |
| **Approach 3: Both Approach 1 + Approach 2** | Shared `AppleInlineVideo` component in both a dedicated flagship section and `TeamShowcaseSection` | Maximum flexibility, larger DB/admin UI surface area than needed right now | Not selected |

---

## 4. UI/UX Design Brief & Layout

### 4-Line Design Brief
1. **Direction:** Editorial Light Lavender & Dark Cinema Frame — harmonizes with the portal's existing `#FAF9FB` / `#F7EDFC` / `#2A222B` / `#8A45A3` palette while framing motion content inside an Apple-inspired dark glass bezel.
2. **Palette Tokens:** Uses `.portal-theme` tokens (`--portal-bg: #faf9fb`, `--portal-surface: #ffffff`, `--portal-border: #e5e1e5`, `--portal-ink: #2a222b`, `--portal-ink-muted: #5e5560`, `--portal-accent: #8a45a3`), plus dark stage frame `#1A151B` and frosted circular controls (`bg-[#2A222B]/72 border-white/20 text-white backdrop-blur-md hover:bg-[#2A222B]/90`).
3. **Typography Pairing:** `Noto Serif Thai` (`font-serif`, `line-height: 1.32`, `letter-spacing: 0`) for section heading; `Space Grotesk` (`font-display`) for uppercase eyebrow; `IBM Plex Sans Thai` (`font-sans`, `line-height: 1.65`) for Thai caption and button labels.
4. **Signature Layout Detail:** Contained pure-white rounded-XL stage (`max-w-[1360px] rounded-[28px] sm:rounded-[36px] border border-[#E5E1E5]/70`) framing a full-bleed `16:9` dark cinema viewport (`rounded-[20px] sm:rounded-[24px]`) with bottom-right floating 44px circular glass controls and a subtle top-left muted-playback badge (`ปิดเสียงอยู่` / `กำลังเล่น`) that fades softly during playback.

### Visual Layout Sketch
```text
┌─────────────────────────────────────────────────────────────────┐
│  Navbar (#top | #projects | #video [if active] | #showcase | #tools) │
├─────────────────────────────────────────────────────────────────┤
│  HeroSection (Lavender Card)                                    │
│  ProjectHubSection (#projects)                                  │
├─────────────────────────────────────────────────────────────────┤
│  FeaturedVideoSection (#video) — shown only when enabled + URL  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │            FEATURED MOTION (eyebrow, optional)            │  │
│  │              หัวข้อวิดีโอหลัก (title, optional)             │  │
│  │           คำอธิบายสั้น ๆ (caption, optional)               │  │
│  │                                                           │  │
│  │   ┌───────────────────────────────────────────────────┐   │  │
│  │   │ [🔇 แตะเปิดเสียง]                                  │   │  │
│  │   │                                                   │   │  │
│  │   │       16:9 Apple-style <video> over poster        │   │  │
│  │   │                                                   │   │  │
│  │   │                                   [ 🔇 ]  [ ⏸ ]  │   │  │
│  │   └───────────────────────────────────────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│  TeamShowcaseSection (#showcase)                                │
│  ToolsMarqueeSection (#tools)                                   │
│  Footer                                                         │
└─────────────────────────────────────────────────────────────────┘
```

### Interactive States (All 8 Handled)
- **Default:** Displays Cloudinary frame-0 poster immediately inside `aspect-video` container; fades `<video>` smoothly to `opacity-100` on `onLoadedData` / `onCanPlay` once playing.
- **Loading / Buffering:** Poster stays visible underneath with a subtle spinner inside the circular Play/Pause control (`aria-busy="true"`), zero layout shift.
- **Playing (Muted / Unmuted):** Autoplays muted when `>= 45%` visible; user clicks Mute/Unmute button (`44×44px`) to toggle audio (`video.muted = !muted`), or Play/Pause button to manually pause/resume (manual pause is respected so scrolling slightly won't fight the user).
- **Hover / Focus-Visible / Active:** Glass buttons brighten on hover, scale `0.95` on active press, and show a high-contrast `#DFC4EB` `:focus-visible` outline (`>= 3:1` contrast).
- **Disabled:** Playback controls become disabled only while in unrecoverable load error (replaced by explicit retry CTA).
- **Empty (Portal):** Entire `FeaturedVideoSection` returns `null` when disabled or URL is empty.
- **Empty (Admin):** Shows an inline 3-step guide explaining how to upload to Cloudinary Media Library and copy the URL.
- **Error:** On `<video onError>`, shows a clean dark overlay with Thai recovery message ("ไม่สามารถโหลดวิดีโอจากลิงก์นี้ได้ในขณะนี้") and a **ลองโหลดใหม่** button that resets the error state and reloads the source.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Disables scroll autoplay; displays poster frame + centered/bottom-right Play button so playback only starts on explicit user click.

---

## 5. Technical Architecture & Constraints

### 5.1 Database Schema (`prisma/schema.prisma`)
Extend `SiteSetting` with 6 additive columns (all with safe defaults so `prisma db push` migrates live Neon Postgres cleanly without data loss):

```prisma
featuredVideoEnabled Boolean  @default(false)
featuredVideoUrl     String   @default("")
featuredVideoEyebrow String   @default("FEATURED MOTION")
featuredVideoTitle   String   @default("")
featuredVideoCaption String   @default("")
featuredVideoLoop    Boolean  @default(true)
```

Keep default constants and mappers synchronized across:
- `prisma/seed.ts`
- `src/lib/portal-data.ts` (`PortalSiteSetting`, `DEFAULT_PORTAL_SITE_SETTING`, `getPortalData`)
- `src/app/api/admin/settings/route.ts` (`DEFAULT_SITE_SETTING`)
- `src/app/admin/page.tsx` (`initialSettings`)
- `src/components/admin/helpers.ts` (`SiteSettingDto`, `DEFAULT_SITE_SETTINGS`)

### 5.2 Cloudinary Video URL Validation & Helper (`src/lib/media/cloudinary-video.ts`)
Create a dedicated pure module tested with unit tests:
- **`isAllowedFeaturedVideoUrl(raw: string): boolean`** (used by `featuredVideoUrlSchema` in `src/lib/security/validation.ts`):
  - Empty string `""` is valid (represents no video configured).
  - Rejects ASCII control characters (`[\u0000-\u001f\u007f]`), `javascript:`, `data:`, `blob:`, protocol-relative `//`, and non-HTTPS remote URLs.
  - Accepts **Cloudinary video URLs**: `https://res.cloudinary.com/<cloud_name>/video/upload/...` (with optional query params such as Cloudinary's `?_a=...` analytics tag).
  - Accepts **local Stage-2 Docker video paths** *(builder call: validation-only now; Range-capable streaming deferred to Stage 2)*: single-slash relative paths starting with `/videos/` or `/api/uploads/` (matching `LocalStorageAdapter`'s URL prefix) ending in `.mp4` or `.webm` (no `..` traversal, no `//`, no `/\`).
  - Also rejects saving `featuredVideoEnabled: true` only? **Decision:** Allow toggling `featuredVideoEnabled` independently even when URL is empty (so admin can save draft text first); the public portal safely hides the section unless `featuredVideoEnabled && isAllowedFeaturedVideoUrl(url) && url.length > 0`, and Admin displays a clear amber hint if enabled without a URL.
- **`buildCloudinaryPlaybackUrl(rawUrl: string): string`**:
  - For unsigned Cloudinary `/video/upload/` URLs (no `/s--...--/` signature segment): strips non-essential tracking query params (`_a`), ensures `f_auto,q_auto` delivery transformation is present (without duplicating existing `f_` or `q_` transforms in the first transformation segment), and converts `.mov` extension to `.mp4` so Windows/Chrome browsers decode it reliably.
  - For signed Cloudinary URLs (`s--...--`) or local `/videos/...` / `/api/uploads/...` paths: returns the validated URL unchanged so signatures never break.
- **`buildCloudinaryPosterUrl(rawUrl: string): string | undefined`**:
  - For unsigned Cloudinary `/video/upload/` URLs (no `s--`): injects `so_0,f_auto,q_auto` after `/video/upload/`, strips query params, and replaces the video extension (`.mp4`, `.mov`, `.webm`, `.m4v`, `.ogv`) with `.jpg` (or appends `.jpg` if extensionless) to retrieve frame 0 as a lightweight JPEG poster.
  - For signed Cloudinary URLs or local paths: returns `undefined` (gracefully falls back to dark bezel without poster).

### 5.3 Content Security Policy (`next.config.ts`)
Update `cspDirectives` cleanly with narrow allowlists only:
- `img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://res.cloudinary.com`
- `media-src 'self' https://res.cloudinary.com`

*(No wildcard `https:` added; all other directives stay strict.)*

### 5.4 Admin Backoffice (`src/components/admin/SettingsManager.tsx`)
Add a dedicated **"วิดีโอหลักหน้าเว็บ (Featured Video — Cloudinary)"** card section inside `SettingsManager` (matching the existing `Announcement` card pattern with a header toggle checkbox):
- Toggle checkbox: **เปิดแสดงโซนวิดีโอบนหน้าแรก** (`featuredVideoEnabled`)
- Toggle checkbox: **เล่นวนซ้ำอัตโนมัติ (Loop)** (`featuredVideoLoop`) — when unchecked, plays once and holds final frame with Replay button
- Input: **ลิงก์วิดีโอจาก Cloudinary** (`featuredVideoUrl`) with placeholder `https://res.cloudinary.com/<cloud-name>/video/upload/.../clip.mp4` and inline validation feedback
- Collapsible/inline 3-step Thai helper guide for uploading to Cloudinary & copying the URL
- Live compact `16:9` muted preview card inside Admin whenever a valid video URL is entered (so admin can immediately confirm the video and auto-poster load before clicking Save)
- Optional text fields: Eyebrow (`featuredVideoEyebrow`), Title (`featuredVideoTitle`, max 120 chars), Caption (`featuredVideoCaption`, max 400 chars)

### 5.5 Public Portal Integration
- Mount `FeaturedVideoSection` in `src/app/page.tsx` between `ProjectHubSection` and `TeamShowcaseSection`.
- Pass `showVideoNav={hasFeaturedVideo}` to `Navbar` so `#video` ("วิดีโอ") appears in desktop/mobile anchor nav only when the section is actually rendered.
- `FeaturedVideoSection` uses `ScrollReveal` for subtle entrance consistent with `ProjectHubSection` and `TeamShowcaseSection`.

---

## 6. Deployment & Verification Plan (High-Level)
- Add unit tests covering:
  - `cloudinary-video.ts` (valid/invalid URLs, `?_a=...` query handling, signed vs unsigned URL optimization, `.mov` → `.mp4`, poster `.jpg` generation, local `/videos/` and `/api/uploads/` paths, XSS/traversal rejection)
  - `updateSettingsSchema` with the new featured video fields
  - `FeaturedVideoSection` rendering rules (auto-hide when disabled or empty URL, controls & accessibility attributes)
- Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
- **Visual verification (`1440px` & `375px`):** Verify active video rendering, start-frame poster, scroll-triggered muted autoplay, mute/unmute & play/pause/replay controls, `prefers-reduced-motion`, and error fallback locally against a sample video before production rollout (so no temporary test clip is exposed to live internal users).
- **Safe production rollout sequence *(builder call)*:**
  1. Run `npm run db:push` against live Neon Postgres (`commucenter-db`) **strictly before** pushing code to `main` (because `prisma.siteSetting.findUnique` queries the 6 new columns immediately once Vercel deploys).
  2. Commit and push to `origin/main` so Vercel auto-deploys cleanly.
  3. Smoke-test live `/` (ships **hidden by default** until the user pastes their real Cloudinary URL in `/admin`) and live `/admin` (verify the new Featured Video settings card saves cleanly). If the user supplies a real Cloudinary URL during rollout, enable and verify it live on `/`.

---

## 7. Left to the Builder
- Exact Tailwind spacing/shadow refinements inside the white stage card and dark bezel while honoring the `8px` spacing scale and `>= 44×44px` control target minimum.
- Exact `IntersectionObserver` threshold array details (as long as preload triggers ~300px before entry, autoplay starts when `>= 45%` visible, and pauses cleanly on exit).
- Internal React state decomposition inside `FeaturedVideoSection.tsx`.
