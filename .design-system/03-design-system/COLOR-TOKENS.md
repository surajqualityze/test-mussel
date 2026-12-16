# Color Tokens

> **Figma sync (2026-12-16, C-81):** Figma is the visual source of truth. The target colour values for the Member App, Trainer Portal and Admin Dashboard are in [DESIGN-TOKENS](DESIGN-TOKENS.md) (White glass for Member/Trainer, Minimal Navy & Frosted White for Admin). The layer model below (primitives → semantic → surface scopes, no raw colours in components) still applies. §1 teal/cyan primitives, §3.2 (member), §3.3–3.4 (admin), §5 (elevation, neumorphism) and the member/admin chart palettes describe the **implemented, pre-Figma** values: they stay accurate for the current code until each surface is migrated ([FIGMA-IMPLEMENTATION-AUDIT](../09-development/FIGMA-IMPLEMENTATION-AUDIT.md)), then they are replaced. §3.1 (website) matches Figma.

Three layers:

1. **Primitives:** raw palette steps (`--lime-400`). Never referenced by components.
2. **Semantic tokens:** role-based (`--bg`, `--fg-muted`, `--accent`, `--status-danger-fg`). The **only** tokens components use.
3. **Surface scopes:** `[data-surface="site" | "member" | "admin"]` and, for admin, `[data-theme="light" | "dark"]` remap semantic tokens to primitives. See [THEMING](THEMING.md).

Hardcoding a hex value in a component is a lint error (see [CODING-STANDARDS](../08-engineering/CODING-STANDARDS.md)).

Contrast ratios below were computed (WCAG 2.x relative luminance) on 2026-12-03.

---

## 1. Primitives

### Neutrals
| Token | Hex | Token | Hex |
|---|---|---|---|
| `--neutral-0` | `#FFFFFF` | `--neutral-600` | `#5E5E62` |
| `--neutral-25` | `#FAFAF8` | `--neutral-700` | `#3F3F43` |
| `--neutral-50` | `#F6F6F4` | `--neutral-800` | `#232326` |
| `--neutral-100` | `#EFEFEC` | `--neutral-850` | `#1A1A1D` |
| `--neutral-200` | `#E6E6E2` | `--neutral-900` | `#141416` |
| `--neutral-300` | `#D4D4CF` | `--neutral-950` | `#0B0B0C` |
| `--neutral-400` | `#A1A1A6` | `--neutral-1000` | `#050506` |
| `--neutral-500` | `#6B6B70` | | |

Neutrals are very slightly warm in light steps (paper feel) and neutral-cool in dark steps.

### Lime (brand)
| Token | Hex | Use |
|---|---|---|
| `--lime-100` | `#F2FCD0` | Tinted backgrounds (admin selected row, light) |
| `--lime-200` | `#E4F98F` | Hover on lime fills (light) |
| `--lime-300` | `#D6F65E` | Hover on lime fills (dark) |
| `--lime-400` | `#C8F230` | **Signal lime**: primary fill |
| `--lime-500` | `#A9D10F` | Pressed state |
| `--lime-700` | `#4A6600` | Lime-family text on white (6.58:1) |
| `--lime-800` | `#3D5300` | Lime-family text on `--neutral-50` (7.97:1) |

### Teal (member app)
| Token | Hex | Use |
|---|---|---|
| `--teal-1000` | `#050B0C` | App base |
| `--teal-950` | `#081314` | Sunken |
| `--teal-900` | `#0D1A1C` | Card surface |
| `--teal-850` | `#10252A` | Raised card |
| `--teal-800` | `#0D2A2C` | Gradient start (hero cards) |
| `--teal-700` | `#123E42` | Gradient end, selected chip |
| `--teal-500` | `#1E8C88` | Inactive segments, chart grid accent |
| `--cyan-400` | `#4FD8D0` | **Primary accent** (11.39:1 on base) |
| `--cyan-300` | `#7FE6DF` | Hover/highlight |
| `--cyan-ink` | `#04201F` | Text on cyan fills (9.80:1) |
| `--teal-fg` | `#E6F2F1` | Primary text (17.30:1 on base) |
| `--teal-fg-muted` | `#8FA3A5` | Secondary text (7.50:1 on base; 6.73:1 on card) |
| `--teal-fg-subtle` | `#5F7577` | Disabled/placeholder only (not for content) |

