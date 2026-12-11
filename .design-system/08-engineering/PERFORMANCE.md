# Performance

## Budgets (p75, mobile, field data via Vercel Speed Insights)
| Metric | Website | Member app | Admin |
|---|---|---|---|
| LCP | < 2.0 s (goal), < 2.5 s (limit) | < 2.5 s | < 2.5 s (desktop) |
| INP | < 200 ms | < 200 ms | < 200 ms |
| CLS | < 0.05 | < 0.1 | < 0.1 |
| First-load JS (gzipped, route) | ≤ 160 KB Home, provisional, strict (excl. deferred GSAP) [C-41] | ≤ 180 KB | ≤ 250 KB (charts lazy) |
| Scanner decode → result shown | — | — | < 1 s p95 on 4G |
| Set log tap → UI updated | — | < 50 ms (optimistic) | — |

Home budget note [C-41]: measured as the gzip size of every JS file the home page loads, excluding the deferred GSAP chunk. The framework floor alone (React DOM + Next.js runtime, measured on F1's static home) is 134.4 KB, so the original 130 KB was unreachable. 160 KB is a strict target: measured and reported after every F3 milestone; raised again only with evidence and owner approval. Keep prioritising code splitting, lazy loading and minimal client JS.

App route note [C-63]: app routes are reported as three figures, and nothing is left out of them for loading late.
- **Initial**: the gzip size of the `<script src>` files in the route's HTML (the `nomodule` polyfill excluded, as for Home). This is what the 180 KB member-app budget applies to.
- **Home-ready**: initial plus every script fetched until the screen is usable. For `/app` that is the demo runtime (services, store, seed, rules, zod), which Home's data needs.
- **Interaction-specific**: what loads on first use of something, such as the drawer or the demo menu.

Measured on a production build, 2026-12-05 (C-63, final, including the load-failure handling):

| Route | Initial | Loaded after hydration | Total when ready | On first use |
|---|---|---|---|---|
| `/` | 154,199 B | 49,695 B (GSAP and section motion, deferred by design) | 203,894 B | — |
| `/app` (Member Home) | **173,331 B** (was 275,780 B) | 77,801 B: demo runtime 41,603, zod 32,042, badge status and helpers 4,156 | **251,132 B** (was 275,780 B) | drawer 15,973 B; demo menu 17,898 B (its "Dev tools" link isn't prefetched) |
| `/login` | 214,164 B (the forms validate with zod) | 69,068 B (demo runtime for the session check and the badge) | 283,232 B | demo menu as above |

The deferred runtime is Phase 1A only: Phase 1B replaces it with the Supabase client behind the same loader (`src/services/mock/load.ts`), and the Home-ready figure must be measured again then. `tests/unit/app-first-load.test.ts` fails if the runtime, zod, the drawer or the demo menu return to the member app's first load.

## Browser support policy
**Baseline Widely available** features need no fallback (modern-web-guidance). Newer features (View Transitions, `text-wrap: pretty`, `@starting-style`, `BarcodeDetector`, Wake Lock) are progressive enhancements with fallbacks. Policy recorded in `AGENTS.md`. Minimum targets: last 2 versions of Chrome/Edge/Firefox, Safari 16.4+ (iOS PWA), Samsung Internet current.

## Rendering strategy
| Route | Strategy |
|---|---|
| Website pages | Static (SSG) with ISR tags (`plans`, `gym-profile`, `hours`, `blog`) |
| Blog | Static per post at build |
| Member/admin | Dynamic (per-user), streamed with Suspense; parallel data fetching |
| Exports | Streamed responses |

## Images
- `next/image` everywhere; AVIF then WebP; explicit `sizes` matching layout breakpoints; `priority`/`fetchPriority="high"` only on the hero LCP image; everything else lazy.
- Hero: art-directed sources (mobile portrait crop ≤ 120 KB AVIF, desktop ≤ 250 KB).
- Fixed aspect ratios for all images (no CLS).
- Placeholder: blurred `blurDataURL` (generated at build for local images).
- Video (hero): only on fast connections (`navigator.connection.effectiveType === '4g'` and no `saveData`) and not under reduced motion; `preload="none"` + poster.

## Fonts
- Geist via `next/font` (self-hosted, `display: swap`, preloaded by Next), variable fonts, subset Latin. `adjustFontFallback` to avoid CLS. Geist Mono loaded only on surfaces that need it (admin/app), not on the website Home.

## JavaScript
- Server Components by default; client islands small.
- Dynamic import: GSAP (site, after LCP), Recharts (where charts are visible), scanner (`qr-scanner` + worker), MDX components, command palette.
- `optimizePackageImports` for `lucide-react` and similar; no barrel imports of big libraries.
- Third-party scripts: none on the website except Vercel Analytics/Speed Insights (tiny, deferred). No tag managers, chat widgets or map embeds on load (map as static image + link).
- Break up long tasks (INP): heavy client work (CSV parsing, chart data transforms) moved to the server or chunked with `scheduler.yield()` where available, falling back to `setTimeout`.

## Data
- Parallel fetches (`Promise.all`) in Server Components; no request waterfalls.
- Pagination server-side (25/50 rows); never `select *` for lists (explicit columns).
- Indexes per [DATABASE-SCHEMA](../06-architecture/DATABASE-SCHEMA.md); every list query has an index starting with `gym_id`.
- RLS helper functions wrapped in `(select …)` for per-statement evaluation.
- Report functions target < 300 ms; snapshot table only if exceeded.
- Vercel functions in `bom1`, next to Supabase `ap-south-1` (Mumbai) once the backend is integrated (Phase 1B). Phase 1A budgets are measured on preview deployments with mock data; re-measure on real data before launch (RG-12).

## Animation performance
Transform/opacity only; ≤ 3 blurred layers per viewport; GSAP deferred; ScrollTriggers ≤ 12 per page; animations paused offscreen; tested on a mid-range Android with 4× CPU throttle.

## Monitoring
Vercel Speed Insights (field CWV per route), Lighthouse CI on PRs for Home, Plans, Blog post, `/app` (authenticated fixture) with budgets that fail the build on regression > 10%.
