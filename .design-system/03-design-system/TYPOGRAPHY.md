# Typography

> **Figma sync (2026-12-16, C-81):** the Member App and Trainer Portal use **Plus Jakarta Sans** (300/400/500/600), not Geist; Admin and website keep Geist / Geist Mono. Exact Figma text styles: [DESIGN-TOKENS §6](DESIGN-TOKENS.md). The *Member app scale* and *Admin scale* tables below are the **implemented, pre-Figma** scales (current code) and are superseded by DESIGN-TOKENS §6.1–6.2 when those surfaces are migrated. Numeric rules, the website scale and the text-animation rules below still apply. One rule is kept over Figma: inputs render at ≥ 16 px on touch devices (Figma draws 14) to avoid iOS zoom.

## Families

| Family | Role | Loading |
|---|---|---|
| **Geist Sans** (variable, 100–900) | Everything | `next/font` via the `geist` package (`GeistSans`), `display: swap`, CSS variable `--font-sans` |
| **Geist Mono** (variable) | Codes (`MH-00001`, receipt numbers), tabular data in exports | `GeistMono`, variable `--font-mono` |
| **Dot-matrix numerals** [Proposed] | Member app hero stats (ref 5, ref 10) | Use **Geist Pixel** (verified at F1: `geist` 1.9.2 ships `geist/font/pixel`; load it only when F9 needs it); otherwise render hero numbers in Geist Mono 500 with `font-variant-numeric: tabular-nums`. Never a third-party novelty font. **Member app (C-62, F4.2.1):** hero numbers use **Geist Sans 600 with `tabular-nums`**, not Geist Mono: Mono's slashed zero reads as "Ø" in streaks like "0 days". Geist Pixel stays a possible later refinement, checked for a plain zero first. |

Fallback stack: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Use `next/font`'s `adjustFontFallback` so the fallback metrics match and there is no layout shift on swap.

Only the weights below are used: **400, 500, 600, 700**. 300 is allowed only for website display sizes ≥ 72 px on black bands (thin type on white looks weak).

## Principles (Apple + Family.co)

