# [UI-004] Interactive 16:9 PTT Global Presence Globe — Approved Design Specification

- **Date:** 2026-12-07
- **Co-Designed by:** Antigravity (AGY) + ChatGPT Codex (`CODEX_SESSION_ID=01a24fb7-7fa8-7490-af8b-a41ee0bc00fe`)
- **Approved by:** User (Bangkok HQ included, Light Editorial 16:9 frame)
- **Target Route:** Public Portal `/` — new section `#global-presence` directly after `FeaturedVideoSection` (`#video`) and before `TeamShowcaseSection` (`#showcase`)
- **Backend Requirements:** None (pure frontend config + static Natural Earth 1:110m polygon JSON in `public/maps/world-land-110m.json`, zero new npm dependencies)

## 1. Visual Direction & Layout
- **Surface:** Typeform Light Editorial Studio (`#FAF9FB` section ground with subtle hairline separator, white `bg-white` 16:9 stage card matching `FeaturedVideoSection`'s exact `max-w-[1280px] aspect-video rounded-[20px] sm:rounded-[24px]` frame).
- **Globe Palette (harmonized with `[UI-003]` `ThailandZoomScene`):**
  - Ocean sphere: radial lavender tint (`#EFE3F7` → `#DFC8EC` → `#CFB1E2`) with soft specular highlight and `#C2A6D5` rim.
  - Graticule: delicate 30° latitude/longitude lines (`rgba(138, 69, 163, 0.16)`).
  - Landmasses: crisp editorial ivory-white (`#FAF8FC`) with `#B297C4` coastlines; Thailand highlighted in `#8A45A3` so the spinning globe connects visually into `[UI-003]` directly below.
  - Pins: `#8A45A3` animated markers (`44×44px` hit target) with a distinct `#2A222B` + `#8A45A3` HQ badge for Bangkok.
- **Responsive Stage:**
  - `1440px`: `1280×720` frame, globe Ø ~`544px`, `256px` hover/focus slide-out card beside the pin (right default, auto-flip left with `12px` clearance), region-grouped city directory below.
  - `768px`: `704×396` frame, globe Ø ~`300px`, `216px` side card (auto-flip or fallback to inline card below if cramped), wrapped region directory.
  - `375px`: `343×193` frame, globe Ø ~`160px`, overlapping front-hemisphere pins cluster into a numbered `44×44px` cluster pill, tapping any pin or city pill centers it and displays a full-width inline detail card right below the 16:9 frame.

## 2. PTT Global Locations (`src/config/global-offices.ts`)
1. **เอเชีย (Asia)**
   - **Bangkok (HQ):** ปตท. สำนักงานใหญ่ (`PTT Public Company Limited`) · กรุงเทพมหานคร, ประเทศไทย (`13.7563, 100.5018`, `isHeadquarters: true`)
   - **Singapore:** `PTT International Trading Pte Ltd` · สิงคโปร์ (`1.3521, 103.8198`)
   - **Shanghai:** สำนักงานตัวแทน ณ นครเซี่ยงไฮ้ (`PTT Representative Office, Shanghai`) · นครเซี่ยงไฮ้, สาธารณรัฐประชาชนจีน (`31.2304, 121.4737`)
2. **ตะวันออกกลาง (Middle East)**
   - **Abu Dhabi:** `PTT MEA Ltd` · กรุงอาบูดาบี, สหรัฐอาหรับเอมิเรตส์ (`24.4539, 54.3773`)
3. **ยุโรป (Europe)**
   - **London:** `PTT International Trading London Ltd` · กรุงลอนดอน, สหราชอาณาจักร (`51.5074, -0.1278`)
4. **อเมริกาเหนือ (North America)**
   - **Houston:** `PTT International Trading USA Inc.` · เมืองฮิวสตัน รัฐเท็กซัส, สหรัฐอเมริกา (`29.7604, -95.3698`)

## 3. Interaction, Physics & Accessibility
- **Left-to-Right Auto-Rotation:** Starts over Southeast Asia (`lon ≈ 100°E, lat ≈ 16°N`). Front-hemisphere land visually rotates **left → right** at `3°/s` (`lon0` decreases by `3°/s`), easing smoothly to a halt (`150ms`) on pin hover/focus, pausing on Play/Pause toggle or selection, and resuming after `2000ms` idle when unpaused/unselected.
- **Left-Click / Touch Drag:** Primary mouse button (`button === 0`) or single-finger touch takes control after `6px` drag threshold; dragging 1 globe diameter rotates `120°`; latitude clamps to `±65°`; release coasts `<= 180ms`. `touch-action: pan-y pinch-zoom` preserves native vertical page scroll on mobile.
- **Pin Hover & Selection:**
  - Hover / keyboard focus slides a detail card `8px` in `160ms` (GPU `transform` + `opacity`) beside the pin (stays open when moving pointer onto card).
  - Click / tap / `Enter` smoothly rotates the globe along the shortest arc (`~600ms`) to center that city and pins the card open; `Escape` dismisses and restores focus.
  - Back-hemisphere pins (`z <= 0.05`) are hidden from sight, pointer events, and Tab order; every office stays reachable at all times via the region-grouped directory below the frame.
- **Performance & Resilience:** Zero new npm dependencies. High-DPI Canvas 2D capped at `DPR <= 2`, pauses automatically offscreen (`IntersectionObserver`) and on hidden tabs (`visibilitychange`), loads `/maps/world-land-110m.json` near viewport, and degrades cleanly to the city directory + fallback globe if fetch fails.
- **Reduced Motion:** Starts stationary, disables pulse and inertia coast, and snaps selected cities straight to center.
