# Design System & UI Direction

> Pairs directly with `AI-impeccable` for structured visual craft and deterministic UI quality checks.

## Aesthetic Direction

- Intentional, restrained, craft-first interface built around clear visual hierarchy and quiet confidence.
- Every visual element must earn its space; prefer clarity, alignment, and breathing room over decorative clutter.
- Design for real content, real edge cases, and responsive viewports from day one.

## Typography

- **Primary UI font:** Clean geometric or humanist sans-serif (`Inter`, `Plus Jakarta Sans`, or system UI stack) with tabular numerals (`font-variant-numeric: tabular-nums`) for metrics and IDs.
- **Monospace font:** `JetBrains Mono` or `IBM Plex Mono` for code, tokens, and diagnostic output.
- **Scale & Rhythm:** Distinct hierarchy across display, section heading, body (`14px`–`16px` with `1.5` line-height), and caption/metadata (`12px`).

## Color Tokens

Use a tinted neutral palette paired with **one** deliberate accent color (never untinted pure black or raw neutral gray):

- **Surface / Canvas:** Tinted neutral light (`#f7f8fa` / `#ffffff`) or tinted dark (`#0f1218` / `#161b24`)
- **Surface Elevated / Border:** Subtle tinted hairline (`#e2e6ee` light / `#252c3a` dark)
- **Text Primary / Muted:** Deep slate ink (`#111827` / `#526071` light; `#f1f5f9` / `#94a3b8` dark)
- **Primary Accent (1 accent):** Pick one intentional brand hue (for example `#2563eb` or `#0f766e`) plus semantic states (`success`, `warning`, `danger`) used sparingly.

## Density

- Match density to user workflow: comfortable breathing room for editorial/landing surfaces; compact, scannable spacing (`8px`/`12px` rhythm) for data-dense workspaces.
- Align controls on a consistent `4px` / `8px` spacing grid; avoid arbitrary ad-hoc margins.

## Anti-Slop Ban List

Reject and refactor any UI exhibiting these Anti-Slop patterns:

- **Nested card-in-card spam:** Do not wrap cards inside cards inside bordered boxes; flatten hierarchy with whitespace, typography, and subtle dividers.
- **Default purple/cyan gradients:** No generic AI-template purple-to-cyan hero gradients, neon glow borders, or gratuitous glassmorphism.
- **Untinted `#000` / `#808080`:** Never use raw `#000000`, `#000`, or untinted `#808080` gray; always use tinted neutral tokens.
- **Emoji chrome:** Do not use raw emojis as navigation icons, status badges, or button chrome; use consistent vector icons or typographic indicators.
- **Missing empty/loading/error states:** Every async view, list, or form must implement explicit loading, empty, and error states with clear recovery actions.
