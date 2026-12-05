# Apple-Style Showcase Hover Pill & Lightbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Apple's two-stage hover expanding pill (`+` → `คลิกเพื่อดูรูปภาพ`) and click-to-open full-image Lightbox modal with Apple's signature bottom-center bouncing `✕` close button to `TeamShowcaseSection`.

**Architecture:** Add strictly GPU-composited Framer Motion variant factories (`opacity`, `x`, `y`, `scale` only) to `src/lib/motion.ts`. Build a focused, accessible `ShowcaseLightbox` component (`src/components/portal/ShowcaseLightbox.tsx`) using `AnimatePresence`, Escape/backdrop dismissal, body scroll lock, and `Tab` focus trapping, then wire the two-stage hover pill (`+` spring pop-up → horizontal frosted glass expansion revealing `คลิกเพื่อดูรูปภาพ`) and click opener into `TeamShowcaseSection.tsx`.

**Tech Stack:** Next.js 15 (App Router, React 19), TypeScript, Tailwind CSS v4, Framer Motion 14, Lucide React, Vitest (`environment: "node"`, `react-dom/server`).

**Spec:** `docs/superpowers/specs/2026-12-06-apple-showcase-lightbox-design.md`

## Global Constraints

- Zero new npm packages — use existing `framer-motion` and `lucide-react`.
- Every Framer Motion `Variants` object in `src/lib/motion.ts` MUST animate ONLY GPU-composited keys (`opacity`, `x`, `y`, `z`, `scale`, `scaleX`, `scaleY`, `rotate*`), never layout/filter properties (`width`, `height`, `padding`, `margin`, `filter`, `backdropFilter`), matching `tests/unit/portal-motion.test.ts`.
- Exact Thai prompt label on hover pill: `คลิกเพื่อดูรูปภาพ`.
- Portal palette alignment: frosted dark glass (`#2A222B`/`#3A353D`), portal accent `#8A45A3` on circular `+` badge, `#DFC4EB` `:focus-visible` outlines, Thai `line-height >= 1.55`, `letter-spacing: 0`, and `>= 44×44px` close button target (`48×48px`).
- Scoped strictly to `TeamShowcaseSection` (no DB schema changes, no Admin changes, no `ToolsMarqueeSection` changes).

## Review Focus

1. **Rapid hover enter/leave across multiple showcase cards** must cancel any pending stage-2 expansion timer cleanly on mouse leave / unmount so a pill never flickers open after the cursor has already left the image — pinned in Task 2.
2. **All new Framer Motion variants (`createApplePillVariants`, `createAppleLightboxBackdropVariants`, `createAppleLightboxModalVariants`, `createAppleCloseButtonVariants`)** must pass `assertGpuOnlyVariant` with zero layout/filter keys — pinned in Task 1.
3. **Keyboard-only and reduced-motion users** must be able to Tab to a showcase image (revealing the pill without waiting on hover), open the Lightbox with Enter/Space, stay focus-trapped inside the modal, close via `Escape` or the `✕` button, and return focus cleanly to the triggering image button — pinned in Task 2 and Task 3.
4. **Body scroll lock cleanup on modal close or sudden unmount** must always restore `document.body.style.overflow` to its prior value so the page never freezes vertically — pinned in Task 2.
5. **Tall portrait or ultra-wide uploaded showcase photos inside the Lightbox on `1440×900` and `375×812`** must fit inside the viewport (`object-contain`, bounded `max-h`) without pushing the bottom-center bouncing `✕` button off-screen or causing horizontal overflow — pinned in Task 2 and Task 4 visual verification.

---

## File Map

- **Modify:** `src/lib/motion.ts` — add GPU-composited Apple spring variant factories for hover pill, pill label, lightbox backdrop, lightbox card, and bouncing `✕` close button.
- **Create:** `src/components/portal/ShowcaseLightbox.tsx` — accessible Apple-style image lightbox with `AnimatePresence`, bottom-center bouncing `✕` close button, focus trap, Escape/backdrop dismissal, and body scroll lock.
- **Modify:** `src/components/portal/TeamShowcaseSection.tsx` — convert showcase media frame into interactive button with Apple two-stage hover pill (`+` → `คลิกเพื่อดูรูปภาพ`), mobile tap hint, and `ShowcaseLightbox` integration.
- **Tests:** Update `tests/unit/portal-motion.test.ts` + create `tests/unit/showcase-lightbox.test.ts`.

