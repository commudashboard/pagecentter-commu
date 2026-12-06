# Login & Full-Width Admin Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign `/admin/login` and `/admin` into a unified Typeform Light Editorial Studio with full left-to-right screen utilization, a prominent center topbar Announcement Quick-Control Button + Modal, and an unmistakable center-screen Spotlight Feedback Notification.

**Architecture:** Define `.admin-theme` CSS custom properties and reduced-motion-safe countdown/pulse keyframes in `src/app/globals.css`, add a pure non-destructive settings merge helper in `src/components/admin/helpers.ts`, build dedicated `AdminNotificationCenter` (`z-[60]`) and `AnnouncementQuickModal` (`z-50`) components, then upgrade `LoginForm`, `ConfirmDialog`, `AdminDashboard` (edge-to-edge `264px` sticky left rail + 3-zone top bar + mobile drawer), and all 4 manager panels (`ShowcaseManager`, `LinksManager`, `SettingsManager`, `SecurityManager`) into wide `xl:grid-cols-12` split workspaces. Zero DB schema changes and zero new npm packages.

**Tech Stack:** Next.js 15 (App Router, React 19), TypeScript, Tailwind CSS v4, Framer Motion 14, Lucide React, Zod 4, Vitest (`environment: "node"`, `react-dom/server`).

**Spec:** `docs/superpowers/specs/2026-12-06-admin-login-redesign-design.md`

## Global Constraints

- Zero new npm packages — reuse existing `framer-motion`, `lucide-react`, `zod`, and Tailwind CSS v4.
- Zero changes to `prisma/schema.prisma`, backend API routes, Auth/CSRF/Rate-Limit/Upload security modules, or public portal `/` components.
- Unified Typeform Light palette tokens: ground `#FAF9FB`, subtle `#F5F3F6`, lavender `#F7EDFC`, surface `#FFFFFF`, border `#E5E1E5` / `#D5CED7`, primary ink/control `#2A222B`, muted ink `#5E5560`, purple accent `#8A45A3` / `#A25FBA` / `#F3E6F8`, success `#15803D` / `#16A34A`, warning `#B45309`, danger `#BE123C`.
- Thai typography rules: `line-height: 1.6` for body/inputs, `>= 1.28` for Thai Serif display headings, `letter-spacing: 0` on Thai runs, `overflow-wrap: break-word`, and `tabular-nums` on counts/timers.
- Every interactive component explicitly covers all 8 states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `empty`, `error`), WCAG AA contrast (`>= 4.5:1` text, `>= 3:1` interactive borders/icons), touch targets `>= 44×44px` on mobile, and `prefers-reduced-motion: reduce`.
- Zero `max-w-6xl` wrappers inside `/admin`; left-to-right full screen width across all viewports (`375px`, `768px`, `1440px`) with zero horizontal overflow.
- Existing tests (`tests/unit/admin-ui-helpers.test.ts`, `tests/unit/featured-video-admin.test.ts`, and the full Vitest suite) must remain green without weakening any assertions.

## Review Focus

1. **Notification layered above an open modal (`ConfirmDialog` or `AnnouncementQuickModal`):** `AdminNotificationCenter` must render at `z-[60]` (above `z-50` modals) and handle `Escape` in capture phase (`stopImmediatePropagation`) so pressing `Escape` closes only the notification and leaves the underlying modal open — pinned in Task 3.
2. **Non-destructive sync between `AnnouncementQuickModal` and `SettingsManager`:** Saving the announcement from the topbar modal while `SettingsManager` has unsaved edits in other fields (e.g., `heroHeadline` or `featuredVideoUrl`) must update only clean fields via `mergeExternalSettings` without wiping unsaved edits — pinned in Task 1 and Task 5.
3. **Rapid consecutive notifications / pause-on-hover countdown reset:** Replacing `toast` with a new `toast.id` while the previous notification is mid-countdown or hovered must reset timer state cleanly so an older timer never dismisses the newer message — pinned in Task 3.
4. **Sticky left form panels on short laptop viewports (`1280×720`):** Sticky upload/create cards in `ShowcaseManager` and `LinksManager` must constrain height (`xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto`) so submit buttons stay reachable — pinned in Task 5.
5. **Responsive header & login ergonomics across `375px`, `768px`, and `1440px`:** Top Command Bar drops the centered Announcement pill into a full-width second row below `lg` (`< 1024px`) preventing `768px` crowding, and `/admin/login` keeps the login card above the fold on `375px` with zero horizontal overflow — pinned in Task 2, Task 4, and Task 6.

