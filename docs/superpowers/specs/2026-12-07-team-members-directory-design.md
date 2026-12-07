# `[UI-005]` Team Members Directory & Admin CRUD — Design Specification

- **Date:** 2026-12-07
- **Collaborators:** ChatGPT Codex (`UX/UI Lead`, session `01a24ff7-da27-7ae2-9718-4e599934246e`) & Antigravity (`Backend, QA Gatekeeper & Integrator`)
- **Status:** Approved by User (seed 4 sample members idempotently)

---

## 1. Objective

Add a **Team Members Directory (`สมาชิกทีม`)** section at the bottom of the public portal (`/`) with editorial framed member portraits and structured member metadata, paired with full CRUD management (`จัดการสมาชิกทีม`) inside `/admin` so administrators can add, upload/replace/remove portraits, edit, reorder, hide/show, and delete team members safely.

---

## 2. Public Portal Design (`/`)

- **Placement & Surface Alternation:**
  - Rendered as `<TeamMembersSection />` (`id="team"`) inside `<main>` right between `ToolsMarqueeSection` (`#FFFFFF`) and `Footer` (`#FAF9FB`).
  - Uses `#F5F3F6` subtle neutral band for clean vertical separation.
  - Conditional `#team` anchor link (`สมาชิกทีม`) is shown in `Navbar` when visible members > 0; when visible members = 0, both the entire `#team` section and `#team` Navbar link are hidden (zero empty-state clutter on `/`).
- **Header:**
  - Centered `PortalHeadingReveal` with `TEAM MEMBERS` eyebrow (`#8A45A3`, `font-display font-semibold tracking-[0.08em] uppercase`), `<h2>` `"สมาชิกทีม"` (`font-display font-semibold leading-[1.28] text-[#2A222B]`), and optional concise subtitle (`text-[#5E5560]`).
- **Responsive Grid (`max-w-[1280px]`):**
  - `1440px` (Desktop `lg+`): 4 columns, `gap-6` (`24px`), vertical card layout (portrait above text).
  - `768px` (Tablet `sm`/`md`): 2 columns, `gap-5` (`20px`), `24px` gutters, vertical card layout.
  - `375px` (Mobile `< sm`): 1 column, `gap-3` (`12px`), `16px` gutters, **horizontal card layout** with `96×120px` (`4:5`) portrait beside text.
- **Editorial Member Card (`src/components/portal/TeamMemberCard.tsx`):**
  - Shared single component between `/` and `/admin` live preview.
  - Card container: `rounded-[20px] border border-[#E5E1E5] bg-white`, subtle hover border `#D5CED7` (`[@media(hover:hover)_and_(pointer:fine)]:hover:border-[#D5CED7]`), informational cards are **not** in keyboard tab order.
  - Portrait mat: `8px` (`p-2`) white inset framing a `4:5` (`aspect-[4/5]`) portrait window with `rounded-[12px] border border-[#D5CED7] overflow-hidden bg-[#F7EDFC]`.
  - Image rendering: `<img alt="" className="h-full w-full object-cover object-top" />` (`alt=""` because the adjacent heading names the member). Broken or missing images fall back cleanly to a grapheme-aware (`Intl.Segmenter`) 1–2 character monogram (`#8A45A3` on `#F7EDFC`, `aria-hidden="true"`).
  - Content hierarchy:
    1. Display name (`font-display font-semibold leading-[1.3] text-[#2A222B]`, wraps naturally — no truncation)
    2. Role (`text-sm leading-[1.55] text-[#5E5560]`, wraps naturally)
    3. Optional department pill (`rounded-full bg-[#F3E6F8] px-2.5 py-0.5 text-xs font-medium text-[#7A3B91]`, wraps naturally)
    4. Optional short bio (`line-clamp-2 text-xs leading-[1.6] text-[#5E5560]`, `letter-spacing: 0`)

---

## 3. Admin Studio Design (`/admin`)