---

### Task 1: GPU-Composited Apple Spring Motion Variants (`src/lib/motion.ts`)

**Files:**
- Modify: `src/lib/motion.ts:1-89`
- Test: `tests/unit/portal-motion.test.ts:1-106`

**Interfaces:**
- Produces (`src/lib/motion.ts`):
  - `APPLE_PILL_EXPAND_DELAY_MS = 140`
  - `createApplePillVariants(): Variants` (`hidden`, `visible`, `exit` — `opacity`, `y`, `scale`)
  - `createApplePillLabelVariants(): Variants` (`hidden`, `visible`, `exit` — `opacity`, `x`)
  - `createAppleLightboxBackdropVariants(): Variants` (`hidden`, `visible`, `exit` — `opacity`)
  - `createAppleLightboxModalVariants(): Variants` (`hidden`, `visible`, `exit` — `opacity`, `y`, `scale`)
  - `createAppleCloseButtonVariants(): Variants` (`hidden`, `visible`, `exit` — `opacity`, `y`, `scale`, delayed elastic spring bounce on `visible`)

- [ ] **Step 1: Add failing GPU-contract tests to `tests/unit/portal-motion.test.ts`**

Import `APPLE_PILL_EXPAND_DELAY_MS` and all 5 variant factories from `@/lib/motion`. Assert:
- Each factory passes `assertGpuOnlyVariant(...)` (strictly GPU-composited keys only).
- `APPLE_PILL_EXPAND_DELAY_MS` is `140`.
- `createApplePillVariants()` starts at `{ opacity: 0, y: 18, scale: 0.45 }` and settles at `{ opacity: 1, y: 0, scale: 1 }` with a spring transition.
- `createAppleCloseButtonVariants()` starts at `{ opacity: 0, y: 28, scale: 0.35 }`, settles at `{ opacity: 1, y: 0, scale: 1 }` with `type: "spring"` and positive `delay` (`> 0`), and exits with `opacity: 0`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/portal-motion.test.ts`
Expected: FAIL (`createApplePillVariants is not a function` / missing exports).

- [ ] **Step 3: Implement the 5 GPU-composited variant factories in `src/lib/motion.ts`**

Add `APPLE_PILL_EXPAND_DELAY_MS = 140` and all 5 variant factories using only `opacity`, `x`, `y`, `scale` with crisp Apple-style spring physics (`stiffness: 420–460, damping: 22–26` for pill & `✕` bounce; `stiffness: 320, damping: 28` for lightbox card; `delay: 0.14` on close button entry).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/portal-motion.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 1**

```powershell
git add src/lib/motion.ts tests/unit/portal-motion.test.ts
git commit -m "feat: add GPU-composited Apple pill and lightbox spring motion variants"
```

---

### Task 2: Apple-Style `ShowcaseLightbox` Component (`src/components/portal/ShowcaseLightbox.tsx`)

**Files:**
- Create: `src/components/portal/ShowcaseLightbox.tsx`
- Test: `tests/unit/showcase-lightbox.test.ts`

**Interfaces:**
- Consumes:
  - `createAppleLightboxBackdropVariants`, `createAppleLightboxModalVariants`, `createAppleCloseButtonVariants` from `src/lib/motion.ts` (Task 1)
  - `PortalShowcaseItem` from `src/lib/portal-data.ts`
- Produces (`src/components/portal/ShowcaseLightbox.tsx`):
  - `ShowcaseLightboxItem` (`PortalShowcaseItem & { resolvedImageSrc: string; displayIndex: number; totalCount: number }`)
  - `ShowcaseLightbox({ item, onClose }: { item: ShowcaseLightboxItem | null; onClose: () => void })`

- [ ] **Step 1: Write failing tests in `tests/unit/showcase-lightbox.test.ts`**

Test via `renderToStaticMarkup`:
- `ShowcaseLightbox` with `item={null}` renders empty markup `""`.
- `ShowcaseLightbox` with an active `ShowcaseLightboxItem` renders:
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby="showcase-lightbox-title"`
  - Full image `<img src={item.resolvedImageSrc} alt={item.title} ... object-contain ...>`
  - Item title, category, caption, and formatted counter (`01 / 03`)
  - Bottom-center circular close button with `aria-label="ปิดหน้าต่างรูปภาพ"`, `min-h-[48px]`, `min-w-[48px]`, `rounded-full`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/showcase-lightbox.test.ts`
Expected: FAIL (`Cannot find package '@/components/portal/ShowcaseLightbox'`).

- [ ] **Step 3: Implement `src/components/portal/ShowcaseLightbox.tsx`**

Implement with:
- `<AnimatePresence>` wrapping backdrop (`motion.div` with `createAppleLightboxBackdropVariants()`), centered flex layout (`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 p-4 sm:p-6`), modal card (`motion.div` with `createAppleLightboxModalVariants()`, `max-h-[78vh] w-full max-w-5xl`, uncropped `object-contain max-h-[54vh]` image + clean dark editorial caption strip), and **bottom-center Apple bouncing `✕` button** (`motion.button` with `createAppleCloseButtonVariants()`, `min-h-[48px] min-w-[48px] rounded-full border border-white/22 bg-[#3A353D]/88 text-white shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-md hover:bg-[#4C4650] hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]`).
- Backdrop click closes modal (`if (event.target === event.currentTarget) onClose()`).
- `useEffect` when `item !== null`: locks `document.body.style.overflow = "hidden"` and restores prior value on cleanup; focuses close button on open and restores focus to previously focused element on close; handles `Escape` to close and traps `Tab`/`Shift+Tab` inside the dialog container.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/showcase-lightbox.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 2**

```powershell
git add src/components/portal/ShowcaseLightbox.tsx tests/unit/showcase-lightbox.test.ts
git commit -m "feat: add Apple-style ShowcaseLightbox with bouncing close button"
```

---

### Task 3: Two-Stage Apple Hover Pill (`คลิกเพื่อดูรูปภาพ`) in `TeamShowcaseSection.tsx`

**Files:**
- Modify: `src/components/portal/TeamShowcaseSection.tsx:1-168`
- Test: `tests/unit/showcase-lightbox.test.ts` (extend with `TeamShowcaseSection` pill & button tests)

**Interfaces:**
- Consumes:
  - `APPLE_PILL_EXPAND_DELAY_MS`, `createApplePillVariants`, `createApplePillLabelVariants` from `src/lib/motion.ts` (Task 1)
  - `ShowcaseLightbox` from `src/components/portal/ShowcaseLightbox.tsx` (Task 2)
- Produces (`src/components/portal/TeamShowcaseSection.tsx`):
  - `SHOWCASE_HOVER_PILL_LABEL = "คลิกเพื่อดูรูปภาพ"`
  - `TeamShowcaseSection` updated with interactive image trigger button, two-stage hover/focus Apple pill, mobile touch `+` badge, and `ShowcaseLightbox` modal state.

- [ ] **Step 1: Add failing `TeamShowcaseSection` assertions to `tests/unit/showcase-lightbox.test.ts`**

Render `TeamShowcaseSection` with 2 items via `renderToStaticMarkup` and assert:
- `SHOWCASE_HOVER_PILL_LABEL` equals `"คลิกเพื่อดูรูปภาพ"`.
- Each showcase card renders a semantic `<button type="button"` with `aria-label="คลิกเพื่อดูรูปภาพ: <title>"` (accessible trigger for both mouse click and keyboard Enter/Space).
- Mobile touch hint badge (`md:hidden`) is present inside the button so touch users see an affordance.
- Source contract check confirming `TeamShowcaseSection.tsx` clears its hover expansion timeout on mouse leave/unmount (`clearTimeout`) and renders `<ShowcaseLightbox`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/showcase-lightbox.test.ts`
Expected: FAIL (`SHOWCASE_HOVER_PILL_LABEL` not exported / image card not yet a button).

- [ ] **Step 3: Implement two-stage Apple hover pill + Lightbox wiring in `src/components/portal/TeamShowcaseSection.tsx`**

Extract a clean internal `ShowcaseMediaCard` sub-component inside `TeamShowcaseSection.tsx`:
- Tracks `isInteractiveActive` (mouse enter / focus-visible) and `isPillExpanded` (set after `APPLE_PILL_EXPAND_DELAY_MS` timer, or immediately when `prefers-reduced-motion: reduce`; timer always cleared in `handleLeave` and unmount cleanup `useEffect`).
- Whole `16:10` image frame is a `<button type="button" onClick={onOpen} aria-label={`${SHOWCASE_HOVER_PILL_LABEL}: ${item.title}`}>` with `cursor-pointer` and crisp `:focus-visible` outline (`outline-[#8A45A3]`).
- Inside bottom-center of the frame (visible on hover/focus via `<AnimatePresence>`):
  - `motion.div` using `createApplePillVariants()`: frosted dark pill (`inline-flex items-center rounded-full border border-white/18 bg-[#2A222B]/84 p-1.5 text-white shadow-[0_14px_34px_-10px_rgba(42,34,43,0.65)] backdrop-blur-md`).
  - Left expanding label track: CSS grid transition (`inline-grid overflow-hidden transition-[grid-template-columns,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none`) switching between `grid-cols-[0fr] pl-0 pr-0` (Stage 1: pure circle!) and `grid-cols-[1fr] pl-3.5 pr-2.5` (Stage 2: expanded capsule!) containing `motion.span` with `createApplePillLabelVariants()` rendering `คลิกเพื่อดูรูปภาพ` (`whitespace-nowrap text-xs sm:text-sm font-medium`).
  - Right circular `+` badge: `flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8A45A3] text-white shadow-sm transition-transform duration-200 group-hover:rotate-90` with `Plus` icon from `lucide-react`.
- Mobile touch affordance (`md:hidden`): compact bottom-right translucent circular `+` badge (`h-9 w-9 rounded-full bg-[#2A222B]/78 text-white backdrop-blur-md`) with `aria-hidden="true"` since the parent `<button>` carries the accessible label.
- Parent `TeamShowcaseSection` holds `activeIndex: number | null`, passing the selected `ShowcaseLightboxItem` to `<ShowcaseLightbox item={activeLightboxItem} onClose={() => setActiveIndex(null)} />`.

- [ ] **Step 4: Run tests to verify Task 3 passes**

Run: `npx vitest run tests/unit/showcase-lightbox.test.ts tests/unit/portal-motion.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 3**

```powershell
git add src/components/portal/TeamShowcaseSection.tsx tests/unit/showcase-lightbox.test.ts
git commit -m "feat: add Apple two-stage hover pill and lightbox trigger to TeamShowcaseSection"
```

---

### Task 4: Full Verification, Whole-Branch Review, Deploy & Live Interactive Browser Verification

- [ ] **Step 1: Run full verification suite**

Run:
```powershell
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run build }
```
Expected: All 4 pass with exit code 0.

- [ ] **Step 2: Run fresh whole-branch code review (`Model: "pro"`)**

Review `ebea239..HEAD` against the spec, plan, and Review Focus; fix any Critical/Important issues via TDD RED→GREEN in one pass.

- [ ] **Step 3: Merge to `main`, push to GitHub, and verify live on Vercel (`1440×900` & `375×812`)**

Wait for Vercel Production deploy **Ready**, then verify in the browser subagent on `https://pagecentter-commu.vercel.app/#showcase`:
- Desktop `1440×900`: Hover a showcase image → confirm two-stage pill expands with `คลิกเพื่อดูรูปภาพ` + `+` badge → click to open Lightbox → confirm full image + bottom-center circular `✕` button (`>= 44×44px`) → click `✕` and press `Escape` to confirm clean close, zero overflow, zero console errors.
- Mobile `375×812`: Confirm mobile touch `+` badge visible, tap opens Lightbox cleanly with `✕` button inside viewport, zero horizontal overflow, zero console errors.
