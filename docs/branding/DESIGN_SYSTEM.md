# Xenon Design System

> **Product Identity:** **Xenon** | Release Security Review
> **Dual-Surface Architecture:** Public Product Website (`Home`, `Capabilities`, `Workflow`, `About`) seamlessly linked via hash routing (`#product` <-> `#console/overview`) to the live Workspace Console.

---

## 1. Mathematical 4pt / 8pt Spacing System

Source of truth: `apps/web/src/styles/tokens.css`.

| Token | Value | Application |
|---|---|---|
| `--xe-space-1` / `-2` | `4px` / `8px` | Tight icon gaps, ledger row gaps, button cluster gaps |
| `--xe-space-3` / `-4` | `12px` / `16px` | Control horizontal padding, header padding (`0 16px`), Kanban wells |
| `--xe-space-5` / `-6` | `20px` / `24px` | Primary panel/card padding (`24px`), modal padding, bento cards |
| `--xe-space-8` | `32px` | Strict console vertical rhythm (`.xe-stack` gap across all views) |
| `--xe-space-20` / `88px` | `80px` / `88px` | Public landing page vertical section rhythm (`.xe-landing`) |
| `--xe-container` | `1200px` | Shared max-width for both Product Website and Workspace Console |

### Control Symmetry Scale
- **Small header/toolbar controls (`.xe-btn-sm`, `.xe-engine-btn`, `.xe-workspace-btn`, `.xe-icon-btn`):** `34px` height, `0 12px` horizontal padding, `9px` radius.
- **Standard buttons & custom `<select>` (`.xe-btn`, `.xe-select-wrap`):** `40px` height, `10px` radius. Native `<select>` uses `appearance: none` with `padding: 0 40px 0 16px` and an inline `CaretDown` glyph inset `14px` from the right edge for symmetrical Windows/macOS alignment.
- **Hero CTAs (`.xe-btn-lg`):** `44px` height, `0 20px` padding, `11px` radius.

---

## 2. Typography & Color Tokens

- **Display & Numerals:** `Outfit Variable` (`@fontsource-variable/outfit`)
- **UI, Headings, Counts & Timestamps:** `Geist Variable` (`@fontsource-variable/geist`) with `tabular-nums` (monospace is banned on English UI labels and occurrence counts)
- **Code Paths & Terminals Only:** `JetBrains Mono Variable` (`@fontsource-variable/jetbrains-mono` weight `500`)
- **Graphite & Alabaster Palette:** `#0E1014` canvas, `rgba(21, 24, 32, 0.82)` primary surfaces, `#F4F6FA` high-contrast alabaster primary CTAs (`#0E1014` ink), `#5AC2FF` xenon accent, `#FB7185` critical, `#FBBF24` warning, `#60A5FA` advisory, `#34D399` verified.

---

## 3. Interactive Behaviors & Anti-Slop Guarantees

- **Interactive Engine Inspector:** Clicking `Local rules` or `Gemini ready` in either header opens the **Triage Engine & Privacy Boundary** dialog showing active mode, metadata-only privacy guarantees, and a copyable `.dev.vars` configuration snippet.
- **Clear Sandbox Provenance (`PasarKita`):** The console header displays `Sample: PasarKita` as an interactive switcher opening the SARIF importer and explicitly explains that `PasarKita` is Xenon's preloaded synthetic e-commerce sandbox dataset.
- **Strict Anti-Slop Rules:** Zero circular glowing status dots, zero floating `particles.js` dots (replaced by dot-free cursor-reactive optical light), zero wireframe outline borders, zero em/en-dashes or middle-dots, and zero inline `style` attributes (100% CSP `default-src 'self'` compliant).
