# AGENTS.md — Communication_center Multi-Agent Collaboration Rules

This repository (`Communication_center`) uses a strict two-agent collaboration model bridged via **Notion** and owned in Git by **Antigravity (AGY)**.

## 1. Role Split & Single-Writer Git Policy

| Area | ChatGPT Codex (`UX/UI Lead`) | Antigravity / AGY (`Backend, QA Gatekeeper & Integrator`) |
| --- | --- | --- |
| **Connection** | Notion only (not connected to GitHub) | Local IDE (`d:\commucenter`), Notion MCP, Linear MCP, Browser QA, GitHub & Vercel |
| **Primary Ownership** | UX/UI design, layout architecture, copywriting (Thai/EN), micro-interactions, responsive specs & frontend drafts written to Notion | All Backend (`prisma/`, `src/app/api/`, `src/lib/`), Auth/CSRF/Rate-limit/Upload security, integration of Codex UI specs, automated tests, Browser QA, Git commits & Vercel deploys |
| **Git Access** | Never pushes to Git directly | Sole Git writer (`git commit` / `git push origin main`) |

## 2. Notion Handoff Bridge

- **Project Hub:** `https://app.notion.com/p/42be0193f35e81a0bf96d2c704fb9034?pvs=204`
- **UX/UI Handoff & Protocol Page:** `https://app.notion.com/p/42fe0193f35e813c97e9f39503b8506b?pvs=204`
- **AI Execution Log Data Source:** `collection://42be0193-f35e-810f-b8cb-000b3eaeeb0c`

### Handoff Flow
1. Codex posts a new `[UI-XXX]` entry under **UX/UI Handoff Queue** on the Notion Handoff page with status `Ready for AGY` (specifying target UI files, responsive specs for `1440px`/`768px`/`375px`, and any `Backend Requirements for AGY`).
2. When asked by the user, AGY fetches the Notion Handoff page, audits Codex's proposal against all guardrails below, builds any required Backend/API changes + integrates the UI into the repo with TDD tests.
3. AGY runs full verification:
   ```powershell
   npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run build }
   ```
   plus live Browser QA (`1440×900`, `768×1024`, `375×812`) with `0` console errors and `0` horizontal overflow.
4. If Codex's design violates security, accessibility, or scope constraints, AGY marks the Notion entry `Needs Codex Revision` with clear actionable notes. Once verified and deployed, AGY marks it `Verified & Deployed`, records the commit SHA, and logs a row in `AI Execution Log`.

## 3. Non-Negotiable Technical & Design Guardrails

- **Design System:** Typeform Light Editorial Studio (`#FAF9FB` ground, `#F5F3F6` subtle band, `#F7EDFC` lavender wash, `#FFFFFF` cards, `#E5E1E5`/`#D5CED7` borders, `#2A222B` primary ink, `#5E5560` muted ink, `#8A45A3`/`#A25FBA` purple accent).
- **Typography:** Apple-style Sans-Serif (`-apple-system`, `SF Pro Text`/`Display`, `SF Pro TH`, self-hosted `Inter` variable+opsz + `Anuphan` Thai/Latin, `Sukhumvit Set`, `Thonburi`). Display headings use `font-display font-semibold` (weight `600`, no Serif). Thai text keeps `line-height >= 1.55` (body) / `>= 1.28` (headings) and `letter-spacing: 0`.
- **Animation:** Framer Motion variants in `src/lib/motion.ts` MUST animate strictly GPU-composited properties only (`opacity`, `x`, `y`, `scale`, `rotate`), honoring `<MotionConfig reducedMotion="user">` and `@media (prefers-reduced-motion: reduce)`.
- **Accessibility & Modal Safety:** WCAG AA contrast (`>= 4.5:1` text), touch targets `>= 44×44px` on mobile, visible `:focus-visible` rings (`#8A45A3`), and every modal/drawer MUST implement `Tab` focus trap, `Escape` close, focus restoration, body scroll lock, and `onPointerDown` backdrop click guard (never naive backdrop `onClick` alone).
- **Security:** Never weaken `src/lib/auth/*`, `src/lib/security/*`, CSRF Origin validation, `safeUrlSchema`, or magic-byte `<= 4 MB` JPG/PNG/WebP upload validation (never allow SVG). Never use `dangerouslySetInnerHTML`. Never add new npm dependencies without user approval.
- **Stage 1 vs Stage 2:** Active deployment is **Vercel + Cloud PostgreSQL + Vercel Blob** (no Docker required in local dev or production during Stage 1). Docker packaging belongs to Stage 2 (`ITT-11`).