- **Size-specific tracking.** The bigger the text, the tighter: display `-0.04em`, headings `-0.02em`, body `0`, small caps labels `+0.06em`.
- **Tight leading on large text, generous on body.** Display 0.95–1.0, headings 1.1–1.2, body 1.55–1.6.
- **Short measure.** Body max 64ch; lead paragraphs 48ch; display lines are deliberately broken (`<br>` or `text-wrap: balance`).
- **`text-wrap: balance`** on headings; **`text-wrap: pretty`** on paragraphs (Baseline; harmless fallback).
- **`font-optical-sizing: auto`**; `font-feature-settings: "ss01"` off by default (test Geist's alternates before enabling).
- **rem units** so OS/browser text scaling works (modern-web-guidance).
- **Numbers are first-class:** all metrics use `tabular-nums`; currency uses `en-IN` grouping.

## Website scale (fluid)

| Token | Size (clamp) | Weight | Line height | Tracking | Use |
|---|---|---|---|---|---|
| `display-2xl` | `clamp(3.5rem, 2rem + 6.5vw, 7.5rem)` (56→120 px) | 600 | 0.95 | -0.045em | Hero headline |
| `display-xl` | `clamp(3rem, 1.8rem + 4.5vw, 5.5rem)` (48→88) | 600 | 1.0 | -0.04em | Section statements, final CTA |
| `display-lg` | `clamp(2.25rem, 1.5rem + 3vw, 4rem)` (36→64) | 600 | 1.05 | -0.035em | Section titles |
| `heading-xl` | `clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem)` (28→40) | 600 | 1.15 | -0.025em | Sub-section titles, ref 1 "Welcome…" statement |
| `heading-lg` | `clamp(1.375rem, 1.2rem + 0.6vw, 1.75rem)` (22→28) | 600 | 1.2 | -0.02em | Card titles (large) |
| `heading-md` | 1.25rem (20) | 600 | 1.3 | -0.015em | Card titles |
| `body-lg` | `clamp(1.125rem, 1.05rem + 0.3vw, 1.25rem)` (18→20) | 400 | 1.55 | -0.005em | Lead paragraphs |
| `body` | 1.0625rem (17) | 400 | 1.6 | 0 | Body |
| `body-sm` | 0.9375rem (15) | 400 | 1.55 | 0 | Card copy, footer |
| `label` | 0.875rem (14) | 500 | 1.3 | 0 | Buttons, nav |
| `eyebrow` | 0.75rem (12) | 600 | 1.2 | +0.08em, uppercase | Section eyebrows (sparingly) |
| `stat-xl` | `clamp(3rem, 2rem + 4vw, 5rem)` | 600 | 1 | -0.04em, tabular | "500 m²", stats |

## Member app scale (fixed; phones)

| Token | Size | Weight | LH | Tracking | Use |
|---|---|---|---|---|---|
| `app-hero` | 34 px | 700 | 1.02 | -0.035em | Hero card headline ("Your body is ready") |
| `app-title` | 28 px | 600 | 1.1 | -0.025em | Screen titles |
| `app-heading` | 20 px | 600 | 1.25 | -0.015em | Card titles |
| `app-body` | 16 px | 400 | 1.5 | 0 | Body (never below 16 in inputs: prevents iOS zoom) |
| `app-body-sm` | 14 px | 400 | 1.45 | 0 | Secondary |
| `app-caption` | 12 px | 500 | 1.35 | +0.01em | Meta, units |
| `app-stat-xl` | 56 px | 500 (dot/mono) | 1 | 0 | Hero numbers (89%) |
| `app-stat-lg` | 36 px | 500 | 1 | -0.01em | Card numbers (1,684) |
| `app-stat-md` | 24 px | 600 | 1.1 | -0.02em | Row values (42 ml/kg style) |
| `app-unit` | 13 px | 500 | 1 | 0 | Unit suffix beside stats (kg, kcal), baseline-aligned |

## Admin scale (fixed; density-tuned)

| Token | Size | Weight | LH | Use |
|---|---|---|---|---|
| `adm-page-title` | 28 px | 600, -0.025em | 1.15 | Page title |
| `adm-section` | 18 px | 600, -0.01em | 1.3 | Card/section titles |
| `adm-body` | 14 px | 400 | 1.5 | Default text, table cells |
| `adm-body-sm` | 13 px | 400 | 1.45 | Secondary cells, helper text |
| `adm-caption` | 12 px | 500 | 1.35 | Labels, axis ticks, badges |
| `adm-kpi` | 32 px | 600, -0.03em, tabular | 1.05 | KPI values |
| `adm-kpi-hero` | 48 px | 500 dot/mono | 1 | One hero metric per page (ref 10) |
| `adm-mono` | 13 px Geist Mono | 500 | 1.4 | Codes, receipt numbers |

The scanner result card is an exception: member name 32 px / 600, status 22 px / 600, readable from about 1 m.

## Numeric typography rules

- `font-variant-numeric: tabular-nums` on every number in tables, KPIs, timers and set logs.
- Currency: `₹` attached, Indian grouping, no decimals unless non-zero paise (`₹1,500`, `₹1,499.50`).
- Units are smaller and muted, baseline-aligned (`42` + ` ml/kg`), with a thin space.
- Durations: `1 h 12 m` (attendance), `01:32` (rest timer, mm:ss), `45 min` (workout length).
- Deltas: arrow icon + signed value, with colour as a second signal: `▲ 1.4 kg`.
- Large counts: `1,684`; abbreviated only on charts (`1.2k`).

## Text animation hooks

Display and heading styles must render correctly **without** JavaScript; reveal animations ([SCROLL-ANIMATIONS](../07-motion/SCROLL-ANIMATIONS.md)) split text into lines and words at runtime and restore it on cleanup. Screen readers always get the unsplit text (`aria-label` on the container, split spans `aria-hidden`).
