# Data Visualization

> **Figma sync (2026-12-16, C-81):** chart colours now differ by experience. **Admin:** slate base series (`chart-slate`) with the current/selected period in cyan (`chart-4`); lines cyan with a 10% cyan area; donuts navy, muted blue, cyan, light blue; progress teal (`chart-5`); heatmap navy ramp `heat-0…5`; horizontal grid only ([DESIGN-TOKENS §4](DESIGN-TOKENS.md)). **Member:** white for met, faint white track (20%) for not yet, dashed for partial; no categorical colours. The validated palettes in §1 are the implemented, pre-Figma values; form choice, mark, interaction, accessibility and state rules below still apply.

Rules for every chart in the member app and admin. Built with **Recharts**, wrapped in our own chart components so the rules are applied once. Method follows the `dataviz` skill: pick the form first, assign colour by job, validate, apply mark specs, add hover, then an accessibility pass.

## 1. Validated categorical palettes

Validated on 2026-12-03 with the dataviz skill's `validate_palette.js`: lightness band, chroma floor, adjacent-pair CVD separation, normal-vision floor and contrast vs surface. **All checks passed.** Order is fixed; never cycled, never reordered.

### Admin light (surface `#FFFFFF`)
| Slot | Hex | Name |
|---|---|---|
| `--chart-1` | `#6B9A0A` | Lime (darkened for marks) |
| `--chart-2` | `#5B5BD6` | Indigo |
| `--chart-3` | `#00968C` | Teal |
| `--chart-4` | `#D9692A` | Orange |
| `--chart-5` | `#B8408A` | Magenta |
| `--chart-6` | `#8A7A12` | Olive |

Worst adjacent CVD ΔE 12.5 (orange↔teal, protan); worst normal-vision ΔE 18.6.

### Admin dark (surface `#141416` / `#191919`)
| Slot | Hex |
|---|---|
| `--chart-1` | `#7FA80F` |
| `--chart-2` | `#7C7CF0` |
| `--chart-3` | `#1FA9A1` |
| `--chart-4` | `#DC7A3E` |
| `--chart-5` | `#CF5E9F` |
| `--chart-6` | `#B19E2E` |

Worst adjacent CVD ΔE 13.4; worst normal-vision ΔE 16.3. Lightness band 0.48–0.70.

> Re-run the validator if any slot changes. A 7th series is never a new hue: fold into "Other", use small multiples, or facet.

### Member app
The app rarely shows multiple categorical series. Default:
- Single series: `--cyan-400` line/area, area fill `rgba(79,216,208,0.16)` → transparent.
- Comparison (this week vs last): cyan solid vs `--teal-fg-muted` dashed (ref 6 projection style). Two series → a legend plus direct labels.
- Sequential (heat, intensity): one hue ramp from `--teal-800` to `--cyan-300`.

### Sequential and diverging (admin)
- Sequential (peak-hours heatmap): single lime-olive ramp, light→dark in light theme (`#F2FCD0 → #4A6600`), dark→light in dark theme.
- Diverging (profit/loss per month): `--chart-2` indigo (negative) ↔ neutral grey midpoint ↔ `--chart-1` lime (positive). Never red/green for profit; red stays reserved for status.

### Status colours are not series colours
Success/warning/danger/info are reserved for state and always ship with icon + label.

## 2. Form choice

| Question | Form |
|---|---|
| One headline number (today's visitors) | Stat tile, not a chart |
| Trend over time (revenue by month, visits by day) | Line (≥ 12 points) or column (< 12 points) |
| Composition at a point (revenue by method) | Horizontal bar, sorted. **No pie/donut** except a single-value ring (progress to goal). |
| Composition over time (membership sales by plan per month) | Stacked column, ≤ 5 stacks |
| Distribution by hour × weekday (peak hours) | Heatmap |
| Comparison of plans (performance) | Horizontal bar, sorted desc |
| Body weight history | Line with points at measurements; no smoothing that invents values (use `type="linear"` or `monotone`, never `basis`) |
| Strength progression | Line per exercise (one chart per exercise; small multiples, not 6 lines) |

**One axis only.** Never a dual-axis chart. Revenue vs expenses: same unit (₹), same axis. Revenue vs visits: two charts.

## 3. Mark specs

- Lines 2 px, round joins; markers ≥ 8 px with a 2 px surface ring; points shown only at data points when n ≤ 31.
- Bars: 4 px rounded data-end, anchored square to the baseline; 2 px surface gap between stacked segments and adjacent bars.
- Grid: horizontal only, `--chart-grid` (light `#EFEFEC`, dark `rgba(255,255,255,0.06)`), dashed `2 4`. Axis lines hidden; tick labels `adm-caption` muted.
- Y-axis starts at zero for bars. Lines may start elsewhere, with the axis labelled.
- Currency ticks abbreviated in Indian style: `₹50k`, `₹1.2L`, `₹1Cr`.
- Text in charts uses text tokens; never the series colour.

## 4. Interaction

- Line/area: crosshair + tooltip showing date and all series values (tabular).
- Bar/cell: per-mark hover tooltip; hit area ≥ the full band.
- Touch: tap to pin the tooltip; tap outside to dismiss.
- Time range control (segmented: 7D / 30D / 90D / 12M / Custom) sits in one row above charts; URL-synced in admin.
- Every chart card has a **table view toggle** (accessible alternative + export).
- Animation: initial draw only (400 ms ease-out), none on data updates beyond a 200 ms cross-fade; none under reduced motion.

## 5. Accessibility

- ≥ 2 series → a legend always; ≤ 4 series also direct-labelled at line ends.
- Chart container: `role="img"` with `aria-label` summarising the insight ("Revenue rose 12% from October to November"); the table view is the full alternative.
- Patterns/texture (45° hatch) available for stacked bars under `forced-colors: active`.

## 6. States

Loading: skeleton of the chart frame. Empty: "No visits recorded in this range" + range control. Error: retry. Partial data (e.g., the current month): the last bar/segment drawn with 50% opacity hatch and labelled "Month to date".
