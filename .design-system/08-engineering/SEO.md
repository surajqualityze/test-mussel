# SEO

Goal: rank for local gym searches in the gym's locality and city, and for fitness topics via the blog. Gym details come from settings (Q-01).

## 1. Semantic structure
- Server-rendered HTML for all public content; one `h1` per page; descriptive headings with locality where natural ("A strength gym in {locality}, {city}").
- Breadcrumbs on inner pages (visible + `BreadcrumbList` JSON-LD).
- Descriptive link text (no "click here"); internal links in body copy.

## 2. Metadata strategy (Next.js Metadata API)
| Page | Title pattern (≤ 60 chars) | Description (≤ 155 chars) |
|---|---|---|
| Home | `Mussel Hub · Gym in {Locality}, {City}` | Premium strength & fitness gym in {locality}. Open {hours}. Book a free trial. |
| Plans | `Gym Membership Plans & Prices · Mussel Hub {City}` | Monthly, quarterly, half-yearly and annual plans… |
| Facilities | `Gym Facilities & Equipment · Mussel Hub` | |
| Trainers | `Personal Trainers · Mussel Hub {City}` | |
| Programs | `Training Programs · Mussel Hub`; detail `{Program} Program · Mussel Hub` | |
| Blog post | `{Post title} · Mussel Hub` | Post description |
| Contact | `Contact & Timings · Mussel Hub {Locality}` | Address, phone, hours |
| Free trial | `Free Trial Day · Mussel Hub {City}` | |

- `metadataBase` = `NEXT_PUBLIC_SITE_URL`; title template `%s · Mussel Hub`. Implemented in `src/lib/site-url.ts` (F3.5b [C-48]): local builds fall back to localhost and previews to their Vercel URL; a production deployment fails the build unless the variable names the real domain.
- **Canonical** on every page (`alternates.canonical`), absolute, no query strings; blog pagination canonical to itself.
- **Open Graph:** `og:type` (website / article), title, description, `og:image` 1200×630 generated per page via `opengraph-image.tsx` (brand layout: black, lime dot, title), `og:locale en_IN`, `og:site_name Mussel Hub`.
- **Twitter:** `summary_large_image`, same image.
- `/app`, `/admin`, `/login`, `/auth/*`: `robots: { index: false, follow: false }` plus `X-Robots-Tag` header.
- Brand spelling: "Mussel Hub" everywhere, with no misspelt variants in copy or metadata ([README](../README.md) rule). If Search Console later shows people searching a misspelling, the owner decides whether to add a clarifying line. That would be a new decision-log entry.

## 3. Sitemap and robots
- F3.5b status [C-48]: `src/app/sitemap.ts` exists with blog entries only (published posts, their categories, `/blog`); static pages, programs and `robots.ts` come in F3.5d.
- `src/app/sitemap.ts`: static pages + programs + published blog posts (with `lastModified` from frontmatter `updated`), excluding drafts and noindex routes. Images included for blog covers.
- `src/app/robots.ts`: allow all for public paths; disallow `/app`, `/admin`, `/auth`, `/login`; sitemap URL. Preview deployments: `Disallow: /` (env-based).

## 4. Structured data (JSON-LD)
| Page | Types |
|---|---|
| All public | `Organization` (name, url, logo, sameAs socials) |
| Home, Contact | `HealthClub` (subtype of `LocalBusiness`/`SportsActivityLocation`): name, image, address (`PostalAddress`), geo, telephone, url, `openingHoursSpecification` from settings (per weekday; special dates via `specialOpeningHoursSpecification` when overrides exist), `priceRange` ("₹₹" or from plans), `amenityFeature`, `hasMap` (Google Maps URL). Missing fields omitted, never faked. |
| Plans | `OfferCatalog` with `Offer` per public plan with a set price (`price`, `priceCurrency INR`) |
| Plans, Free trial | `FAQPage` for visible FAQs only |
| Blog post | `Article`/`BlogPosting`: headline, image, datePublished, dateModified, author (`Person` or `Organization`), publisher |
| Inner pages | `BreadcrumbList` |
| Trainers (when real) | `Person` with `jobTitle`, `worksFor` |

No `AggregateRating`/`Review` markup unless real, first-party reviews exist (Google policy and our honesty rule).

## 5. Local SEO
- NAP (name, address, phone) identical across site footer, contact page, JSON-LD and the Google Business Profile (GBP); sourced from one settings record.
- GBP: link from footer and contact; encourage reviews on GBP (not on-site).
- Locality landing content: Home/Contact mention locality, landmarks and nearby areas naturally (owner to supply; Q-01).
- Embedded map loaded on demand (click to load) to protect performance.
- Hours always current (settings → revalidate).

## 6. Fitness SEO and blog architecture
- Categories: Training, Nutrition, Beginners, Recovery, Gym Life. URLs `/blog/{slug}` (flat) and `/blog/category/{category}`.
- Each post: target keyword intent, 1,000–2,000 words, original content reviewed by a trainer, cover image with alt, table of contents for long posts, author box, updated date, related posts (same category), CTA block (free trial).
- Internal linking: posts link to relevant **programs** and **exercises** (public exercise pages are a Phase 2 SEO opportunity: `/exercises/{slug}` from the library [Proposed]); programs link to plans; every page links to free trial.
- Pillar pages: Programs act as hubs; blog posts link up to them.

## 7. Images
`next/image`, descriptive file names (`strength-zone-squat-racks.avif`), meaningful `alt`, width/height set, lazy below the fold, covers 1200 px wide min for OG.

## 8. Performance and accessibility
CWV budgets in [PERFORMANCE](PERFORMANCE.md) (ranking signal); accessibility per [ACCESSIBILITY](ACCESSIBILITY.md).

## 9. Measurement
Google Search Console (domain property), sitemap submitted; Vercel Web Analytics for traffic; UTM capture into leads to attribute enquiries to channels.

## 10. Acceptance criteria
- [ ] AC-SEO-01: Every public page has a unique title, description, canonical, OG and Twitter tags (automated test crawls the sitemap).
- [ ] AC-SEO-02: JSON-LD validates in the Rich Results Test (HealthClub, BreadcrumbList, Article, FAQPage).
- [ ] AC-SEO-03: `/app` and `/admin` return `noindex` and are disallowed in robots; preview deployments disallow all.
- [ ] AC-SEO-04: Changing hours in settings updates footer, contact page and JSON-LD after revalidation.
