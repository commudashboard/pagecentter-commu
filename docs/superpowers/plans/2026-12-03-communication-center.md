# Communication_center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `Communication_center` internal web portal with GPU-composited animations, a security-hardened Admin Backoffice (`/admin`), and pluggable PostgreSQL + image storage for staged deployment to Vercel first and clean-slate on-premise Docker second.

**Architecture:** Single Next.js App Router (TypeScript) full-stack application backed by PostgreSQL via Prisma ORM, custom DB-backed Admin session authentication with rate limiting and CSRF protection, and a `StorageAdapter` interface (`vercel-blob` for Vercel preview, `local` disk volume for dev/Docker). Development is split into **Stage 1** (Tasks 1–6: build + live Vercel preview for team review), a **Stabilization Gate** (user sign-off), and **Stage 2** (Task 7: clean-slate Docker Compose packaging for internal office hosting).

**Tech Stack:** Next.js (App Router, TypeScript), React, Tailwind CSS, Framer Motion, Lucide React, PostgreSQL 16, Prisma ORM, Zod, `@vercel/blob`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-communication-center-design.md`

---

## Global Constraints

- **Workspace & Runtime:** `d:\commucenter`, Windows dev machine with Node `v24.19.0`, npm `11.17.0`, Git `2.55`, Docker `29.9.3`.
- **Upload Security:** Only `image/jpeg`, `image/png`, `image/webp` allowed (**no SVG**); max size **`4 * 1024 * 1024` bytes (4 MB)** to fit under Vercel Serverless's 4.5 MB payload limit; verified via binary **magic bytes** before calling any storage driver; random UUID storage keys; served locally with `X-Content-Type-Options: nosniff`.
- **Auth & Security:** Zero hardcoded credentials (initial Admin seeded strictly from `ADMIN_USERNAME` and `ADMIN_INITIAL_PASSWORD` env vars); native-addon-free password hashing (`crypto.scrypt` + 16-byte salt + `crypto.timingSafeEqual`); DB-backed opaque session token (32 random bytes, SHA-256 hash stored, 12h TTL); `HttpOnly` + `SameSite=Lax` + `COOKIE_SECURE` env override (default `true` in production); PostgreSQL-backed login rate limiting (5 failures / 15 min → 15 min lock); CSRF Origin/Host check on all non-GET API routes; safe URL validation (`http://`, `https://`, or relative `/` only).
- **Animation Performance:** Public portal animations animate strictly GPU-composited properties (**`transform`** and **`opacity`**) and respect `prefers-reduced-motion`; Team Showcase gallery alternates Odd = slide from Left (`-60px → 0`), Even = slide from Right (`+60px → 0`) on scroll (`whileInView`, `once: true`, `amount: 0.2`).
- **Initial Seed Copy (Thai-primary):** Portal brand `Communication_center`; seeded links: (1) `ตาราง OT ประจำเดือน`, (2) `แจ้งปัญหาอุปกรณ์ Conference`; 3 built-in SVG placeholder showcase items.
- **Staged Delivery & Clean Slate:** Stage 1 deploys live to Vercel first; Stage 2 (Docker) is gated until user confirms code stability and starts from a **Clean Slate** (no cloud-to-on-prem migration tooling).
- **Governance:** Every task maps 1-to-1 to a Linear Issue (`Itthi / ITT`), undergoes an independent Reviewer & Security Auditor check before closing, and is logged in Notion's **AI Execution Log**.

## Review Focus

1. **Spoofed or oversized image uploads:** An attacker uploads an `.svg`/HTML payload renamed to `team.jpg` with `Content-Type: image/jpeg`, or a >4 MB file → must be rejected (`400`/`413`) before `StorageAdapter.upload` runs *(pinned in Task 3)*.
2. **XSS via Admin Project Link URLs:** Submitting `javascript:alert(1)` or `data:text/html,...` as a link URL → must be rejected (`400`) by `safeUrlSchema` *(pinned in Task 3)*.
3. **Timing enumeration & session revocation:** Logging in with an unknown username must still run constant-time scrypt verification and return the exact same generic error; changing password must immediately revoke all other active sessions *(pinned in Task 2)*.
4. **CSRF cross-origin mutations & `/api/uploads/[filename]` path traversal:** Mutating `/api/admin/**` with an untrusted `Origin` header must fail (`403`); requesting `/api/uploads/..%2Fpackage.json` or non-UUID names must fail (`400`) *(pinned in Tasks 2 & 3)*.
5. **Empty DB states & GPU-only motion contracts:** Homepage `/` must render cleanly when 0 visible links or 0 visible showcase items exist, and alternating slide helper must assign odd=`left` / even=`right` using only `transform`/`opacity` *(pinned in Task 5)*.

