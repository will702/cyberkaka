# Xenon Design System (v2.1: Optical Collimator)

Canonical specification: `DESIGN_SYSTEM.md` and `apps/web/src/styles/tokens.css`.

## Physical Concept & Surface Language

An Optical Collimator powered by Xenon (Xe-54) arc light paired with deterministic SHA-256 interferogram seals (`apps/web/src/seal.tsx`). Surfaces use **borderless tonal elevation** (`#090B10` canvas -> `#0F131B` well -> `#141A24` panel -> `#1B2331` elevated focus) with subtle top specular sheen, zero 4-sided wireframe boxes, and sparse single-edge row dividers.

## Locked Typography (100% Self-Hosted)

- **Display:** `Rethink Sans Variable` (`@fontsource-variable/rethink-sans`, upright + `wght-italic.css`)
- **UI, Tables, Paths, Hashes & Terminals:** `Manrope Variable` (`@fontsource-variable/manrope`, `tabular-nums`, clean open-zero numerals)

## Hard Anti-Slop Bans

- Zero 4-sided `1px solid` wireframe boxes on buttons, navbar controls, chips, or cards.
- Zero `01 / 02 / 03 / 04` step numbering, numbered rails, or `STAGE 01` stamps.
- Zero all-caps monospace badge spam above headings.
- Zero dark-on-dark low-contrast monumental typography.
- Zero inline `style` attributes, zero `data:` URIs, zero circular glowing status dots, zero purple gradients, and zero em-dashes, en-dashes, or middle-dots in rendered UI.
