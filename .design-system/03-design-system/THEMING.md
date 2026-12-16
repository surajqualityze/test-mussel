# Theming

> **Figma sync (2026-12-16, C-81):** the scope model stays. Figma adds a fourth app scope, `[data-surface="trainer"]` [Proposed], inheriting the member mapping plus `trainer/*` tokens (dark only). Admin keeps light + dark (Figma collection *Admin* has both modes). The *What changes between admin light and dark* table below describes the pre-Figma lime admin; the Figma values are in [DESIGN-TOKENS §4](DESIGN-TOKENS.md).

## Model

Two orthogonal attributes on a wrapping element:

| Attribute | Values | Set by |
|---|---|---|
| `data-surface` | `site` · `member` · `admin` | Route-group layout (`src/app/(site)/layout.tsx` etc.) on `<body>` or the root wrapper |
| `data-theme` | `light` · `dark` (admin only) | `next-themes` (`attribute="data-theme"`), persisted in `localStorage`, default `system` |

The website is light-first with explicit black **sections** (a section sets `data-tone="inverse"`, which remaps `--bg`, `--fg`, `--border`, `--ring` locally). The member app is dark-only in v1 [Proposed; see VISUAL-DIRECTION]. Admin supports both themes [C-20].

```css
/* Illustrative structure */
:root { /* primitives only */ }
[data-surface="site"] { /* site semantic mapping */ }
[data-surface="site"] [data-tone="inverse"] { /* black band remap */ }
[data-surface="member"] { color-scheme: dark; /* member mapping */ }
[data-surface="admin"][data-theme="light"] { color-scheme: light; /* … */ }
[data-surface="admin"][data-theme="dark"]  { color-scheme: dark;  /* … */ }
```

### Implementation notes (F1)
- `next-themes` writes `data-theme` on `<html>`, while `data-surface` sits on the surface wrapper. Admin light is the default mapping of `[data-surface="admin"]`. Dark applies via `[data-theme="dark"] [data-surface="admin"]:not([data-theme="light"])` or `[data-surface="admin"][data-theme="dark"]`, so the gallery can pin either theme locally. `enableColorScheme` is off; each surface sets its own `color-scheme`.
- Tailwind's `dark:` variant is redefined to mean "inside a dark scope": the member surface, a website black band, or admin dark.
- Tailwind's default colour palette is removed (`--color-*: initial`), so only semantic colour utilities exist.
- Tokens live in `src/styles/tokens.css`, aliases in `src/styles/shadcn-aliases.css`, and the Tailwind mapping in `src/app/globals.css`.

## shadcn/ui variable aliasing

shadcn components read `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1…5`, `--sidebar-*`. **We alias them once**, per surface, to our semantic tokens:

| shadcn | MuscleHub semantic |
|---|---|
| `--background` | `--bg` |
| `--foreground` | `--fg` |
| `--card` | `--surface` |
| `--popover` | `--surface-raised` |
| `--primary` / `--primary-foreground` | `--accent` / `--accent-fg` |
| `--secondary` | `--bg-subtle` |
| `--muted` / `--muted-foreground` | `--bg-subtle` / `--fg-muted` |
| `--accent` (shadcn's hover tint) | `--accent-subtle`, exposed as `--sc-accent` / `bg-sc-accent` so it never collides with our brand `--accent` |
| `--destructive` | `--status-danger-fg` |
| `--border`, `--input` | `--border`, `--border-strong` |
| `--ring` | `--ring` |
| `--chart-1…6` | our validated palette |

Naming collision: shadcn's `--accent` means "subtle hover background", while ours means "brand action". In our CSS, **our** semantic token is named `--accent`, and the shadcn alias layer is generated in `src/styles/shadcn-aliases.css` so the collision is contained in one file.

## Theme switching (admin)

- Toggle in the top bar (Light / Dark / System) via `next-themes`.
- No flash: `next-themes` injects the attribute before paint; `<html suppressHydrationWarning>`.
- Transition: none on the whole page (avoid every element animating). Optionally a same-document **View Transition** cross-fade of the root, 200 ms, skipped under reduced motion.
- Charts read CSS variables at render, and re-render on theme change (subscribe to `resolvedTheme`).

## What changes between admin light and dark (not an inversion)

| Aspect | Light | Dark |
|---|---|---|
| Elevation | Shadows | Lighter surfaces + 1 px rings |
| Accent text | `--lime-800` (lime is too light for text) | `--lime-400` |
| Status | 600 steps | 400 steps |
| Neumorphism | Inner highlight + soft shadow | Top highlight only |
| Chart palette | Light palette | Separately validated dark palette |
| Images/avatars | As is | 92% brightness filter on large photos to avoid glare |
| Borders | Opaque neutrals | White at 8–16% alpha |

## Testing

Every component story or test page renders in: site, site-inverse, member, admin-light, admin-dark. Visual regression snapshots cover all five ([TESTING](../08-engineering/TESTING.md)).
