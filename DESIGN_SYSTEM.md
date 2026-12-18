# XENON // OPTICAL COLLIMATOR (Design System v2.1)

> **Product Identity:** Xenon | Release Security Review
> **Unified Metaphor:** An Optical Collimator powered by Xenon (Xe-54) arc light. Scattered, noisy SARIF light enters an anodized dark chassis, passes through a precision slit aperture, and locks into calibrated, parallel, human-verified focus.
> **Dual-Surface Architecture:** Public Product Stage (`#product` / `#`) and Live Workspace Console (`#console/review`, `#console/tickets`, `#console/compare`, `#console/ledger`, `#console/connect`) sharing one borderless tonal hardware language.

---

## 1. Locked Self-Hosted Typography Trio (`@fontsource`, Zero CDN)

Source of truth: `apps/web/src/styles/tokens.css`.

| Role | Package | Font Family | Rules |
|---|---|---|---|
| **Display & Monumental Headlines** | `@fontsource-variable/rethink-sans` | `Rethink Sans Variable` | Weights `400` to `800` (upright + true variable italic `wght-italic.css`). Centered two-line editorial hero contrast (`Every security decision,` upright paired with italic ice-cyan `sealed.`), tight tracking (`-0.042em`). |
| **UI, Body, Tables, Counts, Paths & Hashes** | `@fontsource-variable/manrope` | `Manrope Variable` | Weights `200` to `800`. `font-variant-numeric: tabular-nums` enforced across all counts, metrics, file paths, rule IDs, hashes, and code blocks so every `0` renders as a clean open oval (zero dotted or slashed zeros). |

---

## 2. Borderless Tonal Surface Hierarchy (Zero Wireframe Boxes)

Hierarchy is built strictly through tonal elevation, top specular edge catch (`--xe-sheen`), and negative space. Four-sided `1px solid` outline boxes around cards, pills, and buttons are forbidden.

| Token | Hex / Value | Purpose |
|---|---|---|
| `--xe-canvas` | `#090B10` | Primary anodized optical chassis |
| `--xe-well` | `#0F131B` | Recessed code chambers, form inputs, secondary wells |
| `--xe-panel` | `#141A24` | Elevated tonal instrument panels |
| `--xe-elevated` | `#1B2331` | Active focus surfaces and hover pills |
| `--xe-dock-bg` | `rgba(16, 21, 30, 0.84)` | Floating pill navigation dock |
| `--xe-divider` | `rgba(243, 245, 248, 0.065)` | Sparse single-edge `border-top` row dividers only |
| `--xe-ink` | `#F3F5F8` | Primary Alabaster ink and high-contrast CTA fill (`#090B10` ink) |
| `--xe-ink-secondary` | `#9CA7B8` | Secondary copy ink |
| `--xe-accent` | `#4CC3FF` | Single brand optical accent (Xenon Xe-54 Arc) |
| `--xe-critical` / `--xe-warning` / `--xe-advisory` / `--xe-verified` | `#F43F5E` / `#F59E0B` / `#60A5FA` / `#10B981` | Semantic triage inks rendered as `2px` vertical optical bars |

---

## 3. Floating Capsule Navbar & Monumental Typography

- **Floating Pill Dock & Centered Plasma Hero:** Centered `1200px` max-width sticky floating pill bar (`height: 58px`, `border-radius: 999px`, `backdrop-filter: blur(20px)`, zero wireframe `border`) opening onto a full-viewport centered hero (`#product`) with ambient `XenonHeroOrb` Fresnel rings, dual `999px` pill CTAs (`Open workspace` + smoked dark-glass `Import SARIF`), and a panoramic floating SHA-256 seal & telemetry dock underneath.
- **Elevated Workspace Command Deck (`#console/*`):** Sculpted recessed Agent Command Pod (`xe-command-pod`), 2D Canvas stacked `SeveritySpectrum` bar + proportional density bars inside `InteractiveConstellation`, icon-led 4-metric telemetry ribbon with soft vertical specular hairlines, and color-coded left optical severity edge bars on `Findings` and `Tickets`.
- **Luminous Monumental Footer (`XENON`):** Full-width `Rethink Sans Variable` display wordmark rendered with high-contrast Alabaster-to-Xenon metallic gradient (`#F4F7FC -> #CBD8EE -> #38BDF8`) and tilted middle `N`. Dark-on-dark invisible display typography is forbidden.

---

## 4. Three.js Collimator & True Scroll Choreography (100% CSP `'self'`)

- **Visible Three.js GLSL Stage (`collimator.tsx` + `collimator.glsl.ts`):** Mounted only on `#product` (code-split lazy chunk `z-collimator-*.js`). Renders volumetric Xe-54 optical caustics, coated-lens pointer refraction (`uPointer`), and 3-phase scroll beam convergence (`uScroll`). Calls `renderer.setSize(w, h, false)` (zero inline styles), caps DPR at `2`, respects `prefers-reduced-motion: reduce`, and disposes all GPU resources immediately upon entering `#console/*`.
- **Native CSS Scroll-Driven Animations & `260vh` Pinned Stage:**
  - Top `2px` Xenon scroll-progress laser line driven by `animation-timeline: scroll(root)`.
  - Hero cryptographic interferogram `<Seal large>` rotates smoothly with scroll via `animation-timeline: view()`.
  - `#workflow` runs inside a true `260vh` sticky scroll track (`position: sticky`) that steps through `Deduplicate`, `Verify`, `Authorize`, and `Compare` as the user scrolls, paired with scroll-driven reveals across every section below the fold.
  - Self-hosted optical film grain (`apps/web/public/optical-grain.svg`, `opacity: 0.025`, zero `data:` URIs).

---

## 5. Forbidden AI-Slop Patterns (Hard Bans)

The following patterns are explicitly banned across all surfaces:
1. **Wireframe Outline Clutter:** Never wrap buttons, navbar chips, badges, cards, or panels in 4-sided `1px solid` outline boxes. Use tonal surface elevation and sparse single-edge `border-top` dividers between data rows only.
2. **Numbered AI Layouts:** Never render `01 / 02 / 03 / 04` numbered step cards, numbered chapter rails (`01 / INGEST`), or `STAGE 01` micro-stamps. Use plain functional engineering verbs and nouns.
3. **All-Caps Monospace Badge Spam:** Never plaster boxed uppercase monospace tags (`XE-54 // APERTURE SEAL`, `LOCAL SERVER VAULT`, `GEMINI 2.5 FLASH`) above headings or cards. Reserve monospace exclusively for real code paths, rule IDs, hashes, and terminals.
4. **Dark-on-Dark Display Type:** Never render monumental or display typography in low-contrast dark fills against the `#090B10` canvas.
5. **Boring Static / Fake Scrollytelling:** Marketing sections must exhibit real scroll-coupled optical motion (Three.js scroll uniforms, `animation-timeline: scroll/view`, and genuine multi-viewport sticky travel) while honoring `prefers-reduced-motion`.
6. **CSP & Copy Hygiene Violations:** Zero inline `style` attributes, zero `data:image/` URIs, zero circular glowing status dots, zero purple/violet gradients, zero em-dashes, zero en-dashes, and zero middle-dots in rendered UI.