---

## File Map

- **Modify:** `src/app/globals.css` — add `.admin-theme` CSS custom properties, `.admin-toast-progress` countdown animation, `.admin-live-dot` pulse animation, and reduced-motion guards.
- **Modify:** `src/components/admin/helpers.ts` — add `ADMIN_TOAST_SUCCESS_MS`, `ADMIN_TOAST_ERROR_MS`, and `mergeExternalSettings`.
- **Modify:** `src/components/admin/LoginForm.tsx` — full-viewport 50/50 Typeform Light Editorial split login screen.
- **Create:** `src/components/admin/AdminNotificationCenter.tsx` — center-screen Spotlight Feedback Notification (`z-[60]`, hover/focus pause countdown, capture-phase Escape, GPU-only Framer Motion spring).
- **Create:** `src/components/admin/AnnouncementQuickModal.tsx` — center topbar quick-edit dialog with live Hero announcement pill preview, `role="switch"` toggle, 300-char counter, `PATCH /api/admin/settings` call, and focus trap.
- **Modify:** `src/components/admin/ConfirmDialog.tsx` — Typeform Light modal restyle preserving focus trap and Escape handling.
- **Modify:** `src/components/admin/AdminDashboard.tsx` — edge-to-edge full-width studio shell (`264px` sticky left rail on `lg+`, slide-over mobile drawer `< lg`, 3-zone sticky top bar with dead-center Announcement Spotlight Pill, `<MotionConfig reducedMotion="user">`).
- **Modify:** `src/components/admin/ShowcaseManager.tsx` — Typeform Light tokens + `xl:grid-cols-12` left sticky upload / right gallery split.
- **Modify:** `src/components/admin/LinksManager.tsx` — Typeform Light tokens + `xl:grid-cols-12` left sticky create form / right `2xl:grid-cols-2` links grid split.
- **Modify:** `src/components/admin/SettingsManager.tsx` — Typeform Light tokens + `xl:grid-cols-12` 2-column settings & video studio split + `mergeExternalSettings` integration.
- **Modify:** `src/components/admin/SecurityManager.tsx` — Typeform Light tokens + `xl:grid-cols-12` change-password / deep-plum active-session split.
- **Tests:** Extend `tests/unit/admin-ui-helpers.test.ts` and create `tests/unit/admin-redesign.test.ts`.

---

### Task 1: Admin Theme Tokens (`globals.css`) & Pure Notification/Sync Helpers (`helpers.ts`)

**Files:**
- Modify: `src/app/globals.css:155-170`
- Modify: `src/components/admin/helpers.ts:60-105`
- Test: `tests/unit/admin-ui-helpers.test.ts`

**Interfaces:**
- Produces (`src/components/admin/helpers.ts`):
  - `ADMIN_TOAST_SUCCESS_MS = 4500`
  - `ADMIN_TOAST_ERROR_MS = 7000`
  - `mergeExternalSettings(local: SiteSettingDto, previousSaved: SiteSettingDto, nextSaved: SiteSettingDto): SiteSettingDto`
- Produces (`src/app/globals.css`):
  - `.admin-theme` semantic CSS custom properties (`--admin-bg`, `--admin-bg-subtle`, `--admin-lavender`, `--admin-surface`, `--admin-tile-hover`, `--admin-border`, `--admin-border-strong`, `--admin-ink`, `--admin-ink-muted`, `--admin-accent`, `--admin-accent-bright`, `--admin-accent-soft`, `--admin-accent-ink`, `--admin-success`, `--admin-warn`, `--admin-danger`)
  - `.admin-toast-progress` (`transform: scaleX(1) -> scaleX(0)`, `transform-origin: left`) and `.admin-live-dot-ring` keyframes (both halted under `@media (prefers-reduced-motion: reduce)`).

- [ ] **Step 1: Add failing tests to `tests/unit/admin-ui-helpers.test.ts`**

