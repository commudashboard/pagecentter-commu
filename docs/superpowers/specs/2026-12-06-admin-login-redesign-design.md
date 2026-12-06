# Design Spec: Login & Full-Width Admin Redesign with Center Spotlight Notifications

**Date:** 2026-12-06  
**Project:** `Communication_center` (`d:\commucenter`)  
**Selected Approach:** Approach 1 — Typeform Light Editorial Studio (Sticky Left Sidebar + Edge-to-Edge Split Workspace + Dual Center Notification System)  
**Status:** Approved

---

## 1. Intent & Why

The public portal (`/`) has already been upgraded to the **Typeform-inspired Light Editorial theme** (`#FAF9FB`, `#F7EDFC`, `#2A222B`, `#8A45A3`, `Instrument Serif` + `Noto Serif Thai` + `IBM Plex Sans Thai`) and expanded to full screen width (`3456557`). However, the Admin experience (`/admin/login` and `/admin`) still uses the legacy Slate/Cyan theme, is constrained to a narrow `max-w-6xl` single-column stack, and hides save/error feedback in a small bottom-right toast (`fixed right-4 bottom-4`) that is easy to miss on wide screens.

This redesign achieves three user goals:
1. **Unified Visual Identity:** Bring `/admin/login` and `/admin` (all 4 management tabs + dialogs) into the exact Typeform Light Editorial design system used on `/`.
2. **Full Left-to-Right Screen Utilization:** Remove the `max-w-6xl` cap on `/admin` and organize the backoffice as an edge-to-edge studio — sticky left navigation rail + wide split-pane workspaces where create/upload forms sit side-by-side with live item lists/previews.
3. **Unmistakable Center-Screen Notifications (Both Forms):**
   - **Center Spotlight Feedback Notification:** Replace the small bottom-right toast with an eye-catching, center-screen floating notification card with status halo, progress countdown, and clear dismiss button whenever an action succeeds or fails.
   - **Center Topbar Announcement Quick-Control Button:** Place a bold, high-contrast "ประกาศแจ้งเตือนหน้าเว็บ" (Site Announcement) pill button dead-center in the Admin top bar so admins can see live announcement status and edit/toggle it immediately via a quick modal from any tab.

---

## 2. 4-Line UI/UX Design Brief

1. **Direction:** **Typeform Light Editorial Studio** — warm porcelain ground (`#FAF9FB`), soft lavender washes (`#F7EDFC`), crisp white cards (`#FFFFFF`), plum-charcoal primary controls (`#2A222B`), and editorial purple accents (`#8A45A3`) directly continuing the public portal's brand DNA.
2. **Palette Tokens (`.admin-theme` in `src/app/globals.css`):**
   - `--admin-bg: #FAF9FB` · `--admin-bg-subtle: #F5F3F6` · `--admin-lavender: #F7EDFC`
   - `--admin-surface: #FFFFFF` · `--admin-tile-hover: #EFEBF0`
   - `--admin-border: #E5E1E5` · `--admin-border-strong: #D5CED7`
   - `--admin-ink: #2A222B` · `--admin-ink-muted: #5E5560`
   - `--admin-accent: #8A45A3` · `--admin-accent-bright: #A25FBA` · `--admin-accent-soft: #F3E6F8` · `--admin-accent-ink: #FFFFFF`
   - `--admin-success: #15803D` · `--admin-warn: #B45309` · `--admin-danger: #BE123C`
3. **Typography Pairing:** `Instrument Serif` + `Noto Serif Thai` for editorial display headings (`line-height: 1.32`, `letter-spacing: 0`), `IBM Plex Sans Thai` for body/labels/forms (`line-height: 1.6`, `letter-spacing: 0`), `Space Grotesk` + `IBM Plex Sans Thai` for eyebrows/badges/counts (`font-variant-numeric: tabular-nums`).
4. **Signature Layout Detail:** Full-viewport edge-to-edge split workspace (`264px` sticky left rail + fluid `12`-column left/right split per tab) anchored by a dead-center **Announcement Spotlight Pill** in the top command bar and a spring-animated **Center Spotlight Feedback Card** for all save/upload/delete/error events.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| --- | --- | --- | --- |
| **1. Typeform Light Editorial Studio (Left Sidebar + Full-Width Split Workspace)** | Full-screen 50/50 Login; edge-to-edge Admin with sticky `264px` left nav rail, center topbar Announcement button, split-pane forms/lists per tab, and center-screen Spotlight feedback card. | Uses `264px` on desktop for the sidebar (collapses to drawer on `< lg`), but keeps the top bar uncluttered and pairs create forms beside live lists seamlessly. | **Selected** |
| **2. Full-Bleed Top Bar + Wide Split Canvas (No Sidebar)** | Keeps all 4 tabs + announcement button in a single full-width top bar so content gets 100% width underneath. | Crowds the header on `1280px` laptops (brand + 4 tabs + center announcement pill + actions) and feels less structured as a studio dashboard. | Rejected |
| **3. Dual-Contrast Command Deck (Dark Plum Login & Chrome + Light Content)** | Deep `#2A222B` login and dark sidebar/topbar framing light content cards. | Strong separation between portal and admin, but Login feels visually disconnected from the bright Typeform public portal. | Rejected |

