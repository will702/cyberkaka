# Xenon design

Source of truth: `apps/web/style.css`. This file explains the choices.

## Idea

Security printing. Banknotes use fine rosettes (guilloche) because they are hard to alter unnoticed. Xenon draws one for each log entry from that entry's SHA-256 hash, so an edited record looks different. `src/seal.tsx` reads every parameter from the hash. Never draw a decorative seal from made-up data.

## Color

| Token | Use |
|---|---|
| `--press` #111211 | Page |
| `--plate` #191b19 | Raised areas |
| `--paper` #ece9e0 | Text, primary buttons, and full sections that show the human side |
| `--soft` #aeb0a7 | Secondary text |
| `--verdigris` #67c3ab | Verified hashes only (and the text caret) |
| `--rust` #f0886e | Critical findings, errors, broken seals |
| `--ochre` #dcb45c | Warnings |

## Type

Source Serif 4 for headings and summaries, Geist for interface text, JetBrains Mono for hashes, IDs, paths and code only.

## Rules

- Corners are 2px. Separate with one hairline or a change of surface, not both plus a shadow.
- One primary button per task area.
- Show hidden data as a solid bar that contains blanks, never the hidden text.
- State limits in plain words next to the claim they limit. No invented customers, quotes or numbers.
- The hero seal turning into place is the only large motion, and it stops under reduced motion.
- Everything is self-hosted. The content security policy allows `'self'` only, so no inline fonts or scripts.