### Status
| Token | Light (on white) | Dark (on `#141416` / teal base) |
|---|---|---|
| `--green-600/400` | `#15803D` text, `#16A34A` fill | `#4ADE80` |
| `--amber-700/400` | `#B45309` text (5.02:1) | `#FBBF24` |
| `--red-600/400` | `#DC2626` (4.83:1) | `#F87171` |
| `--blue-600/400` | `#2563EB` | `#60A5FA` |

**F1 contrast fix (2026-12-03, axe-verified):** as text in light scopes (website, admin light), status colours use darker steps: success `#166534`, warning `#92400E`, danger `#B91C1C`, info `#1D4ED8`. They hold ≥ 4.5:1 on white, on `--neutral-50` (the admin canvas) and on the 12% status tints. The 600/700 steps above failed there: for example, `#DC2626` is 4.46:1 on `--neutral-50` and 3.72:1 on its tint. The 600 steps remain for fills and icons. Status tints are `color-mix(fg 12%, transparent)` and borders `color-mix(fg 32%, transparent)` [Proposed].

**Success green is never lime.** Lime means *brand/action*; green means *valid/OK*. This keeps the scanner's green "Accepted" unmistakable from a lime button.

---

## 2. Semantic tokens

| Token | Meaning |
|---|---|
| `--bg` | Page canvas |
| `--bg-subtle` | Alternate section / sunken area |
| `--bg-inverse` | Contrast band (website black sections) |
| `--surface` | Card |
| `--surface-raised` | Popover, dropdown, dialog |
| `--surface-glass` | Translucent layer (with blur; see GLASSMORPHISM) |
| `--fg` | Primary text |
| `--fg-muted` | Secondary text (≥ 4.5:1 on `--bg` and `--surface`) |
| `--fg-subtle` | Placeholder/disabled (exempt from 4.5:1, never content) |
| `--fg-inverse` | Text on `--bg-inverse` |
| `--border` | Hairline dividers |
| `--border-strong` | Input borders (≥ 3:1 against adjacent surface) |
| `--ring` | Focus ring colour |
| `--accent` | Brand action fill (lime on site/admin, cyan in member app) |
| `--accent-hover`, `--accent-pressed` | States |
| `--accent-fg` | Text/icon on accent fill |
| `--accent-text` | Accent-family colour usable as text on `--bg` |
| `--accent-subtle` | Tinted accent background (selected rows/chips) |
| `--status-{success,warning,danger,info}-fg` | Status text/icon |
| `--status-{…}-bg` | Status tinted background |
| `--status-{…}-border` | Status border |
| `--chart-1 … --chart-6` | Categorical series ([DATA-VISUALIZATION](DATA-VISUALIZATION.md)) |
| `--chart-grid`, `--chart-axis` | Chart chrome |
| `--overlay` | Modal scrim |

---

## 3. Mappings per surface

### 3.1 Website (`data-surface="site"`)
| Semantic | Value |
|---|---|
| `--bg` | `--neutral-0` |
| `--bg-subtle` | `--neutral-50` |
| `--bg-inverse` | `--neutral-950` |
| `--surface` | `--neutral-0` |
| `--surface-raised` | `--neutral-0` + shadow |
| `--fg` | `--neutral-950` |
| `--fg-muted` | `--neutral-600` (6.45:1 on white) |
| `--fg-inverse` | `#F5F5F2` |
| `--fg-inverse-muted` | `--neutral-400` (7.1:1 on 950) |
| `--border` | `--neutral-200` |
| `--accent` | `--lime-400` |
| `--accent-fg` | `--neutral-950` (15.18:1) |
| `--accent-text` | `--lime-700` |
| `--ring` | `--neutral-950` on light sections, `--lime-400` on black sections |

### 3.2 Member app (`data-surface="member"`, dark only)
| Semantic | Value |
|---|---|
| `--bg` | `--teal-1000` |
| `--bg-subtle` | `--teal-950` |
| `--surface` | `--teal-900` |
| `--surface-raised` | `--teal-850` |
| `--surface-hero` | `linear-gradient(160deg, var(--teal-800) 0%, var(--teal-1000) 100%)` |
| `--surface-glass` | `rgba(16, 37, 42, 0.62)` + blur |
| `--fg` | `--teal-fg` |
| `--fg-muted` | `--teal-fg-muted` |
| `--fg-subtle` | `--teal-fg-subtle` |
| `--border` | `rgba(255,255,255,0.06)` |
| `--border-strong` | `rgba(255,255,255,0.16)` |
| `--accent` | `--cyan-400` |
| `--accent-fg` | `--cyan-ink` |
| `--accent-text` | `--cyan-400` |
| `--accent-subtle` | `rgba(79,216,208,0.12)` |
| `--accent-gradient` | `linear-gradient(90deg, #1E8C88 0%, #4FD8D0 100%)`. Progress fills only. |
| `--ring` | `--cyan-300` |

