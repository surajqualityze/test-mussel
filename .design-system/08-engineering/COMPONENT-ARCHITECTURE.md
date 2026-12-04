# Component Architecture

## Layers
```
src/components/ui/*             shadcn primitives (Button, Input, Dialog…), restyled with tokens; no business knowledge
src/components/shared/*         cross-surface composites (StatCard, EmptyState, MoneyText, DateText, StatusPill, DataTable)
src/components/charts/*         Recharts wrappers enforcing DATA-VISUALIZATION rules
src/components/qr/*             QRCode, MembershipCard (screen/print/download)
src/features/<feature>/*        feature UI, Zod schemas, data.ts (read hooks + commands: the only data entry point)
src/app/(surface)/_components   surface-specific sections and screens
src/app/(surface)/**/page.tsx   Server Component: static content + layout; data-driven screens mount a client container that uses data.ts
```
Components never import a data source or storage. Presentational and form components receive data as props and call commands passed in or imported from `src/features/<feature>/data.ts`. Only thin route containers call the read hooks. In Phase 1A these run in the browser on `localStorage` demo data. In Phase 1B containers may switch to Server Component prefetch, and the presentational components stay unchanged ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)).
Dependencies flow downward only (`ui` imports nothing from above; `shared` imports `ui`; pages import all).

## Server vs client split
| Component | Type | Why |
|---|---|---|
| Pages, layouts, data sections | Server | Data fetching under RLS, zero JS |
| Forms | Client (RHF) inside a Server page | Interactivity; submit via Server Action |
| DataTable | Client shell; data from server via search params | URL-driven state, server pagination |
| Charts | Client, dynamically imported (`next/dynamic`, `ssr: false` only if needed; prefer SSR with a static first render) | Recharts needs the DOM |
| Scanner | Client, dynamically imported | Camera, workers |
| Set logger | Client | Offline queue, timers |
| Nav, drawer, sheets | Client | Motion |
| Website sections | Server + small client islands for animation | SEO + performance |

## Patterns
- **Props in, events out.** Composite components receive data and callbacks; they don't fetch. Exceptions: realtime hooks (`useLiveAttendance(gymId)`), offline hooks.
- **Variant APIs via `cva`**, not boolean prop explosions (`<Button variant="primary" size="lg">`).
- **Polymorphism** with Radix `Slot` (`asChild`) for links styled as buttons.
- **Formatting components:** `<MoneyText value={1500} />`, `<DateText value="2027-02-14" />`, `<DurationText seconds={1980} />` guarantee consistent `en-IN`/IST output everywhere.
- **Status mapping in one place:** `membershipStatusMeta(status) → { label, icon, tone }` used by every pill, card and table.
- **Permission-aware UI:** `<Can perm="payments.refund">…</Can>` reads the request-scoped permission set. It only hides; the server enforces.
- **Empty/loading/error** are part of each composite's contract (props or Suspense/error boundaries), never improvised per page.
- **Accessibility built in:** every interactive composite documents its keyboard model and ARIA in a JSDoc block.

## Surface independence
Components never read `data-surface` in JS. They use semantic tokens, and the surface scope does the rest ([THEMING](../03-design-system/THEMING.md)). A component that genuinely needs a different structure per surface gets two components, not a `surface` prop.

## Example: StatCard contract
```ts
type StatCardProps = {
  label: string;
  value: number | null;            // null → loading or unavailable
  format: "count" | "money" | "percent" | "duration";
  delta?: { value: number; period: string; direction?: "up-good" | "down-good" | "neutral" };
  href: string;                    // every KPI drills down (AC-ADM-03)
  definition: string;              // tooltip text from BUSINESS-ANALYTICS
  sparkline?: number[];
};
```

## Documentation of components
No Storybook in v1 [Proposed]. Instead a private `/admin/_design` route (owner + dev only, `noindex`, excluded in production builds by env flag) renders every primitive and composite in all five surface/theme combinations for visual review and Playwright screenshot tests.
