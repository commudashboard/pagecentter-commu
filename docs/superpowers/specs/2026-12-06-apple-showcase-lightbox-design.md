# Short Design Spec: Apple-Style Showcase Image Hover Pill & Lightbox Close Animation

**Date:** 2026-12-06  
**Project:** `Communication_center` (`d:\commucenter`)  
**Status:** Approved

---

## 1. Intent & Why

Bring Apple iPad Pro's signature tactile motion polish (from the user's 2 reference clips) to the **Team Showcase (`TeamShowcaseSection`)** images on `/`:
- **Clip 2 reference:** Hovering a showcase image reveals a two-stage floating Apple pill at bottom-center — first the circular `+` badge springs up, then the frosted dark capsule expands horizontally to reveal **`คลิกเพื่อดูรูปภาพ`**.
- **Clip 1 reference:** Clicking the image or pill opens a full-screen blurred-backdrop image lightbox showing the uncropped photo + title/caption, with Apple's **bottom-center circular `✕` close button** springing up with an elastic bounce (`scale` + `y`) after open and reversing cleanly on close.

## 2. Scope, Non-Goals & Constraints
- **In scope:** Only the images inside `TeamShowcaseSection` (`#showcase`), using existing `framer-motion` and `lucide-react` (zero new npm dependencies).
- **Non-goals:** Do not alter `ToolsMarqueeSection` logos, `FeaturedVideoSection`, database schema, or `/admin`.
- **Approaches considered:**
  - *Selected (Framer Motion GPU variants + CSS grid-col pill expansion):* Reuses `framer-motion` already in bundle, keeps every Framer Motion variant strictly GPU-composited (`opacity`, `x`, `y`, `scale`, `rotate`), honors `<MotionConfig reducedMotion="user">`, and matches Apple's two-stage bounce accurately.
  - *Rejected (Pure CSS `@keyframes` only):* Cannot express natural spring exit animations (`AnimatePresence`) for unmounting modals and bouncing close buttons without hacky unmount timers.
- **Palette & UI Craft:** Frosted dark glass pill (`bg-[#2A222B]/84 border-white/15 backdrop-blur-md text-white`) with portal accent purple (`#8A45A3`) circular `+` badge; circular `48×48px` (`>= 44×44px`) bottom-center `✕` button (`bg-[#3A353D]/88 border-white/22 text-white backdrop-blur-md`), high-contrast `#DFC4EB` `:focus-visible` outlines, Thai `line-height: 1.65` and `letter-spacing: 0`.
- **Accessibility & Touch:** Image container is a semantic `<button>` (keyboard Tab focus also reveals the pill); mobile/touch devices show a subtle corner `+` hint icon (`md:hidden`) and open the lightbox on tap; modal traps `Tab`/`Shift+Tab`, closes on `Escape` or backdrop click, locks body scroll while open, and restores focus to the opener button on close.
