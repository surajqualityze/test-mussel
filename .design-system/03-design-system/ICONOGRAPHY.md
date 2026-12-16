# Iconography

> **Figma sync (2026-12-16, C-81):** Figma draws its own icon sets: Member/Trainer **24 px** line icons (56 components, `Icon/*`, e.g. home, workouts, qr, apps, flame, snowflake) and Admin **20 px** icons (51 components, `Admin/Icon/*`). They follow Lucide's grid and names closely; implement them with the matching Lucide icon (rule below) and add a custom icon only where no Lucide equivalent exists. Sizes: Member 24 (20 inside 44 px circles), Admin 20.

## Library

**Lucide** (`lucide-react`) only. Tree-shaken named imports (`import { Dumbbell } from "lucide-react"`). No second icon set; custom icons are drawn on Lucide's 24 px grid, 2 px stroke, round caps and joins, and stored in `src/components/icons/`.

## Sizing and stroke

| Context | Size | Stroke |
|---|---|---|
| Inline with 14–15 px text | 16 px | 1.75 |
| Buttons, inputs, table actions | 18 px | 1.75 |
| Nav (admin sidebar, member bottom nav) | 20 / 24 px | 1.75 |
| Feature tiles (website bento, ref 1) | 48–64 px | 1.25 (thinner at large sizes keeps the optical weight) |
| Empty states | 24 px inside a 48 px circle | 1.75 |

Stroke is set globally via a wrapper (`<Icon>` with `absoluteStrokeWidth`) so it stays visually consistent across sizes.

## Rules

- Icons inherit `currentColor`. Colour comes from text tokens, never a hardcoded fill.
- An icon beside a text label is decorative: `aria-hidden="true"`. An icon-only button has an `aria-label` and a tooltip.
- One metaphor per concept across the product (table below). Don't introduce synonyms.
- No sparkle (`Sparkles`) icons anywhere (anti-AI-generic rule).
- No emoji in UI chrome. Emoji are allowed only in user-authored content (announcement text).

## Canonical icon map

| Concept | Lucide icon |
|---|---|
| Home / overview | `House` / `LayoutDashboard` |
| Workout, exercise | `Dumbbell` |
| Progress, charts | `ChartSpline` |
| Attendance, check-in | `CalendarCheck` |
| Check-in action | `LogIn` |
| Check-out action | `LogOut` |
| QR / membership card | `QrCode` / `IdCard` |
| Scanner | `ScanLine` |
| Member | `User` / `Users` |
| Profile | `CircleUser` |
| Membership plan | `BadgeCheck` |
| Freeze | `Snowflake` |
| Payment | `IndianRupee` |
| Receipt | `ReceiptText` |
| Refund | `Undo2` |
| Cash / UPI / bank | `Banknote` / `Smartphone` / `Landmark` |
| Expense | `Wallet` |
| Lead / enquiry | `Inbox` |
| Notification | `Bell` |
| Announcement | `Megaphone` |
| Settings | `Settings` |
| Staff / roles | `ShieldCheck` |
| Audit log | `History` |
| Body weight | `Scale` |
| Measurement | `Ruler` |
| Streak | `Flame` |
| Personal record | `Trophy` |
| Achievement badge | `Medal` |
| Rest timer | `Timer` |
| Water | `GlassWater` |
| Nutrition | `Apple` |
| Trainer | `Whistle` if available in installed Lucide version, else `UserCog` |
| Hours | `Clock` |
| Location | `MapPin` |
| Phone / WhatsApp | `Phone` / `MessageCircle` |
| Export | `Download` |
| Success / warning / danger / info | `CircleCheck` / `TriangleAlert` / `CircleX` / `Info` |
| Website CTA arrow | `ArrowUpRight` |
| Carousel | `ArrowLeft` / `ArrowRight` |

Icon names must be checked against the installed `lucide-react` version (Lucide occasionally renames icons).

## Muscle-group pictograms

The workout library needs body-region pictograms (Chest, Back, Shoulders, Biceps, Triceps, Legs, Abs & Core, Forearms, Full Body). Lucide has none. **[Proposed]** commission or draw a set of nine simple front/back silhouettes with the target region highlighted in `--accent`, matching Lucide's stroke style, as inline SVG components. Until then, category cards use photography placeholders and text only.