---

## 4. Detailed Screen & Component Design

### 4.1 Admin Login Page (`/admin/login` — `src/components/admin/LoginForm.tsx`)
- **Layout:** Full-viewport 2-column split (`min-h-screen w-full lg:grid lg:grid-cols-12`), zero dead whitespace box around a narrow card.
  - **Left Editorial Brand Column (`lg:col-span-6`, `bg-[#F7EDFC]` with the portal's diagonal soft-white `#FAF9FB` geometric SVG spotlight):**
    - Top bar: Back to Portal link (`กลับสู่หน้าพอร์ทัลหลัก`, `min-h-[44px]`).
    - Main hero content: Brand icon tile (`#2A222B` + `Radio`), uppercase eyebrow `ADMIN COMMAND STUDIO`, large Serif display heading (`จัดการพอร์ทัล Communication_center`), concise Thai subtitle.
    - Deep Plum Security Telemetry Card (`bg-[#2A222B] text-[#FAF9FB] rounded-[24px]`, echoing `HeroSection`'s Portal Snapshot): shows 3 concise real security facts (`เซสชันปลอดภัย 12 ชม.`, `จำกัดลองรหัสผิดอัตโนมัติ`, `ตรวจไฟล์รูปภาพ Magic Bytes`).
  - **Right Form Column (`lg:col-span-6`, `bg-[#FAF9FB]` centered form area with generous breathing room):**
    - Clean elevated card (`bg-white border border-[#E5E1E5] rounded-[28px] p-7 sm:p-10 shadow-[0_24px_60px_-28px_rgba(42,34,43,0.16)] w-full max-w-lg`).
    - Heading (`เข้าสู่ระบบผู้ดูแลระบบ`) + Protected Admin pill badge (`#F3E6F8` / `#8A45A3`).
    - Inline error/lockout banner (`role="alert"`) with `tabular-nums` countdown when HTTP `429` occurs.
    - Username & Password inputs (`min-h-[48px]`, `rounded-xl`, border `#D5CED7`, focus ring `#8A45A3`), `>= 44×44px` show/hide password toggle button.
    - Full-width `.tf-btn-primary` submit button (`min-h-[48px]`) covering default, hover, focus-visible, active, loading (`Loader2`), lockout-disabled, and error states.
  - **Mobile (`375px`):** Stacks cleanly — compact lavender brand header strip at top (hides redundant desktop telemetry cards so login form appears above the fold) + full-width form card below.

### 4.2 Full-Width Admin Shell (`src/components/admin/AdminDashboard.tsx`)
- **Viewport Shell:** `min-h-screen w-full bg-[#FAF9FB] text-[#2A222B]` wrapped in `<MotionConfig reducedMotion="user">`. **No `max-w-6xl` container anywhere.**
- **Left Navigation Rail (`w-[264px] shrink-0 hidden lg:flex` sticky `h-screen top-0`):**
  - Surface: `#FFFFFF` with right border `1px solid #E5E1E5`.
  - Brand header: `#2A222B` `Radio` emblem + `Communication_center` (`font-display`) + `Admin Studio` eyebrow (`#8A45A3`).
  - Vertical tab navigation (`role="tablist"`, `aria-orientation="vertical"`): 4 buttons (`min-h-[48px]`):
    1. `จัดการรูปผลงานทีม` + count pill (`showcase.length`)
    2. `จัดการลิงก์โปรเจกต์` + count pill (`links.length`)
    3. `แก้ไขข้อความหน้าเว็บ`
    4. `ความปลอดภัยบัญชี`
    - Active tab uses `bg-[#2A222B] text-white` with `#DFC4EB` badge; inactive uses `text-[#5E5560] hover:bg-[#EFEBF0] hover:text-[#2A222B]`.
  - **Portal Live Overview Mini-Card** (`bg-[#F7EDFC]/80 border border-[#E5E1E5] rounded-2xl p-4`): tabular metrics for visible/total showcase items, visible/total links, announcement ON/OFF status, and featured video ON/OFF status.
  - Footer area: Current admin username chip (`admin.username`) + Sign Out button (`min-h-[44px]`).
- **Mobile/Tablet Navigation Drawer (`< lg`):**
  - Hamburger menu button (`>= 44×44px`) in the Top Command Bar opens a smooth left slide-over drawer containing the same navigation tabs, overview stats, and logout button, with backdrop click & `Escape` close + focus management.
- **Full-Width Sticky Top Command Bar (`sticky top-0 z-30 border-b border-[#E5E1E5] bg-[#FAF9FB]/92 backdrop-blur-md`):**
  - 3-zone grid on `md+` (`grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 sm:px-6 lg:px-8 min-h-[76px]`):
    - **Left:** Mobile menu button (`lg:hidden`) + Active tab title & concise 1-line Thai description.
    - **Center (`justify-self-center`) — Prominent Announcement Quick-Control Button:**
      - High-impact interactive pill button (`min-h-[46px]`, `rounded-full`) designed to stand out immediately at the center of the Admin screen:
        - When `settings.announcementVisible` is **true**: Deep plum `#2A222B` pill with `#A25FBA` gradient ring border, animated live emerald indicator dot (`#30C963`, static under `prefers-reduced-motion`), lavender `Megaphone` icon badge, label `ประกาศแจ้งเตือน: เปิดแสดง` + short truncated snippet of `announcementText` (hidden on small screens), and a crisp white/lavender `แก้ไขด่วน` chip.
        - When `settings.announcementVisible` is **false** (or text empty): Warm amber-tinted high-contrast pill (`bg-[#FEF3C7] border-[#F59E0B]/60 text-[#78350F]`) with amber dot, `Megaphone` icon, label `ประกาศแจ้งเตือน: ปิดอยู่` + `เปิดใช้งาน` chip.
      - Clicking opens `AnnouncementQuickModal` (see §4.4).
    - **Right (`justify-self-end`):** `เปิดดูหน้าเว็บจริง` (`.tf-btn-secondary`, opens `/` in new tab) + compact Sign Out button (`lg:hidden` or icon+label).
  - On `< lg` (`375px`–`1023px`, including `768px` tablet): Row 1 has menu toggle + active tab title + quick portal button; Row 2 directly below displays the full-width centered Announcement Quick-Control Button so there is never crowding or horizontal overflow at `375px` or `768px`. On `lg+` (`>= 1024px`), all 3 zones sit cleanly in one row (`grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`).

### 4.3 Center-Screen Spotlight Notification (`src/components/admin/AdminNotificationCenter.tsx`)
- Replaces the legacy bottom-right toast in `AdminDashboard.tsx`.
- **Placement & Presence:** Fixed dead-center of the screen (`fixed inset-0 z-[60] flex items-center justify-center p-4` — layered above `z-50` modals like `ConfirmDialog` and `AnnouncementQuickModal` so errors triggered inside modals are always visible) with a soft translucent scrim (`bg-[#2A222B]/25 backdrop-blur-[2px]`) that dismisses the notification on click so the user sees it immediately and can resume work in one click or wait for auto-dismiss.
- **Escape Key Layering (Builder Call):** When the notification is visible on top of an open modal, pressing `Escape` closes only the notification first (using capture-phase keydown with `stopImmediatePropagation`) without dismissing the underlying modal.
- **Visual Design:**
  - Floating spotlight card (`w-full max-w-md overflow-hidden rounded-[28px] bg-white border-2 shadow-[0_32px_80px_-18px_rgba(42,34,43,0.36)]`):
    - **Success (`tone === "success"`):** Top emerald bar (`#16A34A`), border `#86EFAC`, centered large circular emerald halo icon (`CheckCircle2`), eyebrow `ดำเนินการสำเร็จ`, message in bold `#2A222B` (`text-base sm:text-lg leading-[1.6]`), prominent `.tf-btn-primary` **"รับทราบ"** button (`min-h-[44px]`), and subtle top-right `X` close button (`44×44px` hit target).
    - **Error (`tone === "error"`):** Top rose bar (`#E11D48`), border `#FDA4AF`, centered large circular rose halo icon (`AlertCircle`), eyebrow `ไม่สามารถดำเนินการได้`, message in bold `#2A222B`, prominent high-contrast rose **"รับทราบ / ปิด"** button (`bg-[#BE123C] text-white hover:bg-[#9F1239]`).
  - **Auto-Dismiss Progress Bar:** Smooth CSS scaleX countdown bar along the bottom edge (`4500ms` for success, `7000ms` for error). Hovering or focusing inside the card pauses both the timer and the progress bar; leaving resumes cleanly.
  - **Motion:** GPU-composited Framer Motion spring pop (`scale: 0.92 → 1`, `y: 16 → 0`, `opacity: 0 → 1`) with `AnimatePresence`, disabled smoothly under `prefers-reduced-motion`.
  - **Accessibility:** `role={toast.tone === "error" ? "alert" : "status"}`, `aria-live={toast.tone === "error" ? "assertive" : "polite"}`, `Escape` key dismisses, visible `#8A45A3` `:focus-visible` outlines. (Does NOT steal focus away from inputs on background saves unless user tabs/clicks, keeping form workflows fluid.)

### 4.4 Announcement Quick-Edit Modal (`src/components/admin/AnnouncementQuickModal.tsx`)
- Triggered by the center topbar Announcement Quick-Control Button from any tab.
- **Contents:**
  - Header with lavender `Megaphone` icon badge, title `จัดการแถบประกาศแจ้งเตือนหน้าเว็บ`, close `X` button.
  - **Live Mini-Preview Box** (`bg-[#F7EDFC] rounded-2xl p-4`): renders the exact pill badge style from `HeroSection.tsx` live as the admin types or toggles visibility (or shows a muted "แถบประกาศถูกซ่อนบนหน้าแรก" preview when toggled off).
  - **Visibility Toggle Switch** (`role="switch"`, `aria-checked`, `min-h-[44px]`): clear ON/OFF switch for `เปิดแสดงแถบประกาศบนหน้าแรก`.
  - **Announcement Text Input / Textarea** (`maxLength={300}` + live `tabular-nums` counter `0/300`).
  - **Actions:** `ยกเลิก` (`.tf-btn-secondary`) and `บันทึกประกาศทันที` (`.tf-btn-primary` with `Loader2` loading state).
- **API & State Synchronization:**
  - Calls existing `PATCH /api/admin/settings` with `{ announcementVisible, announcementText: announcementText.trim() }` (supported natively by `updateSettingsSchema`).
  - Handles `401` via `onUnauthorized()`, errors via `onNotify("error", ...)`, and success by updating `AdminDashboard`'s `settings` state, closing the modal, and triggering the Center Spotlight Notification (`"อัปเดตแถบประกาศแจ้งเตือนหน้าเว็บเรียบร้อยแล้ว"`).
  - **Non-destructive sync with `SettingsManager`:** Update `SettingsManager` so when `settings` props change externally (e.g., via `AnnouncementQuickModal`), only fields whose previous saved value matched the local state (clean fields) are synced — preserving any unrelated unsaved edits the admin may have typed in `SettingsManager`!
- **Accessibility:** Full modal focus trap (`Tab` / `Shift+Tab`), `Escape` to close (when not saving), backdrop click to close, restores focus to the topbar Announcement button on close.

### 4.5 Full-Width Left–Right Split Layouts for All 4 Tabs & ConfirmDialog

1. **Tab 1 — `ShowcaseManager.tsx` (จัดการรูปผลงานทีม):**
   - Edge-to-edge split grid: `grid grid-cols-1 gap-6 xl:grid-cols-12 items-start`.
   - **Left Column (`xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-[96px] xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto`):** Upload New Showcase card (`rounded-[24px] bg-white border border-[#E5E1E5] p-6`). Lavender drag-and-drop zone (`border-[#D5CED7] hover:border-[#8A45A3] bg-[#FAF9FB]`), preview with file size, metadata fields, preset category pills, visibility toggle, `.tf-btn-primary` upload CTA.
   - **Right Column (`xl:col-span-7 2xl:col-span-8`):** Gallery list header with left/right placement legend (`ฝั่งซ้าย (คี่)` in `#F3E6F8`/`#7A3B91` purple badge, `ฝั่งขวา (คู่)` in `#2A222B`/`#FAF9FB` plum badge) + full-width list of showcase item cards with crisp 16:9 image, inline edit panel, move up/down, hide/show, and delete buttons (`min-h-[40px]` desktop / `min-h-[44px]` mobile).

2. **Tab 2 — `LinksManager.tsx` (จัดการลิงก์โปรเจกต์):**
   - Edge-to-edge split grid: `grid grid-cols-1 gap-6 xl:grid-cols-12 items-start`.
   - **Left Column (`xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-[96px] xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto`):** Create Project Link form card (`rounded-[24px] bg-white border border-[#E5E1E5] p-6`), Typeform purple `IconPicker` (active: `border-[#8A45A3] bg-[#F7EDFC] text-[#2A222B]` with `#8A45A3` icon tile), checkboxes, `.tf-btn-primary` submit CTA.
   - **Right Column (`xl:col-span-7 2xl:col-span-8`):** Responsive card grid (`grid-cols-1 2xl:grid-cols-2 gap-4`; when a card enters inline edit mode, it spans `2xl:col-span-2` so edit fields stay spacious). Each card mirrors `ProjectHubSection`'s lavender icon badge (`bg-[#F7EDFC] text-[#8A45A3]`), displays URL chip + test link + reorder/visibility/edit/delete controls.

3. **Tab 3 — `SettingsManager.tsx` (แก้ไขข้อความหน้าเว็บ):**
   - Full-width 2-column grid (`grid grid-cols-1 gap-6 xl:grid-cols-12 items-start`):
   - **Left Column (`xl:col-span-7 space-y-6`):** Hero & Brand card + Announcement card + Sections & Footer card.
   - **Right Column (`xl:col-span-5 space-y-6`):** Featured Video (Cloudinary) card (preserving all existing field IDs, labels, amber empty-URL warning, `<video>` preview, and 3-step guide so `tests/unit/featured-video-admin.test.ts` continues passing untouched) + Sticky Save/Reset Bar (`xl:sticky xl:bottom-6`) showing clear dirty status indicator (`มีการแก้ไขที่ยังไม่ได้บันทึก` in amber vs `เผยแพร่ล่าสุดแล้ว` in emerald).

4. **Tab 4 — `SecurityManager.tsx` (ความปลอดภัยบัญชี):**
   - Full-width 2-column grid (`grid grid-cols-1 gap-6 xl:grid-cols-12 items-start`):
   - **Left Column (`xl:col-span-7`):** Change Password card in Typeform Light (`rounded-[24px] bg-white border border-[#E5E1E5] p-6 sm:p-7`), live length & confirm-match feedback, `.tf-btn-primary` save button.
   - **Right Column (`xl:col-span-5 space-y-5`):** Deep Plum Active Session card (`bg-[#2A222B] text-[#FAF9FB] rounded-[24px] p-6`, echoing `HeroSection` Snapshot Card) showing active username, live green dot, and automatic multi-device session revocation notice + Sign Out card (`rounded-[24px] bg-white border border-[#FECDD3] p-6`).

5. **`ConfirmDialog.tsx`:**
   - Restyled to Typeform Light (`rounded-[28px] bg-white border border-[#E5E1E5] shadow-[0_32px_80px_-20px_rgba(42,34,43,0.35)]`, backdrop `bg-[#2A222B]/45 backdrop-blur-xs`, `.tf-btn-secondary` cancel button, high-contrast rose `#BE123C` confirm button). Preserves existing focus trap, `Escape` handling, and focus restoration completely.

---

## 5. Non-Goals, Constraints & Builder Latitude

- **Non-goals:**
  - Do NOT modify PostgreSQL / Prisma schema (`prisma/schema.prisma`).
  - Do NOT add new npm dependencies (use existing Tailwind CSS v4, `framer-motion`, `lucide-react`, `zod`).
  - Do NOT modify authentication logic, rate limiting, CSRF checks, magic-byte upload validation, or public portal `/` components.
- **Constraints:**
  - Every interactive state (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `empty`, `error`) must be explicitly styled and WCAG AA compliant (`>= 4.5:1` text contrast, `>= 3:1` borders/icons, `>= 44×44px` touch targets on mobile).
  - Thai typography rules strictly enforced (`line-height: 1.55–1.7` body, `>= 1.28` headings, `letter-spacing: 0` on Thai runs, `overflow-wrap: break-word`).
  - Zero horizontal overflow at `375px`, `768px`, and `1440px`.
  - All existing automated tests (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) must pass, plus new unit tests covering the Center Spotlight Notification, Announcement Quick Modal, and non-destructive Settings sync.
- **Left to Builder:** Exact Tailwind utility tuning for intermediate breakpoints (`md`/`lg`/`2xl`), subtle shadow blur values, and CSS keyframe naming inside `.admin-theme` in `src/app/globals.css`.
