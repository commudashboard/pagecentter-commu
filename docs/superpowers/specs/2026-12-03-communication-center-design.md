# Design Specification: Communication_center

- **Date:** 2026-12-03
- **Workspace:** `d:\commucenter`
- **Status:** Ready for User Approval (Passed Independent Builder Review)
- **Linear Workspace / Team:** `itthi` / `Itthi` (`ITT`)
- **Notion Workspace:** `พื้นที่ของ Dashboard Commu`

---

## 1. Intent & Why

The team needs a central internal web portal — **`Communication_center`** — that acts as the main entry point linking staff to the team's web projects while presenting the team's identity and accomplishments with a modern, high-energy communication-hub feel.

Rather than editing source code every time a new team photo is ready, a link URL changes, or an announcement needs updating, the portal includes a **security-hardened Admin Backoffice** (`/admin`) with dedicated Admin Login (`/admin/login`) so authorized administrators can manage showcase images, project links, and core page copy easily.

The app will be deployed to **Vercel** first for rapid testing and preview, and once stable, packaged into **Docker** (`Dockerfile` + `docker-compose.yml`) to run reliably inside the office internal network with zero external cloud dependency.

To prevent AI scope creep and code regressions, development will be governed by **Linear** (ordered workflow issues), **Notion** (design spec, execution plans, and AI work logs), and a **3-role AI workflow** (Architect/Scope Controller, Builder, and Independent Reviewer/Security Auditor).

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Communication Center Public Portal (`/`):**
   - Visual atmosphere of a modern communication hub with an animated ambient background and interactive micro-effects.
   - Scroll-triggered text pop-up animations and a **Team Showcase Gallery** where photos animate smoothly into view alternating from the **left** and **right** in sequence.
   - Smooth 60fps animation performance using GPU-composited properties (**`transform`** and **`opacity`**) only, plus `prefers-reduced-motion` support.
   - Project navigation hub pre-seeded with:
     1. **ตาราง OT ประจำเดือน** (Monthly OT Schedule)
     2. **แจ้งปัญหาอุปกรณ์ Conference** (Conference Equipment Issue Reporting)
   - Pre-seeded with clean placeholder showcase entries so the portal and its alternating gallery animations are usable immediately before real team photos are uploaded.
2. **Secure Admin Backoffice (`/admin/login`, `/admin`):**
   - Public homepage (`/`) requires **no login** (open to office staff).
   - Admin routes (`/admin/**` and all mutation API endpoints) require authenticated Admin session.
   - Easy CRUD management for:
     - **Team Showcase Photos:** upload new images, edit title/caption/tag, reorder, show/hide, delete.
     - **Project Links:** add/edit/delete/reorder/show/hide portal cards (title, description, URL, icon, badge, open-in-new-tab).
     - **Basic Site Content:** edit hero badge, headline, subtitle, announcement banner, section titles/subtitles, and footer text.
     - **Account Security:** change Admin password (with current password verification) and sign out.