- **Navigation Integration:**
  - New tab `id: "members"`, icon `Users`, label **`จัดการสมาชิกทีม`**, positioned immediately after `"จัดการรูปผลงานทีม"` (`showcase`) and before `"จัดการลิงก์โปรเจกต์"` (`links`), displaying total member count badge.
  - Live Snapshot card in sidebar includes visible/total members counter (`สมาชิกทีมแสดง`).
- **Workspace Layout (`src/components/admin/TeamMembersManager.tsx`):**
  - `xl:grid-cols-12` split workspace: left sticky scrollable form (`xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-[96px] xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto`) and right roster list (`xl:col-span-7 2xl:col-span-8`); stacked on `768px` and `375px`.
  - Single Create/Edit form with **live `TeamMemberCard` preview** above/beside inputs.
  - Photo upload is **optional** (JPG/PNG/WebP `<= 4 MB`, rejects SVG both client-side and server-side via magic bytes). Supports selecting a new photo, replacing an existing photo, or removing the photo (falling back to monogram). Changes preview immediately and commit only on Save; failed Save preserves draft and published photo.
  - Clicking **แก้ไข** loads the member into the form and focuses the Name input (`#member-name`).
  - Roster rows show `4:5` thumbnail or monogram, name, role, optional department pill, explicit visibility badge (`แสดงบนหน้าเว็บ` / `ซ่อนชั่วคราว`), and `>= 44×44px` mobile touch targets for Up/Down reorder (disabled at boundaries and while reordering), Hide/Show (preserves order), Edit, and Delete.
  - Empty roster displays an explicit CTA button **`เพิ่มสมาชิกคนแรก`** that focuses the Name input.
- **Delete Safety & Accessibility:**
  - Uses `ConfirmDialog` naming the target member (`ยืนยันการลบสมาชิก "${member.name}"`), focusing Cancel first, with `document.body.style.overflow = "hidden"` body scroll lock + restoration, `Escape` close, `Tab` focus trap, and `onPointerDown` backdrop guard.
  - After successful deletion, moves focus cleanly to the next remaining row's action button (or previous row if last was deleted, or the roster heading if empty).

---

## 4. Data Model, Seed & Hardened APIs

- **Prisma Model (`prisma/schema.prisma`):**
  - `TeamMember`: `id` (`cuid`), `name` (`String`), `role` (`String`), `department` (`String?`), `bio` (`String?`), `imageUrl` (`String?`), `storageKey` (`String?`), `sortOrder` (`Int @default(0)`), `isVisible` (`Boolean @default(true)`), `createdAt`, `updatedAt`, `@@index([sortOrder])`.
- **Idempotent Seed (`prisma/seed.ts`):**
  - Seeds 4 Thai sample team members when `db.teamMember.count() === 0` (`imageUrl: null`, `storageKey: null`, `sortOrder: 1..4`, `isVisible: true`) so the framed member grid renders immediately on `/` and can be edited/replaced/deleted in `/admin`.
- **API Endpoints:**
  - `GET /api/admin/members` — list all members ordered by `sortOrder asc, createdAt asc`.
  - `POST /api/admin/members` — `multipart/form-data`, optional `file` validated via magic bytes (`<= 4 MB`, JPG/PNG/WebP only), stored via `getStorageAdapter()`, rolled back if DB create fails.
  - `PATCH /api/admin/members/[id]` — supports both `application/json` (quick toggle/metadata) and `multipart/form-data` (edit + optional photo upload/replace or `removePhoto=true`). Rolls back newly uploaded file if DB update fails; deletes replaced/removed `storageKey` **only after** `prisma.teamMember.update` succeeds.
  - `DELETE /api/admin/members/[id]` — deletes DB record first, then performs best-effort cleanup of `storageKey`.
  - `POST /api/admin/members/reorder` — atomic `prisma.$transaction` via `executeTransactionalReorder`.
- **Resilience (`P2021` Table-Not-Pushed Guard):**
  - `getPortalData()` and `src/app/admin/page.tsx` gracefully fall back to `[]` with a console warning when Prisma specifically throws `P2021` (schema not yet pushed to Cloud PostgreSQL), preventing production downtime while `/api/admin/members*` returns HTTP `503` with a clear Thai instruction to run `npx prisma db push`.