Add tests asserting:
- `ADMIN_TOAST_SUCCESS_MS === 4500` and `ADMIN_TOAST_ERROR_MS === 7000`.
- `mergeExternalSettings(local, prev, next)`:
  - Updates `announcementText` and `announcementVisible` when `local` matched `prev`, while preserving unsaved edits in `heroHeadline` and `featuredVideoUrl` where `local` diverged from `prev`.
  - Updates `updatedAt` to `next.updatedAt`.
  - Does not mutate `local`, `prev`, or `next`.
- `src/app/globals.css` contains `.admin-theme`, `--admin-bg: #faf9fb`, `--admin-accent: #8a45a3`, `.admin-toast-progress`, and disables `.admin-toast-progress` / `.admin-live-dot-ring` animations inside `@media (prefers-reduced-motion: reduce)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/admin-ui-helpers.test.ts`
Expected: FAIL (`mergeExternalSettings` / duration constants not exported).

- [ ] **Step 3: Implement `.admin-theme` tokens & keyframes in `src/app/globals.css` and helpers in `src/components/admin/helpers.ts`**

- In `src/components/admin/helpers.ts`: export `ADMIN_TOAST_SUCCESS_MS = 4500`, `ADMIN_TOAST_ERROR_MS = 7000`, and `mergeExternalSettings(local, previousSaved, nextSaved)` which iterates all keys of `SiteSettingDto`, keeping `local[key]` whenever `local[key] !== previousSaved[key]` (unsaved local edit) and taking `nextSaved[key]` otherwise (plus always taking `nextSaved.id` and `nextSaved.updatedAt`).
- In `src/app/globals.css`: add `.admin-theme` with all 16 tokens, `@keyframes admin-toast-countdown` (`scaleX(1)` → `scaleX(0)`), `@keyframes admin-live-ping` (`scale(1)` / `opacity: 0.75` → `scale(2.1)` / `opacity: 0`), utility classes `.admin-toast-progress` and `.admin-live-dot-ring`, and include them in `@media (prefers-reduced-motion: reduce)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/admin-ui-helpers.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 1**

```powershell
git add src/app/globals.css src/components/admin/helpers.ts tests/unit/admin-ui-helpers.test.ts
git commit -m "feat: add admin Typeform Light theme tokens and non-destructive settings sync helper"
```

---

### Task 2: Full-Viewport Typeform Light Split Login Page (`LoginForm.tsx`)

**Files:**
- Modify: `src/components/admin/LoginForm.tsx:1-260`
- Create: `tests/unit/admin-redesign.test.ts`

**Interfaces:**
- Consumes: `.admin-theme`, `.tf-btn-primary`, `extractApiError` from `./helpers` (Task 1).
- Produces (`src/components/admin/LoginForm.tsx`): `LoginForm()` — full-viewport 50/50 split login UI preserving exact `POST /api/auth/login`, HTTP `429` lockout countdown, `router.replace("/admin")` + `router.refresh()`, and `admin-username` / `admin-password` form labels & attributes.

- [ ] **Step 1: Write failing tests in `tests/unit/admin-redesign.test.ts` for `LoginForm`**

Mock `next/navigation` (`useRouter`) via `vi.mock("next/navigation", ...)` and render `LoginForm` via `renderToStaticMarkup`. Assert:
- Root wrapper includes `admin-theme` and full-viewport 2-column split (`lg:grid-cols-12`, no legacy `bg-slate-100` or `bg-slate-900` or `text-cyan-600`).
- Left editorial brand panel uses `#F7EDFC`, diagonal `#FAF9FB` SVG spotlight, `font-serif` display heading, back link to `/` (`กลับสู่หน้าพอร์ทัลหลัก`), and deep plum `#2A222B` security telemetry card (`เซสชันปลอดภัย 12 ชม.`, `Magic Bytes`).
- Right login form preserves `#admin-username`, `#admin-password`, show/hide password toggle (`min-h-[44px] min-w-[44px]`), `.tf-btn-primary` submit button (`เข้าสู่ระบบผู้ดูแลระบบ`), and hides the tall desktop telemetry card on mobile (`hidden lg:block`) so the form sits above the fold on `375px`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/admin-redesign.test.ts`
Expected: FAIL (legacy `bg-slate-100` / missing split layout and Typeform tokens).

- [ ] **Step 3: Implement full-viewport split redesign in `src/components/admin/LoginForm.tsx`**

Keep all authentication state, submit handler, `429` `Retry-After` / `retryAfterSeconds` lockout countdown, and `noValidate` validation intact; replace layout and styling with:
- Full-viewport `min-h-screen w-full admin-theme lg:grid lg:grid-cols-12`
- Left column (`lg:col-span-6`, `bg-[#F7EDFC]` + portal's diagonal `#FAF9FB` SVG wash): compact mobile header strip on `< lg`, full editorial welcome + `#2A222B` Security Telemetry card on `lg+` (`hidden lg:block`).
- Right column (`lg:col-span-6`, `bg-[#FAF9FB]`): centered `max-w-lg w-full` elevated `#FFFFFF` `rounded-[28px]` card with `border-[#E5E1E5]`, accessible inputs (`min-h-[48px]`, `#8A45A3` focus rings), `44×44px` show/hide password toggle, inline error/lockout `role="alert"` box (`#FFF1F2`/`#BE123C`), and `.tf-btn-primary` full-width submit button.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/admin-redesign.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 2**

```powershell
git add src/components/admin/LoginForm.tsx tests/unit/admin-redesign.test.ts
git commit -m "feat: redesign admin login page with full-viewport Typeform Light split layout"
```

---

### Task 3: Center-Screen Spotlight Notification, Announcement Quick Modal, & Typeform `ConfirmDialog`

**Files:**
- Create: `src/components/admin/AdminNotificationCenter.tsx`
- Create: `src/components/admin/AnnouncementQuickModal.tsx`
- Modify: `src/components/admin/ConfirmDialog.tsx:1-195`
- Test: `tests/unit/admin-redesign.test.ts` (extend)

**Interfaces:**
- Consumes: `AdminToast`, `ADMIN_TOAST_SUCCESS_MS`, `ADMIN_TOAST_ERROR_MS`, `extractApiError`, `SiteSettingDto` from `./helpers` (Task 1); `createAppleLightboxBackdropVariants`, `createAppleLightboxModalVariants` from `@/lib/motion`.
- Produces:
  - `AdminNotificationCenter({ toast, onDismiss }: { toast: AdminToast | null; onDismiss: () => void })`
  - `AnnouncementQuickModal({ open, initialText, initialVisible, onClose, onSaved, onNotify, onUnauthorized }: AnnouncementQuickModalProps)` where `onSaved: (settings: SiteSettingDto) => void`
  - Updated `ConfirmDialog` (same props signature, Typeform Light visuals).

- [ ] **Step 1: Add failing tests to `tests/unit/admin-redesign.test.ts`**

Add tests asserting:
- `AdminNotificationCenter`:
  - Returns empty markup when `toast={null}`.
  - When given a success `AdminToast`, renders dead-center fixed overlay (`fixed inset-0 z-[60] flex items-center justify-center`), `role="status"`, `aria-live="polite"`, eyebrow `ดำเนินการสำเร็จ`, message text, `.admin-toast-progress` countdown bar with `animationDuration: "4500ms"`, and prominent `รับทราบ` button (`min-h-[44px]`).
  - When given an error `AdminToast`, renders `role="alert"`, `aria-live="assertive"`, eyebrow `ไม่สามารถดำเนินการได้`, rose styling (`#BE123C`), `7000ms` duration, and `รับทราบ / ปิด` button.
  - Source contract check: registers capture-phase `keydown` listener (`window.addEventListener("keydown", ..., true)`) calling `stopImmediatePropagation()` on `Escape` so underlying modals stay open, pauses countdown on hover/focus (`paused`), and resets countdown timer cleanly whenever `toast.id` changes.
- `AnnouncementQuickModal`:
  - Returns empty markup when `open={false}`.
  - When `open={true}`, renders `role="dialog"`, `aria-modal="true"`, `z-50`, `role="switch"` with `aria-checked`, live Hero preview showing `initialText` (or hidden notice when `initialVisible={false}`), 300-character counter (`tabular-nums`), and `บันทึกประกาศทันที` submit button.
  - Source contract check: sends `PATCH /api/admin/settings` with `{ announcementVisible, announcementText }`, traps `Tab`/`Shift+Tab`, closes on `Escape` / backdrop click, and restores focus on close.
- `ConfirmDialog`:
  - When `open={true}`, uses Typeform Light tokens (`rounded-[28px]`, `border-[#E5E1E5]`, `#2A222B`, `#BE123C`, zero `bg-slate-950` or `border-slate-200`) while keeping `role="dialog"`, `aria-modal="true"`, and focus trap.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/admin-redesign.test.ts`
Expected: FAIL (`Cannot find package '@/components/admin/AdminNotificationCenter'` / `AnnouncementQuickModal` / legacy `ConfirmDialog` classes).

- [ ] **Step 3: Implement `AdminNotificationCenter.tsx`, `AnnouncementQuickModal.tsx`, and restyle `ConfirmDialog.tsx`**

- **`AdminNotificationCenter.tsx`:**
  - Tracks `paused` state (via `onMouseEnter`/`onMouseLeave` and `onFocus`/`onBlur`) and remaining milliseconds in refs (`remainingMsRef`, `startedAtRef`), resetting cleanly whenever `toast?.id` changes (ensuring rapid consecutive notifications never get dismissed by an older timer).
  - Capture-phase `window.addEventListener("keydown", onKeyDown, true)` when `toast !== null`: on `Escape`, calls `event.preventDefault()`, `event.stopImmediatePropagation()`, and `onDismiss()`.
  - Uses `<AnimatePresence>` + GPU-only `createAppleLightboxBackdropVariants()` & `createAppleLightboxModalVariants()`.
  - Soft click-to-dismiss scrim (`bg-[#2A222B]/25 backdrop-blur-[2px]`), high-impact centered `#FFFFFF` `rounded-[28px]` card, top emerald/rose accent bar, circular glowing status icon, clear Thai message, `min-h-[44px]` primary dismiss button, `44×44px` close `X` button, and bottom `.admin-toast-progress` countdown bar (`animationPlayState: paused ? "paused" : "running"`).
- **`AnnouncementQuickModal.tsx`:**
  - Synchronizes local `text` and `visible` when `open` transitions to `true`.
  - Live Hero pill mini-preview (`bg-[#F7EDFC]` panel showing white rounded-full pill with `#8A45A3` `Megaphone` icon when enabled, or muted empty/hidden badge when disabled).
  - Accessible `role="switch"` toggle button (`min-h-[44px]`), labeled `<textarea maxLength={300}>` with `tabular-nums` character counter (`{text.length} / 300`), cancel + submit (`PATCH /api/admin/settings` sending `{ announcementVisible: visible, announcementText: text.trim() }`).
  - Full modal focus trap (`Tab` / `Shift+Tab`), `Escape` close (when `!saving`), backdrop click close, and focus restoration to previously focused element on unmount/close.
- **`ConfirmDialog.tsx`:**
  - Restyle overlay/card/buttons to Typeform Light (`bg-[#2A222B]/45`, `rounded-[28px]`, `border-[#E5E1E5]`, `#2A222B`, `.tf-btn-secondary`, `#BE123C` destructive confirm button, `#8A45A3` focus rings) preserving exact focus trap, `Escape`, and restore-focus logic.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/admin-redesign.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 3**

```powershell
git add src/components/admin/AdminNotificationCenter.tsx src/components/admin/AnnouncementQuickModal.tsx src/components/admin/ConfirmDialog.tsx tests/unit/admin-redesign.test.ts
git commit -m "feat: add center Spotlight notification, Announcement quick modal, and Typeform ConfirmDialog"
```

---

### Task 4: Full-Width Edge-to-Edge Admin Studio Shell (`AdminDashboard.tsx`)

**Files:**
- Modify: `src/components/admin/AdminDashboard.tsx:1-345`
- Test: `tests/unit/admin-redesign.test.ts` (extend)

**Interfaces:**
- Consumes:
  - `AdminNotificationCenter` from `./AdminNotificationCenter` (Task 3)
  - `AnnouncementQuickModal` from `./AnnouncementQuickModal` (Task 3)
  - `ShowcaseManager`, `LinksManager`, `SettingsManager`, `SecurityManager`
- Produces (`src/components/admin/AdminDashboard.tsx`):
  - Full-width edge-to-edge `AdminDashboard` (same props signature used by `src/app/admin/page.tsx`) with `<MotionConfig reducedMotion="user">`, `264px` sticky left sidebar (`lg+`), mobile slide-over drawer (`< lg`), 3-zone sticky Top Command Bar with dead-center Announcement Spotlight Pill button (`< lg` drops to dedicated centered second row), and delegates toast auto-dismiss timing cleanly to `AdminNotificationCenter`.

- [ ] **Step 1: Add failing tests to `tests/unit/admin-redesign.test.ts` for `AdminDashboard`**

Render `AdminDashboard` via `renderToStaticMarkup` with sample `admin`, `initialSettings`, `initialLinks`, and `initialShowcase`. Assert:
- Root uses `admin-theme` and full width (`w-full`) with ZERO `max-w-6xl` anywhere in output and ZERO legacy `bg-slate-100` / `text-cyan-700`.
- Left sidebar (`lg:w-[264px]`) renders `role="tablist"` with all 4 tab buttons (`จัดการรูปผลงานทีม`, `จัดการลิงก์โปรเจกต์`, `แก้ไขข้อความหน้าเว็บ`, `ความปลอดภัยบัญชี`), tabular counts, and Portal Live Overview mini-metrics.
- Top Command Bar renders the prominent center Announcement Quick-Control Button (`aria-haspopup="dialog"`, `ประกาศแจ้งเตือน: เปิดแสดง` when visible and `ประกาศแจ้งเตือน: ปิดอยู่` when disabled or empty) in a `lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]` desktop layout plus a dedicated full-width mobile/tablet row (`lg:hidden`) so `768px` and `375px` never crowd.
- Does NOT render the legacy `fixed right-4 bottom-4` toast wrapper.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/admin-redesign.test.ts`
Expected: FAIL (`max-w-6xl` present / missing sidebar & center Announcement pill).

- [ ] **Step 3: Implement full-width studio shell in `src/components/admin/AdminDashboard.tsx`**

- Wrap in `<MotionConfig reducedMotion="user">` and `<div className="admin-theme min-h-screen w-full bg-[#FAF9FB] text-[#2A222B] lg:flex">`.
- Remove internal `toastTimerRef` timeout logic (delegated cleanly to `AdminNotificationCenter` so hover-pause works accurately); `notify(tone, message)` increments `toastIdRef` and sets `toast`.
- Left sticky rail (`hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-[#E5E1E5] bg-white`): brand block, 4 vertical tabs (`role="tablist"`), Portal Live Overview mini-card (visible/total showcase, visible/total links, announcement ON/OFF, featured video ON/OFF), admin profile chip + Sign Out CTA.
- Mobile/tablet slide-over navigation drawer (`< lg`, `z-50`) toggled by a `44×44px` menu button with backdrop click & `Escape` close.
- Right fluid column (`min-w-0 flex-1 flex flex-col`):
  - Sticky Top Command Bar (`sticky top-0 z-30 border-b border-[#E5E1E5] bg-[#FAF9FB]/94 backdrop-blur-md`):
    - Desktop `lg+`: 3-zone grid `grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]` with Active Section Title on left, **Eye-Catching Center Announcement Spotlight Pill** in center (deep plum `#2A222B` + `#A25FBA` gradient ring + pulsing emerald `#30C963` live dot + `Megaphone` badge + snippet + `แก้ไขด่วน` chip when active; warm amber `#FEF3C7`/`#78350F` + `เปิดใช้งาน` chip when off/empty), and `เปิดดูหน้าเว็บจริง` (`.tf-btn-secondary`) on right.
    - Mobile/Tablet `< lg`: Row 1 = menu button + active section title + compact portal link; Row 2 = full-width centered Announcement Spotlight Pill.
  - `<main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10">` hosting the 4 tab panels at full edge-to-edge width.
- Render `<AnnouncementQuickModal ... />` and `<AdminNotificationCenter toast={toast} onDismiss={dismissToast} />`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/admin-redesign.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 4**

```powershell
git add src/components/admin/AdminDashboard.tsx tests/unit/admin-redesign.test.ts
git commit -m "feat: redesign AdminDashboard into full-width studio shell with center announcement button"
```

---

### Task 5: Full-Width Split Workspaces for All 4 Managers (`ShowcaseManager`, `LinksManager`, `SettingsManager`, `SecurityManager`)

**Files:**
- Modify: `src/components/admin/ShowcaseManager.tsx:445-962`
- Modify: `src/components/admin/LinksManager.tsx:74-116,446-880`
- Modify: `src/components/admin/SettingsManager.tsx:1-667`
- Modify: `src/components/admin/SecurityManager.tsx:115-304`
- Test: `tests/unit/admin-redesign.test.ts` (extend) and `tests/unit/featured-video-admin.test.ts` (verify untouched pass)

**Interfaces:**
- Consumes: `mergeExternalSettings` from `./helpers` (Task 1); Typeform Light `.tf-btn-primary` / `.tf-btn-secondary` and `.admin-theme` tokens.
- Produces: All 4 manager components keeping identical prop signatures, identical API endpoints & validation logic, Typeform Light visual styling (zero legacy `slate`/`cyan` accents), and full-width `xl:grid-cols-12` left–right split workspaces.

- [ ] **Step 1: Add failing split-workspace & theme tests to `tests/unit/admin-redesign.test.ts`**

Render each of the 4 managers via `renderToStaticMarkup` and assert:
- `ShowcaseManager`: uses `xl:grid-cols-12` split (`xl:col-span-5` sticky left upload card with `xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto`, `xl:col-span-7` right gallery list), Typeform purple/plum left-right badges (`ฝั่งซ้าย (คี่)`, `ฝั่งขวา (คู่)`), and zero legacy `bg-cyan-` / `border-slate-` / `bg-slate-900`.
- `LinksManager`: uses `xl:grid-cols-12` split (`xl:col-span-5` sticky left create card with `xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto`, `xl:col-span-7` right `2xl:grid-cols-2` cards grid), lavender icon tiles (`bg-[#F7EDFC] text-[#8A45A3]`), and zero legacy `cyan-600` / `bg-slate-900`.
- `SettingsManager`: uses `xl:grid-cols-12` 2-column split (`xl:col-span-7` text sections on left, `xl:col-span-5` Cloudinary video & sticky save bar on right), imports and uses `mergeExternalSettings` (source contract check), preserves all `settings-featured-video-*` IDs and copy, and zero legacy `cyan-600` / `bg-slate-900`.
- `SecurityManager`: uses `xl:grid-cols-12` split (`xl:col-span-7` Change Password form + `xl:col-span-5` deep plum `#2A222B` Active Session card + Sign Out card), and zero legacy `cyan-600` / `bg-slate-900`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/admin-redesign.test.ts tests/unit/featured-video-admin.test.ts`
Expected: FAIL on the new `admin-redesign.test.ts` assertions (legacy stacked layouts & `slate`/`cyan` classes).

- [ ] **Step 3: Upgrade all 4 managers to Typeform Light & full-width split workspaces**

- **`ShowcaseManager.tsx`:** Convert outer wrapper to `grid grid-cols-1 items-start gap-6 xl:grid-cols-12`. Left `xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-[96px] xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto` hosts the Upload card (lavender dropzone, `#8A45A3` focus rings, `#F3E6F8`/`#2A222B` preset chips, `.tf-btn-primary` CTA). Right `xl:col-span-7 2xl:col-span-8` hosts the Gallery header (purple/plum odd/even legend) + showcase cards (`rounded-[24px]`, `#FFFFFF`, `#E5E1E5`, `min-h-[40px]` action controls, rose delete button).
- **`LinksManager.tsx`:** Convert outer wrapper to `grid grid-cols-1 items-start gap-6 xl:grid-cols-12`. Left `xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-[96px] xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto` hosts Create Link card with purple `IconPicker` (`border-[#8A45A3] bg-[#F7EDFC]` active). Right `xl:col-span-7 2xl:col-span-8` hosts responsive `grid grid-cols-1 gap-4 2xl:grid-cols-2` (cards entering inline edit span `2xl:col-span-2`), lavender icon tile (`bg-[#F7EDFC] text-[#8A45A3]`), Typeform inputs & buttons.
- **`SettingsManager.tsx`:** Replace wholesale `useEffect` reset with a `prevSettingsRef` + `mergeExternalSettings` non-destructive sync (recomputing `localDraft` from state + `prevSettingsRef.current` → `settings` so saving Announcement via Quick Modal updates only clean fields and preserves any unsaved text in Hero/Video/Sections). Arrange into `grid grid-cols-1 items-start gap-6 xl:grid-cols-12`: Left `xl:col-span-7 space-y-6` (Hero & Brand, Announcement Banner, Sections & Footer); Right `xl:col-span-5 space-y-6` (Featured Video Cloudinary card + sticky Save/Reset summary card). Keep every existing field `id`, Thai label, warning banner copy, and `<video>` preview untouched for `tests/unit/featured-video-admin.test.ts`.
- **`SecurityManager.tsx`:** Upgrade `grid gap-6 xl:grid-cols-12`: Left `xl:col-span-7` Change Password card in Typeform Light (`.tf-btn-primary` submit, `#8A45A3` focus rings, `44px` inputs); Right `xl:col-span-5` Deep Plum `#2A222B` Active Session card (with emerald online dot `#30C963`, username, and multi-device session revocation notice) + clean white/rose Sign Out card.

- [ ] **Step 4: Run tests to verify Task 5 passes**

Run: `npx vitest run tests/unit/admin-redesign.test.ts tests/unit/featured-video-admin.test.ts tests/unit/admin-ui-helpers.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 5**

```powershell
git add src/components/admin/ShowcaseManager.tsx src/components/admin/LinksManager.tsx src/components/admin/SettingsManager.tsx src/components/admin/SecurityManager.tsx tests/unit/admin-redesign.test.ts
git commit -m "feat: upgrade all 4 admin managers to full-width split workspaces and Typeform Light design"
```

---

### Task 6: Full Automated Verification, Whole-Branch Review, and Live Browser QA

**Files:**
- Verify all touched files across `src/app/globals.css`, `src/components/admin/*`, `tests/unit/*`

- [ ] **Step 1: Run complete static & unit test suite**

Run:
```powershell
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { npm test }
```
Expected: 0 TypeScript errors, 0 ESLint warnings/errors, all Vitest suites passing.

- [ ] **Step 2: Run production build check (stopping any running `next dev` first to avoid Prisma DLL lock on Windows)**

Run:
```powershell
npm run build
```
Expected: `prisma generate && next build` succeeds with exit code 0.

- [ ] **Step 3: Fresh whole-branch review (`Model: "pro"` / independent review)**

Review `3456557..HEAD` against `docs/superpowers/specs/2026-12-06-admin-login-redesign-design.md`, this plan, and all 5 Review Focus items. Fix any Critical/Important findings via TDD in one pass.

- [ ] **Step 4: Live Interactive Browser QA (`1440×900`, `768×1024`, `375×812`)**

Start PostgreSQL (`docker start commucenter-pg`) + `npm run dev` on `http://localhost:3000`, then inspect in the live browser subagent:
1. **`/admin/login` at `1440×900` & `375×812`:** Verify 50/50 split on desktop, compact above-the-fold form on mobile, submit wrong password to confirm inline alert, then sign in with valid admin credentials (`admin` / password from `.env` — read safely from local dev test credentials without echoing secrets in output).
2. **`/admin` at `1440×900`:**
   - Verify full edge-to-edge width (no `max-w-6xl` margin gap), sticky `264px` left sidebar, and split left/right panes on all 4 tabs (`Showcase`, `Links`, `Settings`, `Security`).
   - Verify dead-center **Announcement Spotlight Pill** in the Top Command Bar → click to open `AnnouncementQuickModal` → verify live preview updates → save → verify **Center-Screen Spotlight Feedback Notification** appears dead-center with green checkmark, progress countdown bar, and `รับทราบ` button → dismiss cleanly.
   - Trigger a validation error (e.g., submit empty showcase form) → verify center-screen red Error Spotlight Notification appears and `Escape` dismisses it cleanly.
3. **`/admin` at `768×1024` & `375×812`:** Verify mobile drawer opens/closes cleanly, Announcement pill sits cleanly on its dedicated centered row with zero crowding, and confirm `0` horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`), zero clipped Thai text, and `0` console/page errors across all viewports.
4. Clean up any temporary test edits (restore announcement text if modified) and stop the dev server cleanly.