3. **Production-Grade Security:**
   - Strong password hashing (`crypto.scrypt` with per-user random salt and `crypto.timingSafeEqual`, or `bcryptjs` cost ≥ 12 — zero native-binary portability risk).
   - DB-backed opaque session tokens (`HttpOnly`, `Secure` in HTTPS/prod, `SameSite=Lax`, hashed with SHA-256 in DB, explicit expiry + instant revocation on logout/password change).
   - Brute-force login rate limiting persisted in PostgreSQL (works consistently on both Vercel Serverless and Docker).
   - CSRF protection via Origin/Host verification on state-changing requests.
   - Strict image upload validation: MIME allowlist (`image/jpeg`, `image/png`, `image/webp` — **no SVG** to prevent stored XSS), **magic-byte signature inspection**, max **4 MB** file size *(engineering call: fits comfortably under Vercel Serverless's 4.5 MB request body limit while keeping one unified server-side validation pipeline across Vercel and Docker)*, UUID-generated storage keys (ignoring untrusted client filenames), and `X-Content-Type-Options: nosniff`.
   - Strict input validation with `zod`, URL scheme validation (`http://`, `https://`, or safe relative `/` only — blocking `javascript:` XSS), Prisma parameterized queries, and hardened HTTP security headers.
   - Zero hardcoded credentials — initial admin account seeded strictly from environment variables (`ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD`).
4. **Staged Vercel → Docker Portability (Clean Slate on Docker):**
   - **Stage 1 (Vercel Preview First):** Build the complete application with a pluggable `StorageAdapter` (`vercel-blob` + `local`), verify locally, and deploy live to **Vercel** so the user can share the preview link with the team and stabilize the codebase.
   - **Stage 2 (Internal Office Docker — Gated after Vercel Stabilization):** Once the user confirms the code is stable on Vercel, package `Dockerfile` (`output: "standalone"`) + `docker-compose.yml` (`app` + `postgres:16-alpine` + persistent upload volume) and verify locally in Docker. Docker starts from a **clean slate** (fresh seeded placeholders; real photos & links entered on-prem — no cloud-to-on-prem migration script required).
   - Zero application code rewrites between Stage 1 and Stage 2 — only environment variables switch (`STORAGE_DRIVER=local` + local `DATABASE_URL`).
   - Beginner-friendly PostgreSQL developer experience (since the user is accustomed to MongoDB): clean npm scripts (`db:push`, `db:seed`, `db:studio`) and concise Thai operational docs.
5. **AI Governance via Linear & Notion:**
   - **Linear** (`itthi / ITT`) is the single source of truth for ordered issues and task status.
   - **Notion** (`พื้นที่ของ Dashboard Commu`) holds the Project Hub, Design Spec, Implementation Plan, Deployment Runbook, and an **AI Execution Log** database.
   - Every task passes an independent **Reviewer & Security Auditor** subagent before closing.

### Non-Goals (Out of Scope for v1)
- Building the internal OT Schedule system or Conference Equipment Issue Reporting system themselves (this portal links out to them).
- Public staff login, self-registration, multi-role RBAC (Viewer/Editor/Superadmin), or corporate SSO/LDAP/Active Directory integration.
- Live data fetching / WebSockets / real-time status widgets from external project backends.
- Multi-language switcher (UI is Thai-primary with `Communication_center` branding).
- Video uploads, rich WYSIWYG blog posts, or image cropping/editing studio inside Admin.
- Automated cloud-to-on-prem data/photo migration tooling (confirmed by user: Docker office deployment starts from a **Clean Slate**).

### Anti-Goals (Failure Modes to Avoid)
- **Laggy animations:** Animating layout properties (`top`, `left`, `width`, `height`, `margin`) or heavy CPU canvas loops that cause frame drops on standard office laptops.
- **Weak Admin security:** Hardcoded credentials, trusting file extensions/MIME headers without magic-byte verification, allowing SVG uploads, or leaving admin mutation APIs unprotected.
- **Cloud lock-in:** Hardcoding Vercel Blob or cloud-only assumptions so moving to internal office Docker requires refactoring auth, database, or uploads.
- **AI scope creep:** Adding unrequested widgets, dashboards, or refactors outside the approved Linear issue criteria.

---

## 3. Constraints

- **Local Machine:** Windows, Node `v24.19.0`, npm `11.17.0`, Git `2.55`, Docker `29.9.3`.
- **Repository:** `d:\commucenter` (currently empty; will be initialized as a Git repo).
- **Vercel Serverless Constraint:** Vercel's filesystem is ephemeral/read-only at runtime. SQLite and local disk uploads will not persist across deployments/invocations on Vercel. Therefore, v1 uses **PostgreSQL** + a **Pluggable Storage Adapter** (`vercel-blob` on Vercel, `local` volume on Docker/local dev).
- **On-Premise Docker Constraint:** When deployed inside the office network via Docker Compose, the system must operate completely self-contained (app container + PostgreSQL container + persistent local disk volume for uploaded images) without needing external cloud APIs or external font CDNs if offline (fonts bundled via `next/font/google` at build time).
- **User Familiarity:** The user normally works with MongoDB and is less familiar with PostgreSQL, so schema management, seeding, backups, and GUI inspection (`prisma studio`) must be simple and documented clearly in Thai.

---

## 4. Approaches Considered & Chosen Direction

Three approaches were evaluated before selecting the architecture:

1. **Approach 1 — Next.js (TypeScript) Full-Stack + PostgreSQL (Prisma) + Pluggable Storage Adapter *(CHOSEN by User)***
   - *How:* Single TypeScript codebase using Next.js App Router, Tailwind CSS, Framer Motion, Prisma ORM + PostgreSQL, custom hardened Admin session auth, and a `STORAGE_DRIVER` abstraction (`local` vs `vercel-blob`).
   - *Trade-offs:* Requires connecting a cloud PostgreSQL instance (e.g. Neon free tier) + Vercel Blob during the Vercel testing phase; pays off with 100% native Vercel support, zero-rewrite Docker standalone packaging, single-language type safety, and rock-solid relational stability.
2. **Approach 2 — Separate Frontend (React + Vite) + Backend API (Fastify / Go)**
   - *Trade-offs:* Good if evolving into a shared multi-app microservice hub, but complicates Vercel deployment (separate backend hosting, cross-origin cookies/CORS) and doubles codebase/container maintenance for an initial portal + CMS.
3. **Approach 3 — Next.js + Supabase (Auth + DB + Storage)**
   - *Trade-offs:* Fastest Vercel prototype, but tightly couples auth and storage to Supabase; self-hosting the full Supabase stack inside office Docker is heavy, and removing Supabase later requires rewriting auth and uploads.

**Why Approach 1 won:** Best balance of native Vercel readiness, effortless self-contained Docker packaging for internal office use, strong end-to-end TypeScript safety, high-FPS animation control, and straightforward custom security without vendor lock-in.

---

## 5. System & UX Design

### 5.1 Tech Stack (User Confirmed + Proposed Details)
- **Framework & Language:** Next.js (App Router) + React + TypeScript *(User confirmed Approach 1)*.
- **Styling & Motion:** Tailwind CSS + Framer Motion *(Proposed default — ideal for scroll-triggered `transform`/`opacity` choreography and `prefers-reduced-motion`)*.
- **Database & ORM:** PostgreSQL 16 + Prisma ORM *(User confirmed PostgreSQL for stability)*.
- **Validation:** `zod` for all API request bodies, query params, and env configuration *(Proposed default)*.
- **Typography:** Thai-first clean geometric font (`IBM Plex Sans Thai` or `Prompt`) paired with technical display font (`Space Grotesk`) loaded via `next/font/google` (self-hosted automatically in the Next.js build so Docker on-prem works offline) *(Proposed default)*.

### 5.2 Visual Direction & Public Portal Layout (`/`) *(Proposed Defaults — adjustable by user)*
- **Theme:** **Modern Dark Communication Command Hub** — deep midnight navy/slate canvas (`#060b16` to `#0c1426`) with crisp cyan/blue signal accents, subtle glowing grid/orbital rings, glassmorphic project cards, and clean high-contrast Thai typography.
- **Admin UI Theme:** Clean, crisp, high-legibility dashboard UI (light or balanced slate) optimized for quick editing and image management.
- **Public Page Sections (Top to Bottom):**
  1. **Sticky Glass Header:** `Communication_center` brand mark with subtle live-pulse dot, anchor links (`หน้าแรก`, `ระบบงาน`, `ผลงานทีม`), and a discreet Admin shortcut (`/admin`).
  2. **Hero Section with Animated Background:**
     - Layered ambient communication-hub visuals: soft drifting radial gradients, subtle SVG signal wave paths / orbital pulse rings animated exclusively with CSS/Framer Motion `transform` and `opacity` (lightweight, GPU-composited, auto-paused/reduced when `prefers-reduced-motion` is enabled).
     - Optional editable Announcement Pill (controlled from Admin).
     - Main Headline, Subtitle, and primary CTA button scrolling smoothly to the Project Hub.
  3. **Project Portal Grid (`ระบบงานและลิงก์เชื่อมต่อ`):**
     - Scroll-triggered pop-up section title (`opacity: 0 -> 1`, `translateY(24px -> 0)`).
     - Responsive card grid displaying all visible `ProjectLink` items sorted by `sortOrder`.
     - Seeded with:
       - **1. ตาราง OT ประจำเดือน** (placeholder URL `#ot-schedule` or configurable placeholder URL with clear "รอตั้งค่าลิงก์ในหน้า Admin" note until updated)
       - **2. แจ้งปัญหาอุปกรณ์ Conference** (placeholder URL editable in Admin)
     - Interactive hover effect using `transform` (`translateY(-4px) scale(1.01)`) + `opacity` glow border.
  4. **Team Showcase Gallery (`ผลงานของทีม`):**
     - Scroll-triggered pop-up section heading.
     - Alternating two-column feature rows on desktop (stacked smoothly on mobile):
       - **Odd items (1, 3, 5...):** Image card slides in from the **Left** (`translateX(-60px) -> 0`, `opacity: 0 -> 1`); accompanying title/caption/category fades up slightly staggered from the right.
       - **Even items (2, 4, 6...):** Image card slides in from the **Right** (`translateX(60px) -> 0`, `opacity: 0 -> 1`); accompanying title/caption fades up slightly staggered from the left.
     - Each row triggers sequentially as the user scrolls (`whileInView`, `viewport={{ once: true, amount: 0.2 }}`).
     - Pre-seeded with 3 clean built-in SVG/graphic placeholder showcase cards so the alternating left/right experience is immediately testable before the user uploads real team photos.
  5. **Footer:** Editable organization/team footer text and subtle link to Admin Login (`/admin/login`).

### 5.3 Admin Backoffice (`/admin/login` & `/admin`)
- **`/admin/login`:**
  - Username + Password form.
  - Generic authentication error message (never leaks whether username or password failed).
  - Rate-limited (e.g., max 5 failed attempts per 15 minutes per IP/username key → temporary lockout with clear countdown/message).
  - Redirects to `/admin` if already authenticated.
- **`/admin` (Protected Server-Side + API Middleware):**
  - **Tab 1 — จัดการรูปผลงานทีม (Team Showcase Gallery):**
    - Upload new photo (`JPG`, `PNG`, `WebP`, max `4MB`) with Title, Caption, Category tag, Visibility toggle.
    - Inline edit of Title/Caption/Category/Visibility.
    - Reorder items (Move Up / Move Down — determines alternating Left/Right sequence).
    - Delete item (removes both database record and underlying file via `StorageAdapter.delete`).
  - **Tab 2 — จัดการลิงก์โปรเจกต์ (Project Links):**
    - Add new link card, edit Title/Description/URL/Icon/Badge/Open-in-new-tab/Visibility, reorder up/down, delete.
  - **Tab 3 — แก้ไขข้อความหน้าเว็บ (Site Settings):**
    - Edit Hero badge, headline, subtitle, announcement text & visibility toggle, Projects section heading/subtitle, Gallery section heading/subtitle, and Footer text.
    - Quick "ดูหน้าเว็บจริง" button opening `/` in a new tab.
  - **Tab 4 — ความปลอดภัยบัญชี (Account Security):**
    - Change password (requires current password + minimum strength validation ≥ 10 chars; invalidates all other active sessions on success).
    - Sign Out button (deletes current session from DB + clears cookie).

### 5.4 Data Model (PostgreSQL via Prisma)
- **`AdminUser`:** `id` (cuid), `username` (unique), `passwordHash`, `createdAt`, `updatedAt`
- **`AdminSession`:** `id` (cuid), `tokenHash` (unique SHA-256), `userId` (FK → `AdminUser` cascade), `expiresAt`, `ipAddress`, `userAgent`, `createdAt`
- **`LoginRateLimit`:** `id` (cuid), `key` (unique, e.g. `ip:<ip>` / `user:<username>`), `attempts`, `windowStart`, `lockedUntil`, `updatedAt`
- **`SiteSetting`:** `id` (fixed `"default"`), `siteTitle`, `heroBadge`, `heroHeadline`, `heroSubtitle`, `announcementText`, `announcementVisible`, `projectsTitle`, `projectsSubtitle`, `galleryTitle`, `gallerySubtitle`, `footerText`, `updatedAt`
- **`ProjectLink`:** `id` (cuid), `title`, `description`, `url`, `iconKey`, `badgeText`, `sortOrder`, `isVisible`, `openInNewTab`, `createdAt`, `updatedAt`
- **`ShowcaseItem`:** `id` (cuid), `title`, `caption`, `category`, `imageUrl`, `storageKey` (nullable for built-in static placeholders), `sortOrder`, `isVisible`, `createdAt`, `updatedAt`

### 5.5 Pluggable Storage Adapter (`src/lib/storage/`)
- Unified interface:
  - `upload(buffer: Buffer, options: { mimeType: string; ext: string }): Promise<{ url: string; storageKey: string }>`
  - `delete(storageKey: string): Promise<void>`
- **`STORAGE_DRIVER=local` (Default for Local Dev & Office Docker):**
  - Writes validated files to `LOCAL_UPLOAD_DIR` (e.g., `./uploads` locally, `/app/uploads` mounted as Docker named volume).
  - Returns URL `/api/uploads/<uuid>.<ext>`.
  - `GET /api/uploads/[filename]` strictly validates filename against `^[a-f0-9-]{36}\.(jpg|png|webp)$` (zero path traversal), sets `Content-Type` from extension allowlist, sets `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=31536000, immutable`.
- **`STORAGE_DRIVER=vercel-blob` (For Vercel Cloud Testing):**
  - Uses `@vercel/blob` (`put` / `del`) with `BLOB_READ_WRITE_TOKEN`.
  - Returns blob URL and stores URL/pathname as `storageKey`.
- **Upload Validation Pipeline (Shared before any driver runs):**
  1. Verify Admin session & CSRF Origin check.
  2. Enforce max size (`4 * 1024 * 1024` bytes — compatible with Vercel Serverless 4.5 MB payload limit including `multipart/form-data` overhead).
  3. Inspect binary **magic bytes** (`FF D8 FF` for JPEG, `89 50 4E 47 0D 0A 1A 0A` for PNG, `52 49 46 46 ... 57 45 42 50` for WebP) — reject everything else (including SVG, HTML, scripts, spoofed extensions).
  4. Generate random `crypto.randomUUID()` filename.

### 5.6 Security Architecture
- **Session Auth:**
  - `POST /api/auth/login` verifies rate limit → looks up `AdminUser` → verifies password with constant-time check (always runs dummy hash check on unknown user to prevent timing enumeration) → creates `AdminSession` (32 random bytes, stored as SHA-256 hash, TTL 12 hours, sliding refresh optional) → sets cookie `cc_admin_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `NODE_ENV === "production"` and HTTPS, configurable via `COOKIE_SECURE` env flag so internal HTTP-only Docker LAN works safely when documented, while defaulting `true` on Vercel/HTTPS!).
  - **Important On-Prem LAN Note:** Internal office Docker deployments sometimes run on `http://192.168.x.x:3000` without TLS before a reverse proxy is added. If `Secure: true` is hardcoded without an env override, Admin login cookies won't stick over plain LAN HTTP! Therefore we include an explicit `COOKIE_SECURE` env flag (default `true` in production, overridable to `false` **only** if explicitly set for non-TLS internal LAN testing, with a clear warning in docs to put HTTPS reverse proxy in front).
- **CSRF Protection:** All non-GET `/api/**` routes verify `Origin` / `Referer` host matches `Host` / `APP_ORIGIN`.
- **Security Headers (`next.config.ts`):** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and a clean `Content-Security-Policy` compatible with Next.js + Vercel Blob/local images.
- **Health Endpoint:** `GET /api/health` checks DB connectivity and returns minimal status `{ status: "ok" }` (no stack traces or internal details) for Docker `HEALTHCHECK`.

### 5.7 Deployment Architecture (Staged: Vercel First → Team Review Gate → Clean-Slate Docker)
- **Stage 1 — Live Vercel Preview (Active Milestone Gate):**
  - **External Prerequisites (provided by user before Vercel deployment step):** Git remote repository (e.g., GitHub), Vercel project, Cloud PostgreSQL `DATABASE_URL` (e.g., Neon free tier), and Vercel Blob store (`BLOB_READ_WRITE_TOKEN`), plus `ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD`, `APP_ORIGIN`.
  - Run `npx prisma db push && npm run db:seed` against the cloud PostgreSQL database.
  - Deploy live to Vercel and run smoke verification (`/`, `/admin/login`, `/admin`, image upload/delete, link edit) so the user can share the live URL with the team.
- **Stabilization Gate (User Sign-Off):**
  - Pause Docker packaging until the user gathers team feedback on Vercel and confirms the codebase is stable (`code นิ่ง`).
- **Stage 2 — Docker Office Production (Clean Slate, Post-Stabilization):**
  - Next.js `output: "standalone"` in `next.config.ts`.
  - Multi-stage `Dockerfile` running as non-root `nextjs` user.
  - `docker-compose.yml` running:
    - `db` (`postgres:16-alpine`) with persistent volume `pg_data` & healthcheck.
    - `app` (`Communication_center`) with `STORAGE_DRIVER=local`, `LOCAL_UPLOAD_DIR=/app/uploads`, persistent volume `uploads_data`, `depends_on: db (service_healthy)`, healthcheck on `/api/health`.
  - Starts from a **clean slate** (startup helper runs `prisma db push` + idempotent `seed` only when empty; no Vercel Blob migration script).
  - Concise Thai Runbook in Notion + `README.md` covering `docker compose up -d`, backup (`pg_dump` + volume backup), and `npm run db:studio`.

### 5.8 AI Governance, Linear & Notion Workflow
- **Linear (`itthi` / Team `Itthi`, key `ITT`):**
  - Create Linear Project: **`Communication_center`**.
  - Ordered Issues separated cleanly by stage:
    - **Stage 1 (Build & Vercel Live Preview):**
      1. Project Foundation, Git Init, Security Headers & Prisma Schema
      2. Hardened Admin Authentication, DB Sessions, Rate Limiting & CSRF
      3. Pluggable Storage Adapter (`local` + `vercel-blob`) & Admin CRUD APIs
      4. Admin Backoffice UI (`/admin/login` & `/admin`)
      5. `Communication_center` Public Portal & GPU-Composited Animations (`transform`/`opacity`)
      6. Local Verification & Live Vercel Preview Deployment + Smoke Test
    - **Gate:** Team Preview Feedback & Code Stabilization (User Sign-Off)
    - **Stage 2 (Internal Office Docker — Clean Slate):**
      7. Docker Packaging (`Dockerfile`, `docker-compose.yml`), Clean-Slate Startup & Office Runbook Verification
  - Status updates tracked strictly as each issue starts (`In Progress`), enters review, and finishes (`Done`).
- **Notion (`พื้นที่ของ Dashboard Commu`):**
  - Create Project Home: **`Communication_center`** (linking directly to the Linear Project — avoiding duplicate task trackers).
  - Child docs / sections: Design Specification summary, Implementation Plan, Vercel & Docker Deployment Guide.
  - **AI Execution Log Database:** Columns: `Step / Linear ID`, `AI Role`, `Action Summary`, `Files Changed`, `Verification Result`, `Scope Check`, `Date`. Updated after every completed issue so the user has full auditability of what AI did.
- **3-Role AI Execution Protocol:**
  1. **Architect / Scope Controller (Main Coordinator):** Owns spec, Linear issue order, Notion logging, and final gatekeeping. Rejects out-of-scope additions.
  2. **Builder (Implementer Subagent / Execution):** Implements strictly one Linear issue at a time following TDD where appropriate and writing clean, typed code.
  3. **Reviewer & Security Auditor (Independent Subagent):** Runs fresh after every Builder task with two mandatory checklists:
     - *Gate 1 — Scope Audit:* Compares git diff against the Linear issue's acceptance criteria; flags any unrequested features or unintended file edits.
     - *Gate 2 — Quality, Security & Performance:* Confirms `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` pass cleanly; verifies Auth/Upload/CSRF/XSS protections; verifies animations animate only `transform` & `opacity` and respect `prefers-reduced-motion`.

---

## 6. What's Left to the Builder

The builder is free to choose clean, idiomatic details for:
- Exact Next.js 15/16 minor version compatible with Node 24, Prisma, and Framer Motion.
- Icon library (`lucide-react` recommended) and exact SVG artwork for the communication-hub ambient background and initial placeholder showcase cards.
- Exact Framer Motion spring/easing curves and responsive breakpoints (while keeping `transform`/`opacity`-only GPU animations and alternating left/right desktop gallery behavior).
- Internal folder layout inside `src/` and test framework (`vitest` for unit/security/API tests + headless browser verification for UI/animation/admin flows).
- Whether password hashing uses Node built-in `crypto.scrypt` or `bcryptjs` (both are native-addon-free and portable across Windows/Vercel/Alpine Docker).
