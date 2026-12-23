# Content Placeholders

No final logo, photos, trainer bios or prices exist yet [C-03]. Placeholders let us build the real layouts without lying to users.

## Rules

1. **Every placeholder is flagged in data or code.**
   - Database rows: `is_placeholder boolean not null default false` on `membership_plans`, `trainers` (Phase 2), `site_content` blocks.
   - Images: placeholder files live under `public/placeholders/` and are listed in `src/content/placeholders.json` with source and licence. Remote Unsplash sources ask for a bounded size (`?w=2400&q=80&fm=jpg`): Next.js aborts an upstream image download after 7 s, and full originals (about 7 MB) miss that on a cold cache (`tests/unit/site-images.test.ts`).
2. **Production guard.** **Not built yet; required before the website launches.** A build check (`scripts/check-placeholders.ts`) will fail the **production** build if any public page renders a placeholder price, bio or testimonial. Placeholder *photos* are allowed only if licensed for commercial use (Unsplash / Pexels licence recorded).
3. **No fake proof.** Never ship invented numbers ("10,000+ members"), testimonials, reviews, ratings or transformation photos. Sections that need them are hidden until real content exists (feature flag `content.testimonials.enabled`).
4. **Placeholder copy is believable but generic.** No lorem ipsum in shipped layouts; use realistic sentences that are clearly replaceable.

## Inventory

| Asset | Placeholder | Replace with | Where used |
|---|---|---|---|
| Logo | Interim Geist wordmark + lime dot ([BRAND-IDENTITY](BRAND-IDENTITY.md)) | Final logo SVG | Nav, footer, favicon, app icon, receipts |
| Hero photo/video | Licensed stock: dark gym, athlete mid-movement, 2400 px wide | Commissioned shoot | Home hero |
| Facility photos | Licensed stock: weights area, cardio, functional zone | Real gym photos | Home §7–8, Facilities page |
| Trainer photos and bios | Silhouette avatar + "Trainer profile coming soon" | Real headshots, bios, certifications | Trainers page, home §11 |
| Plans and prices | 4 rows: Monthly / Quarterly / Half-yearly / Annual with `price = null` → displays "Ask at reception"; shared inclusions (full access in opening hours, every zone, free trial day) also placeholders [C-44] | Owner's catalogue (Q-02) | Plans page, home §12 |
| Testimonials / transformations | Section hidden | Real member stories with written consent | Home §13 |
| Gym stats (home §6) | Show only stats derivable from settings or data: floor area (setting), zones count (setting), opening hours. Member counts shown only when `show_public_member_count` is on and computed live. | Real values | Home §6 |
| Exercise images | Neutral grey 4:3 frame with muscle-group icon and exercise name | Licensed or shot images | Library |
| Exercise videos | None (field null; UI hides player) | Hosted video URLs | Exercise detail |
| Blog posts | 3 MDX drafts marked `draft: true` (not published, not in sitemap; shown on home §14 in local/preview builds only, with "Draft" chips) [C-45]: first four weeks, progressive overload, recovery basics; general advice, to be reviewed by a coach. F3.5b [C-48]: readable at `/blog/{slug}` in local/preview only, with a "needs a coach's review" note; 404 on production | Real articles | Blog |
| Address, phone, map | Empty settings; UI hides blocks without values | Owner's details (Q-01) | Footer, contact, JSON-LD |

## Image placeholder specification

- Format: AVIF + WebP via `next/image`; supply 2400 px wide masters.
- Each placeholder image has descriptive `alt` text as if real ("Dumbbell rack in the strength zone"), and the alt is updated when replaced.
- Aspect ratios are fixed by the layout (see [PUBLIC-WEBSITE](../04-experiences/PUBLIC-WEBSITE.md)) so swapping images never causes layout shift.