---

## File Structure

- `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.env.example`, `.gitignore` — project tooling, security headers, test runner, env template
- `prisma/schema.prisma`, `prisma/seed.ts` — 6 PostgreSQL models & idempotent seed
- `src/lib/env.ts`, `src/lib/db.ts` — Zod env parser & Prisma singleton
- `src/app/api/health/route.ts` — minimal DB healthcheck endpoint
- `src/lib/auth/password.ts`, `src/lib/auth/session.ts`, `src/lib/auth/rate-limit.ts`, `src/lib/auth/guard.ts` — scrypt hashing, DB sessions, PG rate limiting, route guard
- `src/lib/security/csrf.ts`, `src/lib/security/upload.ts`, `src/lib/security/validation.ts` — Origin check, magic-byte image validator, Zod schemas & URL guard
- `src/lib/storage/types.ts`, `src/lib/storage/local.ts`, `src/lib/storage/vercel-blob.ts`, `src/lib/storage/index.ts` — pluggable storage adapters
- `src/app/api/auth/{login,logout,me,change-password}/route.ts` — Admin Auth endpoints
- `src/app/api/uploads/[filename]/route.ts` — hardened local upload serving route
- `src/app/api/admin/links/{route.ts,[id]/route.ts,reorder/route.ts}` — Project Links CRUD + reorder
- `src/app/api/admin/showcase/{route.ts,[id]/route.ts,reorder/route.ts}` — Showcase Gallery CRUD + upload + reorder
- `src/app/api/admin/settings/route.ts` — Site Settings GET/PATCH
- `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`, `src/components/admin/{LoginForm,AdminDashboard,ShowcaseManager,LinksManager,SettingsManager,SecurityManager}.tsx` — Admin Backoffice UI
- `public/placeholders/showcase-{1,2,3}.svg` — built-in initial placeholder gallery visuals
- `src/lib/portal-data.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/components/portal/{Navbar,SignalBackground,HeroSection,ScrollReveal,ProjectHubSection,TeamShowcaseSection,Footer}.tsx` — Public `Communication_center` portal & GPU animations
- `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `scripts/docker-entrypoint.sh`, `README.md` — Stage 2 clean-slate Docker packaging & Thai runbook (gated after Vercel stabilization)

---

## Stage 1: Build & Live Vercel Preview

### Task 1 (Linear ITT-5): Project Foundation, Git Init, Security Headers & Prisma Schema

**Files:**
- Create: `.gitignore`, `.env.example`, `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `postcss.config.mjs`
- Create: `prisma/schema.prisma`, `prisma/seed.ts`
- Create: `src/lib/env.ts`, `src/lib/db.ts`, `src/app/api/health/route.ts`
- Test: `tests/unit/env.test.ts`, `tests/unit/health.test.ts`

**Interfaces:**
- Consumes: none (foundation task)
- Produces:
  - `getEnv(): AppEnv` from `src/lib/env.ts` (validated `DATABASE_URL`, `STORAGE_DRIVER: "local" | "vercel-blob"`, `LOCAL_UPLOAD_DIR`, `BLOB_READ_WRITE_TOKEN?`, `APP_ORIGIN?`, `COOKIE_SECURE: boolean`, `ADMIN_USERNAME?`, `ADMIN_INITIAL_PASSWORD?`)
  - `prisma: PrismaClient` from `src/lib/db.ts`
  - Prisma models: `AdminUser`, `AdminSession`, `LoginRateLimit`, `SiteSetting`, `ProjectLink`, `ShowcaseItem`
  - `seedDatabase(client?: PrismaClient): Promise<void>` exported from `prisma/seed.ts` (idempotent; seeds initial admin from env only if no `AdminUser` exists, plus `SiteSetting("default")`, 2 initial links, 3 placeholder showcase items if tables are empty)

- [ ] **Step 1: Initialize Git repository and scaffold Next.js + TypeScript + Tailwind + Vitest**
  Initialize Git in `d:\commucenter`, scaffold Next.js App Router with TypeScript and Tailwind CSS, and install runtime/dev dependencies (`framer-motion`, `lucide-react`, `prisma`, `@prisma/client`, `zod`, `@vercel/blob`, `tsx`, `vitest`, `@vitejs/plugin-react`, `@testing-library/react`). Add npm scripts: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `db:push`, `db:seed`, `db:studio`. Configure security headers in `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Content-Security-Policy`) and conditional `output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined`.