### 3.3 Admin light (`data-surface="admin"][data-theme="light"`)
| Semantic | Value |
|---|---|
| `--bg` | `--neutral-50` |
| `--bg-subtle` | `--neutral-100` |
| `--surface` | `--neutral-0` |
| `--surface-raised` | `--neutral-0` + `--shadow-md` |
| `--surface-glass` | `rgba(255,255,255,0.72)` + blur |
| `--fg` | `--neutral-950` |
| `--fg-muted` | `--neutral-500` (4.90:1 on `--bg`; 5.3:1 on white) |
| `--border` | `--neutral-200` |
| `--border-strong` | `--neutral-300` |
| `--accent` | `--lime-400` |
| `--accent-hover` | `--lime-300` |
| `--accent-fg` | `--neutral-950` |
| `--accent-text` | `--lime-800` |
| `--accent-subtle` | `--lime-100` |
| `--ring` | `--neutral-950` 2 px + 2 px offset |

### 3.4 Admin dark (`data-surface="admin"][data-theme="dark"`)
| Semantic | Value |
|---|---|
| `--bg` | `--neutral-950` |
| `--bg-subtle` | `--neutral-1000` |
| `--surface` | `--neutral-900` |
| `--surface-raised` | `--neutral-850` |
| `--surface-glass` | `rgba(26,26,29,0.70)` + blur |
| `--fg` | `#F2F2EF` |
| `--fg-muted` | `--neutral-400` (7.15:1 on 900) |
| `--border` | `rgba(255,255,255,0.08)` |
| `--border-strong` | `rgba(255,255,255,0.16)` |
| `--accent` | `--lime-400` |
| `--accent-hover` | `--lime-300` |
| `--accent-fg` | `--neutral-950` |
| `--accent-text` | `--lime-400` (15.18:1) |
| `--accent-subtle` | `rgba(200,242,48,0.12)` |
| `--ring` | `--lime-400` |

Dark is **selected**, not inverted: surfaces get lighter as they rise (elevation by lightness, since shadows barely read on dark), and status colours switch to their 400 steps.

---

## 4. Status colour usage

| State | Token | Icon (Lucide) | Example |
|---|---|---|---|
| Valid / accepted / paid | success | `CircleCheck` | Scanner "Checked in" |
| Expiring / partial / grace / warning | warning | `TriangleAlert` | "Balance due ₹500" |
| Rejected / expired / overdue | danger | `CircleX` | "Membership expired" |
| Informational / upcoming / frozen | info | `Info` / `Snowflake` (frozen) | "Starts 12 Dec" |

Status always ships with **icon + text label**; colour is never the only signal.

## 5. Elevation (shadows)

| Token | Light | Dark |
|---|---|---|
| `--shadow-xs` | `0 1px 2px rgba(11,11,12,0.05)` | none (use border) |
| `--shadow-sm` | `0 1px 2px rgba(11,11,12,0.04), 0 2px 8px rgba(11,11,12,0.04)` | `0 0 0 1px rgba(255,255,255,0.06)` |
| `--shadow-md` | `0 4px 16px rgba(11,11,12,0.06), 0 1px 3px rgba(11,11,12,0.05)` | `0 8px 24px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.08)` |
| `--shadow-lg` | `0 16px 48px rgba(11,11,12,0.12)` | `0 16px 48px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)` |
| `--shadow-neu` (admin light KPI tiles only) | `inset 0 1px 0 rgba(255,255,255,0.9), 0 6px 20px rgba(11,11,12,0.06)` | `inset 0 1px 0 rgba(255,255,255,0.04), 0 6px 20px rgba(0,0,0,0.4)` |

## 6. Tailwind v4 wiring

```css
/* src/app/globals.css (illustrative, not implementation) */
@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-fg: var(--fg);
  --color-fg-muted: var(--fg-muted);
  --color-accent: var(--accent);
  --color-accent-fg: var(--accent-fg);
  --color-border: var(--border);
  /* …every semantic token… */
}
```
Components use `bg-surface text-fg border-border`, never `bg-[#fff]` or `bg-neutral-0`. shadcn/ui's expected variables (`--background`, `--foreground`, `--primary`, `--muted`, `--card`, `--popover`, `--destructive`, `--ring`…) are aliased to these semantic tokens in one place ([THEMING](THEMING.md)).