- [ ] **Step 2: Write failing tests for env parser and health endpoint**
  In `tests/unit/env.test.ts`:
  - `test("defaults STORAGE_DRIVER to local and COOKIE_SECURE to true in production")`
  - `test("allows COOKIE_SECURE=false override for internal LAN")`
  - `test("rejects vercel-blob driver when BLOB_READ_WRITE_TOKEN is missing")`
  In `tests/unit/health.test.ts`:
  - `test("GET /api/health returns 200 { status: 'ok' } when DB query succeeds")`
  - `test("GET /api/health returns 503 { status: 'error' } without leaking stack trace when DB fails")`

- [ ] **Step 3: Run tests to verify they fail**
  Run: `npm test`
  Expected: FAIL (modules `src/lib/env.ts` and `src/app/api/health/route.ts` not found).

- [ ] **Step 4: Implement `prisma/schema.prisma`, `src/lib/env.ts`, `src/lib/db.ts`, `prisma/seed.ts`, and `src/app/api/health/route.ts`**
  - Define all 6 Prisma models per Spec §5.4 (`AdminUser`, `AdminSession`, `LoginRateLimit`, `SiteSetting`, `ProjectLink`, `ShowcaseItem`) with indexes on `AdminSession.expiresAt`, `ProjectLink.sortOrder`, `ShowcaseItem.sortOrder`.
  - Run `npx prisma generate`.
  - Implement `parseEnv(raw: NodeJS.ProcessEnv): AppEnv` and `getEnv()` in `src/lib/env.ts`.
  - Implement global-cached `prisma` singleton in `src/lib/db.ts`.
  - Implement idempotent `seedDatabase()` in `prisma/seed.ts` seeding:
    - `ProjectLink` #1: `ตาราง OT ประจำเดือน` (url: `#ot-schedule`, sortOrder: 1)
    - `ProjectLink` #2: `แจ้งปัญหาอุปกรณ์ Conference` (url: `#conference-report`, sortOrder: 2)
    - 3 `ShowcaseItem` placeholders (`/placeholders/showcase-1.svg`..`3.svg`, `storageKey: null`, sortOrder 1..3)
    - `SiteSetting` (`id: "default"`) with Thai Communication Center default copy
    - Initial `AdminUser` from `ADMIN_USERNAME` + `ADMIN_INITIAL_PASSWORD` (hashed with Task 2's scrypt format; fail fast in CLI seed if env vars missing when DB has 0 admins).
  - Implement `GET /api/health` in `src/app/api/health/route.ts` executing `prisma.$queryRaw\`SELECT 1\``.

- [ ] **Step 5: Verify tests, typecheck, lint, and Prisma schema validation**
  Run: `npx prisma validate && npm run typecheck && npm run lint && npm test`
  Expected: All PASS.

- [ ] **Step 6: Commit**
  Commit design spec, plan, and foundation files (`git commit -m "feat: scaffold Next.js app, security headers, and Prisma schema"`).

---

### Task 2 (Linear ITT-6): Hardened Admin Authentication, DB Sessions, Rate Limiting & CSRF

**Files:**
- Create: `src/lib/auth/password.ts`, `src/lib/auth/session.ts`, `src/lib/auth/rate-limit.ts`, `src/lib/auth/guard.ts`, `src/lib/security/csrf.ts`
- Create: `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/me/route.ts`, `src/app/api/auth/change-password/route.ts`
- Modify: `prisma/seed.ts` (use `hashPassword` from `src/lib/auth/password.ts`)
- Test: `tests/unit/auth-password.test.ts`, `tests/unit/auth-session.test.ts`, `tests/unit/rate-limit.test.ts`, `tests/unit/csrf.test.ts`, `tests/unit/auth-routes.test.ts`

**Interfaces:**
- Consumes: `prisma` (`src/lib/db.ts`), `getEnv()` (`src/lib/env.ts`)
- Produces:
  - `hashPassword(plain: string): Promise<string>` and `verifyPassword(plain: string, storedHash: string): Promise<boolean>` and `DUMMY_PASSWORD_HASH: string` (`src/lib/auth/password.ts`)
  - `SESSION_COOKIE_NAME = "cc_admin_session"`, `createSession(userId, meta)`, `verifySessionToken(rawToken)`, `revokeSessionByToken(rawToken)`, `revokeOtherSessions(userId, keepSessionId)`, `getCurrentAdmin()`, `buildSessionCookieOptions(expiresAt)` (`src/lib/auth/session.ts`)
  - `checkLoginRateLimit(keys: string[])`, `recordFailedLogin(keys: string[])`, `clearLoginRateLimit(keys: string[])` (`src/lib/auth/rate-limit.ts`)
  - `assertSameOrigin(request: Request): { ok: true } | { ok: false; reason: string }` (`src/lib/security/csrf.ts`)
  - `requireAdminApi(request: Request, opts?: { checkCsrf?: boolean }): Promise<{ admin: { id: string; username: string }; sessionId: string } | NextResponse>` (`src/lib/auth/guard.ts`)

- [ ] **Step 1: Write failing tests covering password hashing, timing check, sessions, rate-limit, CSRF, and auth routes**
  - `auth-password.test.ts`: verifies random salt per call, `verifyPassword` true on match / false on mismatch & malformed hash, `DUMMY_PASSWORD_HASH` returns false without throwing.
  - `auth-session.test.ts`: verifies SHA-256 token hashing (raw token never stored), expired session rejected, `revokeSessionByToken` invalidates token, `revokeOtherSessions` deletes all sessions except `keepSessionId`.
  - `rate-limit.test.ts`: verifies 4 failed attempts allowed, 5th attempt triggers 15-minute `lockedUntil`, expired window resets counter, `clearLoginRateLimit` clears record.
  - `csrf.test.ts`: pins **Review Focus #4** — rejects mismatched `Origin` (403), allows matching `Origin` == `Host` or `APP_ORIGIN`, rejects missing Origin+Referer on state-changing requests.
  - `auth-routes.test.ts`: pins **Review Focus #3** — unknown username still calls dummy `verifyPassword` and returns identical `401 { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" }`; locked key returns `429`; `POST /api/auth/change-password` requires >=10 char password, verifies current password, and revokes other sessions.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test`
  Expected: FAIL (auth & CSRF modules not yet implemented).

- [ ] **Step 3: Implement password, session, rate-limit, CSRF, and guard modules**
  - `src/lib/auth/password.ts`: Node `crypto.scrypt` (`N=16384, r=8, p=1`, keylen 64, 16-byte random salt encoded as `scrypt$<saltHex>$<hashHex>`) + `crypto.timingSafeEqual`.
  - `src/lib/auth/session.ts`: 32 random bytes base64url token, SHA-256 hex `tokenHash`, 12-hour TTL, `HttpOnly`, `SameSite: "lax"`, `Path: "/"`, `Secure: env.COOKIE_SECURE`.
  - `src/lib/auth/rate-limit.ts`: PostgreSQL `LoginRateLimit` table; window = 15 min, threshold = 5 attempts, lockout = 15 min; tracks both `ip:<ip>` and `user:<normalizedUsername>`.
  - `src/lib/security/csrf.ts`: validates `Origin` (or fallback `Referer` origin) against request `Host` / `x-forwarded-host` or configured `APP_ORIGIN`.
  - `src/lib/auth/guard.ts`: combines `assertSameOrigin` (default `true` for non-GET) + `getCurrentAdmin()` returning 401/403 `NextResponse` on failure.
  - Update `prisma/seed.ts` to call `hashPassword`.

- [ ] **Step 4: Implement Auth API route handlers**
  - `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`.

- [ ] **Step 5: Run tests, typecheck, and lint**
  Run: `npm run typecheck && npm run lint && npm test`
  Expected: All PASS.

- [ ] **Step 6: Commit**
  `git commit -m "feat: implement hardened admin auth, DB sessions, rate limiting, and CSRF"`

---

### Task 3 (Linear ITT-7): Pluggable Storage Adapter (`local` + `vercel-blob`) & Admin CRUD APIs

**Files:**
- Create: `src/lib/security/upload.ts`, `src/lib/security/validation.ts`
- Create: `src/lib/storage/types.ts`, `src/lib/storage/local.ts`, `src/lib/storage/vercel-blob.ts`, `src/lib/storage/index.ts`
- Create: `src/app/api/uploads/[filename]/route.ts`
- Create: `src/app/api/admin/links/route.ts`, `src/app/api/admin/links/[id]/route.ts`, `src/app/api/admin/links/reorder/route.ts`
- Create: `src/app/api/admin/showcase/route.ts`, `src/app/api/admin/showcase/[id]/route.ts`, `src/app/api/admin/showcase/reorder/route.ts`
- Create: `src/app/api/admin/settings/route.ts`
- Test: `tests/unit/upload-security.test.ts`, `tests/unit/validation.test.ts`, `tests/unit/storage-adapters.test.ts`, `tests/unit/uploads-route.test.ts`, `tests/unit/admin-apis.test.ts`

**Interfaces:**
- Consumes: `prisma` (`src/lib/db.ts`), `getEnv()` (`src/lib/env.ts`), `requireAdminApi` (`src/lib/auth/guard.ts`)
- Produces:
  - `MAX_UPLOAD_BYTES = 4 * 1024 * 1024`, `validateImageUpload(buffer: Buffer): { ok: true; mimeType: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" } | { ok: false; code: "TOO_LARGE" | "INVALID_TYPE"; message: string }` (`src/lib/security/upload.ts`)
  - `safeUrlSchema`, `createLinkSchema`, `updateLinkSchema`, `reorderSchema`, `createShowcaseMetaSchema`, `updateShowcaseSchema`, `updateSettingsSchema` (`src/lib/security/validation.ts`)
  - `StorageAdapter` interface + `getStorageAdapter(): StorageAdapter` (`src/lib/storage/index.ts`)
  - Admin REST APIs: `/api/admin/links`, `/api/admin/showcase`, `/api/admin/settings`, plus `GET /api/uploads/[filename]`

- [ ] **Step 1: Write failing tests for upload security, URL validation, storage adapters, upload serving, and Admin APIs**
  - `upload-security.test.ts` (pins **Review Focus #1**): accepts valid JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), WebP (`RIFF....WEBP`) <= 4 MB; rejects SVG (`<svg...`) even if filename ends with `.jpg`; rejects HTML/script payloads; rejects buffer of `4 * 1024 * 1024 + 1` bytes with `TOO_LARGE`.
  - `validation.test.ts` (pins **Review Focus #2**): accepts `https://example.com`, `http://192.168.1.10:8080/ot`, `/ot-schedule`, `#ot-schedule`; rejects `javascript:alert(1)`, `data:text/html,<script>`, `vbscript:foo`, protocol-relative `//evil.com`.
  - `storage-adapters.test.ts`: tests `LocalStorageAdapter` writing to a temp dir with UUID filename and deleting cleanly (ignoring ENOENT); tests `VercelBlobStorageAdapter` calling mocked `@vercel/blob` `put`/`del`.
  - `uploads-route.test.ts` (pins **Review Focus #4**): rejects `../package.json`, `..%2F.env`, `evil.svg`, `not-a-uuid.jpg` with `400`; serves valid `<uuid>.png` with `Content-Type: image/png` and `X-Content-Type-Options: nosniff`.
  - `admin-apis.test.ts`: verifies unauthenticated calls to `/api/admin/{links,showcase,settings}` return `401`, invalid CSRF returns `403`, and deleting a `ShowcaseItem` with non-null `storageKey` calls `storage.delete(storageKey)` while skipping `storage.delete` for built-in placeholders (`storageKey === null`).

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test`
  Expected: FAIL.

- [ ] **Step 3: Implement upload validator, Zod schemas, storage adapters, and `/api/uploads/[filename]`**
  - Implement strict binary magic-byte inspection in `src/lib/security/upload.ts`.
  - Implement `safeUrlSchema` and all Admin DTO Zod schemas in `src/lib/security/validation.ts`.
  - Implement `LocalStorageAdapter` (`path.resolve` containment check + `crypto.randomUUID()`) and `VercelBlobStorageAdapter` (`@vercel/blob` `put`/`del`) and `getStorageAdapter()`.
  - Implement `GET /api/uploads/[filename]` matching `^[a-f0-9-]{36}\.(jpg|png|webp)$` strictly.

- [ ] **Step 4: Implement Admin CRUD & Reorder API routes**
  - Links (`GET`, `POST`, `PATCH /[id]`, `DELETE /[id]`, `POST /reorder` using Prisma transaction to update `sortOrder`).
  - Showcase (`GET`, `POST` multipart form data running `validateImageUpload` -> `storage.upload` -> DB create with compensating `storage.delete` if DB insert fails, `PATCH /[id]`, `DELETE /[id]` deleting DB record + stored file when `storageKey` non-null, `POST /reorder`).
  - Settings (`GET`, `PATCH` upserting `id: "default"`).

- [ ] **Step 5: Run tests, typecheck, and lint**
  Run: `npm run typecheck && npm run lint && npm test`
  Expected: All PASS.

- [ ] **Step 6: Commit**
  `git commit -m "feat: add pluggable storage adapters, upload security, and admin CRUD APIs"`

---

### Task 4 (Linear ITT-8): Admin Backoffice UI (`/admin/login` & `/admin`)

**Files:**
- Create: `src/app/admin/login/page.tsx`, `src/app/admin/page.tsx`
- Create: `src/components/admin/LoginForm.tsx`, `src/components/admin/AdminDashboard.tsx`, `src/components/admin/ShowcaseManager.tsx`, `src/components/admin/LinksManager.tsx`, `src/components/admin/SettingsManager.tsx`, `src/components/admin/SecurityManager.tsx`
- Test: `tests/unit/admin-ui-helpers.test.ts`

**Interfaces:**
- Consumes: `getCurrentAdmin()` (`src/lib/auth/session.ts`), `prisma` (`src/lib/db.ts`), Admin APIs (`/api/auth/*`, `/api/admin/*`), `MAX_UPLOAD_BYTES`
- Produces:
  - Protected Server Component `/admin` (redirects unauthenticated requests to `/admin/login`)
  - Login page `/admin/login` (redirects authenticated users to `/admin`)
  - 4 modular Thai Admin tabs: จัดการรูปผลงานทีม, จัดการลิงก์โปรเจกต์, แก้ไขข้อความหน้าเว็บ, ความปลอดภัยบัญชี

- [ ] **Step 1: Write failing unit tests for Admin UI helpers (client-side pre-upload size/type check, reorder swap helper)**
  In `tests/unit/admin-ui-helpers.test.ts`:
  - `test("rejects files > 4 MB and non JPG/PNG/WebP before upload request")`
  - `test("moveItemOrder moves item up/down cleanly without mutating original array")`

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test`
  Expected: FAIL.

- [ ] **Step 3: Implement `/admin/login` and `LoginForm.tsx`**
  Clean, high-contrast Thai login screen for `Communication_center Admin`, posts to `POST /api/auth/login`, shows generic error message and rate-limit lockout feedback, redirects to `/admin` on success.

- [ ] **Step 4: Implement `/admin/page.tsx` and the 4 Admin Dashboard tabs**
  - Server-side check via `getCurrentAdmin()` redirecting to `/admin/login` if null; loads initial `SiteSetting`, `ProjectLink[]`, `ShowcaseItem[]` and passes to `AdminDashboard`.
  - `ShowcaseManager`: drag-and-drop / file picker (enforces 4 MB & JPG/PNG/WebP hint + clear error banner), preview thumbnail, add/inline-edit title/caption/category/visibility, Up/Down reorder buttons (clearly showing `ซ้าย` / `ขวา` alternating preview badge!), delete with confirmation modal.
  - `LinksManager`: add/edit/toggle-visibility/open-in-new-tab/reorder/delete project link cards with icon selector (`CalendarClock`, `MonitorAlert`, `Radio`, `Wrench`, `FileSpreadsheet`, `Globe`, `MessageSquare`, `FolderKanban`).
  - `SettingsManager`: form for hero badge, headline, subtitle, announcement text & toggle, section titles/subtitles, footer text, plus "เปิดดูหน้าเว็บจริง" button opening `/` in a new tab.
  - `SecurityManager`: change password form (current password + new password >= 10 chars + confirm) and Sign Out button (`POST /api/auth/logout`).

- [ ] **Step 5: Run tests, typecheck, lint, and build**
  Run: `npm run typecheck && npm run lint && npm test && npm run build`
  Expected: All PASS.

- [ ] **Step 6: Commit**
  `git commit -m "feat: build secure admin login and backoffice dashboard UI"`

---

### Task 5 (Linear ITT-9): `Communication_center` Public Portal & GPU-Composited Animations

**Files:**
- Create: `public/placeholders/showcase-1.svg`, `public/placeholders/showcase-2.svg`, `public/placeholders/showcase-3.svg`
- Create: `src/lib/portal-data.ts`, `src/lib/motion.ts`
- Modify: `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/app/page.tsx`
- Create: `src/components/portal/Navbar.tsx`, `src/components/portal/SignalBackground.tsx`, `src/components/portal/HeroSection.tsx`, `src/components/portal/ScrollReveal.tsx`, `src/components/portal/ProjectHubSection.tsx`, `src/components/portal/TeamShowcaseSection.tsx`, `src/components/portal/Footer.tsx`
- Test: `tests/unit/portal-motion.test.ts`, `tests/unit/portal-data.test.ts`

**Interfaces:**
- Consumes: `prisma` (`src/lib/db.ts`), seeded `SiteSetting`, `ProjectLink`, `ShowcaseItem`
- Produces:
  - `getPortalData(): Promise<PortalData>` (`src/lib/portal-data.ts`) — fetches `SiteSetting`, visible `ProjectLink[]` sorted by `sortOrder`, visible `ShowcaseItem[]` sorted by `sortOrder`, with safe default fallback if `SiteSetting` is missing.
  - `getShowcaseSlideDirection(index: number): "left" | "right"` and GPU-only variant factories (`createPopUpVariants`, `createSlideVariants`) in `src/lib/motion.ts` animating ONLY `transform` (`x`, `y`, `scale`) and `opacity`.
  - Complete public homepage `/` (`export const dynamic = "force-dynamic"`).

- [ ] **Step 1: Write failing tests for motion contracts & portal data resilience**
  - `portal-motion.test.ts` (pins **Review Focus #5**):
    - `test("alternates odd index=0 -> left, even index=1 -> right, index=2 -> left")`
    - `test("popUp and slide variants animate only GPU-composited keys (opacity, x, y, scale) and never layout properties (top, left, width, height, margin)")`
  - `portal-data.test.ts` (pins **Review Focus #5**):
    - `test("returns safe default SiteSetting and empty arrays when DB tables are empty")`
    - `test("filters out hidden links and hidden showcase items while preserving sortOrder")`

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test`
  Expected: FAIL.

- [ ] **Step 3: Create built-in placeholder showcase SVGs and configure Thai/English typography**
  - Create 3 crisp, on-theme communication-hub artwork SVGs (`public/placeholders/showcase-1.svg`..`3.svg` — e.g., Command Ops, Conference Room Setup, Team Automation).
  - Configure `IBM_Plex_Sans_Thai` and `Space_Grotesk` in `src/app/layout.tsx` via `next/font/google` (bundled at build time so Docker works offline).
  - Set up Dark Communication Command Hub theme tokens (`#060b16` deep navy canvas, cyan `#22d3ee` & electric blue `#3b82f6` accents, glass borders, keyframe animations strictly using `transform` and `opacity` + `@media (prefers-reduced-motion: reduce)`).

- [ ] **Step 4: Implement `src/lib/portal-data.ts`, `src/lib/motion.ts`, and all public portal components**
  - Wrap interactive portal sections in `<MotionConfig reducedMotion="user">`.
  - `SignalBackground`: layered ambient communication-hub radar rings, glowing orbs, and subtle grid animated exclusively via CSS/Framer Motion `transform` & `opacity`.
  - `Navbar`: sticky translucent glass bar with `Communication_center` live-signal indicator, smooth anchor links (`หน้าแรก`, `ระบบงาน`, `ผลงานทีม`), discreet Admin link (`/admin`).
  - `HeroSection`: optional announcement pill, pop-up display title, subtitle, CTA button scrolling to `#projects`.
  - `ProjectHubSection`: scroll-revealed heading (`ScrollReveal`) + responsive glass cards for `1. ตาราง OT ประจำเดือน`, `2. แจ้งปัญหาอุปกรณ์ Conference`, and any Admin-added links with GPU hover lift (`transform` + `opacity`) and safe `rel="noopener noreferrer"` when `openInNewTab` is true.
  - `TeamShowcaseSection`: scroll-revealed heading + alternating two-column rows (desktop: odd image slides from Left `-60px -> 0`, even image slides from Right `+60px -> 0`; mobile: smooth stacked slide-in; `viewport={{ once: true, amount: 0.2 }}`) + graceful empty state when 0 items visible.
  - `Footer`: editable footer text + subtle link to `/admin/login`.

- [ ] **Step 5: Run tests, typecheck, lint, and production build**
  Run: `npm run typecheck && npm run lint && npm test && npm run build`
  Expected: All PASS.

- [ ] **Step 6: Commit**
  `git commit -m "feat: build Communication_center portal with GPU-composited animations"`

---

### Task 6 (Linear ITT-10): Local End-to-End Verification & Live Vercel Preview Deployment

**Files:**
- Create: `README.md` (Thai Quickstart + Vercel Setup Guide + MongoDB-to-Prisma Cheat Sheet)

**Interfaces:**
- Consumes: Complete app from Tasks 1–5
- Produces: Verified local full-stack build + Live Vercel Preview URL ready to share with the team

- [ ] **Step 1: Spin up temporary local PostgreSQL via Docker & run full local E2E verification**
  Start a temporary local Postgres container (`postgres:16-alpine`), push schema (`npm run db:push`), seed DB (`npm run db:seed`), run `npm run dev` / `npm run start`, and verify in real browser:
  - Public `/` loads cleanly, background animates smoothly, scroll reveal triggers text pop-up, showcase images slide alternating Left → Right → Left, seeded links (`ตาราง OT ประจำเดือน`, `แจ้งปัญหาอุปกรณ์ Conference`) render properly.
  - `/admin` redirects unauthenticated user to `/admin/login`.
  - Wrong password returns generic Thai error; valid login enters `/admin`.
  - Upload valid PNG/JPG image → appears on `/` immediately; upload fake SVG renamed `.jpg` → rejected by server; reorder & delete image → updates `/` and removes file; edit project link & hero text → reflected on `/`; change password & logout → old session rejected.
  - Inspect console & network for zero errors and verify smooth 60fps `transform`/`opacity` animations.

- [ ] **Step 2: Run complete automated quality & security gate**
  Run: `npm run typecheck && npm run lint && npm test && npm run build`
  Expected: 100% PASS with zero warnings/errors.

- [ ] **Step 3: Write concise Thai `README.md` covering local dev, Prisma Studio guide, and Vercel deploy steps**
  Commit: `git commit -m "docs: add Thai setup, Prisma cheat sheet, and Vercel deployment guide"`.

- [ ] **Step 4: Deploy Live to Vercel & Smoke-Test Live URL**
  Confirm external prerequisites with user (Git remote URL, Vercel project, Cloud PostgreSQL `DATABASE_URL` e.g. Neon free tier, `BLOB_READ_WRITE_TOKEN`, `ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD`, `APP_ORIGIN`). Push to Git remote, configure Vercel env vars, run `prisma db push && npm run db:seed` against cloud DB, deploy to Vercel, and smoke-test live URL (`/`, `/admin/login`, `/admin`, image upload/delete) so user can share the link with the team.

---

## Stabilization Gate (Pause Before Stage 2)

- **Gate Condition:** Wait for the user to share the Vercel preview URL with their team, collect feedback, apply any small refinements, and confirm that the codebase is stable (`code นิ่ง`).

---

## Stage 2: Internal Office Docker (Clean Slate — Post-Stabilization)

### Task 7 (Linear ITT-11): Docker Packaging, Clean-Slate Startup & Office Runbook

**Files:**
- Create: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `scripts/docker-entrypoint.sh`
- Modify: `README.md` (add Internal Office Docker Operations & Backup Runbook)

**Interfaces:**
- Consumes: Stabilized Stage 1 app (`STORAGE_DRIVER=local`, `NEXT_OUTPUT=standalone`, `/api/health`)
- Produces: Self-contained internal office Docker stack (`app` + `postgres:16-alpine` + persistent volumes `pg_data` & `uploads_data`)

- [ ] **Step 1: Create multi-stage `Dockerfile`, `.dockerignore`, and `scripts/docker-entrypoint.sh`**
  - Multi-stage build using `node:24-alpine` with `NEXT_OUTPUT=standalone`, non-root `nextjs` user, writable `/app/uploads`, built-in Prisma CLI for schema sync.
  - Entrypoint runs `npx prisma db push --skip-generate` + idempotent `npx tsx prisma/seed.ts` (clean slate: seeds only when empty; never overwrites existing admin edits) then starts `node server.js`.

- [ ] **Step 2: Create `docker-compose.yml`**
  - `db`: `postgres:16-alpine`, `pg_data` volume, healthcheck (`pg_isready`).
  - `app`: builds `.`, `STORAGE_DRIVER=local`, `LOCAL_UPLOAD_DIR=/app/uploads`, `uploads_data` volume, `depends_on: db (service_healthy)`, healthcheck on `http://127.0.0.1:3000/api/health`, `restart: unless-stopped`.

- [ ] **Step 3: Build & verify full Clean-Slate Docker stack locally**
  Run: `docker compose up -d --build`
  Verify: Both containers reach `(healthy)`, `/` loads seeded placeholders & links offline-safe, `/admin/login` works, uploading a photo persists across `docker compose restart app`, and `docker compose down` cleans up cleanly.

- [ ] **Step 4: Update `README.md` & Notion Runbook with Thai Docker operations & backup commands (`pg_dump` + volume backup + HTTPS reverse-proxy note for `COOKIE_SECURE`)**
  Commit: `git commit -m "chore: add clean-slate Docker Compose stack and office deployment runbook"`
