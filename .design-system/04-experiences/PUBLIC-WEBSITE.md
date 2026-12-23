# Public Website

Surface: `data-surface="site"` · References 1–4 ([DESIGN-REFERENCES](../02-brand/DESIGN-REFERENCES.md)) · SEO: [SEO](../08-engineering/SEO.md) · Motion: [SCROLL-ANIMATIONS](../07-motion/SCROLL-ANIMATIONS.md)

## 1. Goals
1. Win local search and convert visitors into enquiries and free trials.
2. Feel premium and editorial: white-first with selected black bands and lime accents.
3. Be fast: p75 mobile LCP < 2.5 s, INP < 200 ms, CLS < 0.1 [R-WEB-06].

## 2. Sitemap and pages

| Page | Path | Purpose | Key content | Primary CTA |
|---|---|---|---|---|
| Home | `/` | Brand + conversion | 16 sections below | Try for free |
| About | `/about` | What MuscleHub is | Built to Figma 203:8668 [C-108]: member app, front desk and admin dashboard; three principles; contact and plans links. Replaces the F3.5a story page | Contact us |
| Membership Plans | `/plans` | Compare and choose | **Not built: no approved Figma frame [C-108].** Links go to the plans on the home page (`/#plans`) | Enquire about {plan} |
| Trainers | `/trainers` | Trust | Trainer grid (placeholders "coming soon" [C-03]). Built F3.5a: 3 silhouette cards "Trainer profile coming soon", coaching points from home §11; trainer management Phase 2 [C-46] | Book a free trial |
| Facilities | `/facilities` | Show the space | Zones (strength, cardio, functional…), equipment list, amenities bento, gallery. Built F3.5a: alternating zone rows with full equipment lists, home §9 bento in a dark frame, gallery of the five areas | Visit / trial |
| Programs | `/programs`, `/programs/[slug]` | Training approaches | Strength, fat loss, beginners, functional; each with who it's for, a sample week, linked exercises. Built F3.5a: index of four photo cards; detail = who it's for, exercises (library names with level; public exercise pages are Phase 2, so not linked), seven-day sample week, other programs. Unknown slugs 404 (`notFound()` in `generateMetadata` so the first request is a real 404 under Cache Components) | Start with a free trial |
| Blog | `/blog`, `/blog/[slug]`, `/blog/category/[cat]` | SEO + authority | MDX articles [A-26]. (F3.5b was deferred [C-47], then built the same day [C-48].) Built F3.5b: `/blog` = page hero, category links (non-empty categories only), newest article featured in a dark inset frame, the rest as a numbered editorial index (02, 03…), draft note; category pages = same layout filtered, own title, description and canonical; article = breadcrumbs (Home › Journal › Category › title), category chip, title, description, author/date/read time, wide cover, 68ch body with a sticky table of contents from lg (collapsible below), draft note, author box, newer/older links, two related articles (same category first), lime free-trial CTA; CSS reading-progress bar; no motion in the body. Unknown slugs and empty categories are real 404s (proxy). All articles on one page until there are more than 12 | Related CTA block |
| Contact | `/contact` | Reach us | Built to Figma 203:8790 [C-108]: message form (demo, not connected), placeholder contact details, membership note. `?topic=` and `?plan=` fill in the subject | Send message |
| Safety | `/safety` | Train safely | Built to Figma 203:8960: six guidance cards, house-rules note | — |
| Support | `/help`, `/faqs`, `/report`, `/feedback` | Answers and reports | Built to Figma 190:7172 [C-108]: help topics with search, ten FAQs, two demo forms that are not connected. Two help guides are not written yet | — |
| Free Trial | `/free-trial` | Conversion | **Not built: no approved Figma frame [C-108].** Links go to `/contact?topic=free-trial` | Request my free trial |
| Login | `/login` | Members/staff entry | [AUTHENTICATION](../05-features/AUTHENTICATION.md) | Sign in |
| Legal | `/privacy`, `/terms`, `/cookies`, `/membership-policy`, `/refund-policy`, `/acceptable-use` | Compliance | Built to Figma 190:7173: Figma's draft copy, unchanged, with its [placeholders] and a "Draft for legal review" note. Final text needs counsel (Q-04) | — |
| Shared system states | 404 and 500 on any route, `/errors/401`, `403`, `500`, `503`, `offline`, `session-expired` | Recover | Built to Figma 190:7174 [C-108]; following a link offline shows the offline state and continues when the connection returns | — |

## 3. Homepage, section by section

> Light/dark rhythm: **D** = dark band (`data-tone="inverse"`), **L** = light. Target ≈ 70% light by scroll length.

| # | Section | Tone | Spec |
|---|---|---|---|
| 1 | **Navigation** | over hero | Transparent over the hero: white logo and links; after 80 px scroll becomes glass light (`--glass-site-light`, blur md) with dark text; height 72 → 64. Links (Figma 191:7165): Facilities, Programs, Trainers, Blog, About, Contact. Right: "Member login" (outline), **Free trial day** (white pill on hero, lime pill after scroll). Mobile: "Menu" button → full-screen sheet. Skip link first in DOM. |
| 2 | **Cinematic hero** | D (photo) | Inset rounded frame (`container-site-wide`, radius 32, 12 px from viewport edges), height `min(100svh - 24px, 920px)`; full-bleed dark gym photo or a 6–10 s muted looping video (poster image is the LCP element; the video only on fast connections and when not `prefers-reduced-motion` and not `Save-Data`). Bottom gradient scrim. |
| 3 | **Headline** | in hero | Three stacked lines, `display-2xl`, white, left-aligned in the lower-left third: e.g., "Show up. / Lift heavy. / Leave stronger." (final copy TBD). Apple-style line reveal on load (lines rise from masks with `blur(8px)` → sharp, 90 ms stagger, 800 ms, `expo.out`; exact choreography in [SCROLL-ANIMATIONS](../07-motion/SCROLL-ANIMATIONS.md)). **Rendered visible in HTML**; the animation is progressive enhancement. Supporting line `body-lg` at 70% white: "A premium strength gym in {locality}. Open {hours summary}." |
| 4 | **CTAs** | in hero | Primary `arrow-pill` lime **Try for free** → `/contact?topic=free-trial` [C-108]; secondary translucent dark pill **See the space** → `#facilities`. |
| 5 | **Floating info cards** | over hero bottom | Three compact cards (~160 px tall at desktop; 40 px tip controls) inset **inside** the frame's bottom band (ref 1; owner decision 2026-12-03, replacing the earlier "overlap the edge by ~50%"), each a different material: **(a)** white solid: "Open today · 5:30 am – 10:00 pm" with a live open/closed dot from settings; **(b)** dark glass: rotating training tips (3–5 short tips, prev/next arrows, auto-advance paused on hover/focus and under reduced motion); **(c)** lime solid: "Get a free trial day" + arrow button. Mobile: horizontal snap row below the hero. *No invented member counts* [C-03]. |
| 6 | **Gym statistics** | L | A row of 3–4 big numerals from settings only (floor area m², training zones, opening hours per week computed from the hours table, years open if set). `stat-xl` with small labels. Hidden stats if values missing. Count-up animation once on view (respects reduced motion). |
| 7 | **Introduction + asymmetric facility section** | L | Ref 1 second section. 5/7 grid. Left: outline chip "The space", statement `heading-xl` ("Built for people who train seriously, and for those just starting."), small "More" pill with arrow. Right: two rounded image cards with different heights (tall 4:5 "Strength zone", shorter 1:1 "Cardio zone"), white pill labels top-left, caption bottom-left over scrim, circular arrow button on the tall card; carousel arrows below (prev outline circle, next solid black circle) to reveal more zones. |
| 8 | **Training zones** | D | Black band. A horizontal pinned scroll (desktop only, one pin, ≤ 150% viewport scroll distance) or a simple snap carousel (mobile): zones each with photo, name, 1-line description, equipment highlights. |
| 9 | **Features and amenities** | D (continues) | Ref 1 bento inside the black band: dark tiles (`#141416`) with 48–64 px thin line icons and short labels (Certified coaches, Locker rooms, Wi-Fi, Parking, Showers, Body composition check, etc., from a configurable list); a centre photo tile with a giant lime `.MH` glyph overlay; numeric tiles (zones count, area m²). Tiles vary in size (1×1, 2×1, 1×2). |
| 10 | **Training that fits you** [C-42] | L | Replaces "Training programs". Numbered editorial list of training formats (01 Strength training · 02 Personal coaching · 03 Group training · 04 Beginner start): number pill, name `heading-lg`, one sentence, who it's for, arrow. Desktop: one large sticky photo on the left shows the active row (hover, focus or scroll position; CSS switch, tiny client island). Phones: a square thumbnail on each row. Formats are placeholders until the owner confirms them. |
| 11 | **Trainer introduction** | L (subtle `--bg-subtle`) | Split: large photo left (placeholder), copy right: "Coached, not just supervised", 3 short points, CTA "Meet the trainers". Trainer cards appear only when real profiles exist. Built in F3.3: inset `bg-subtle` panel, photo and copy side by side from xl (stacked below so the photo keeps coach and client in frame), points as numbered tiles, "Meet the trainers" → `/trainers`; points are placeholders (Q-17) [C-43]. |
| 12 | **Membership plans** | L | Plan cards from DB (`public_plans`): name, duration, price (`₹` formatted; or "Ask at reception" when null), 3–5 features, CTA "Enquire". Highlighted plan uses black card with lime CTA. Monthly-equivalent price line for longer plans ("₹1,333/month"). Note: "Payments at the gym: cash, UPI or bank transfer." Built in F3.3 [C-44]: static placeholder fixture until F2; each card leads with its length as a large numeral (01/03/06/12 months), price line below ("Ask at reception" while null), "Enquire" → `/plans?plan={slug}#enquire`; what every plan includes shown once above the cards; no highlighted plan until the owner picks one. |
| 12b | **More than a gym (community)** [C-42] | D (inset frame) | New. Dark inset rounded frame like the hero. `display-xl` statement + muted second line; tall lead photo with a second photo overlapping its lower corner (canvas-coloured ring); a short paragraph; three values as a numbered typographic list; a third photo closing the column. Men and women training together. No quotes, names or member counts [C-03]. Sits after the F3.3 trainer and plan sections, before transformations and blog. |
| 13 | **Transformations and testimonials** | D | **Hidden until real, consented content exists** (feature flag). F3.4: not rendered and no UI built; it arrives with real consented stories (Phase 2, P2-7). When live: horizontal cards with quote, first name, duration as member; transformation before/after only with written consent. |
| 14 | **Fitness blog** | L | Latest 3 posts: cover 3:2, category chip, title, read time. "All articles" link. Built in F3.4 [C-45]: "Journal": newest article large on the left (cover, chip, title, description, read time), the next two stacked on the right (compact rows with thumbnails below lg); "Draft" chip and placeholder note while articles are drafts; hidden when none is visible. |
| 15 | **Your first day starts here** [C-42] | L | Replaces the dark final CTA. Three stages (Explore → Meet the team → Start training) on a drawn line: horizontal from lg with photos stepping up towards the last stage, a vertical timeline on phones. Ends in a lime band: "Your first session is on us." + ink **Try for free** + "Ask a question" → `/contact`. The outlined marquee is dropped. |
| 16 | **Footer** | D | Figma 191:7318: statement and two buttons; columns Gym, Membership, Support, Legal, Visit and contact (labelled placeholders [C-03]); large wordmark; copyright, credit and legal links. Sent states and error pages show only the last row |

## 4. Interaction and motion summary
- GSAP: hero line reveal, image clip reveals (`clip-path: inset(…)` from bottom), zones pin (desktop), marquee, subtle hero parallax (image `y` up to 8%).
- Motion: buttons (press scale), nav state, mobile menu sheet, carousel arrows, card hover lift (`y: -4`, shadow), cursor-follow image in programs.
- No element is animated by both libraries ([ANIMATION-PRINCIPLES](../07-motion/ANIMATION-PRINCIPLES.md)).
- Everything is readable with JS disabled.

## 5. Content model
| Content | Source |
|---|---|
| Gym name, address, hours, phone, social | `gyms`, `gym_settings`, `gym_opening_hours` (fetched at build, revalidated by tag on change) |
| Plans | `public_plans()` (ISR, tag `plans`) |
| Hero/facility images | `public/images/` (v1) |
| Tips, programs, amenities | `src/content/site/*.ts` typed constants (copy-reviewed) [C-38] |
| Blog | `src/content/blog/*.mdx`, each exporting `metadata` (title, description, date, updated?, author, category, cover, readMinutes, tags, draft) [C-45] |

## 6. Forms
Free-trial and enquiry forms per [LEADS-AND-ENQUIRIES](../05-features/LEADS-AND-ENQUIRIES.md): progressive enhancement (works without JS via Server Action `<form action>`), inline validation, success state inline, honeypot.

**Phase 1A (no backend) [C-34, C-35]:**
- With JS, the form submits to `LeadsService` (demo data in `localStorage`), so the lead appears in the admin pipeline in the same browser.
- Without JS, the Server Action validates the input and returns the success state, but stores nothing.
- In both cases the success message reads **"Demo only: this enquiry was not sent to the gym."** No submission is presented as production-ready until Phase 1B adds persistent storage, and the website is not launched to production before then.

## 7. Accessibility specifics
Landmarks (`header`, `nav`, `main`, `footer`); one `h1` per page (hero headline on Home); carousels have previous/next buttons, are pausable and keyboard operable; marquee and auto-advancing cards pause on focus/hover and respect reduced motion (WCAG 2.2.2); text over images ≥ 4.5:1 (scrim enforced).

## 8. Acceptance criteria
- [ ] AC-WEB-01: All pages in §2 exist with unique titles/descriptions, canonical URLs and OG images.
- [ ] AC-WEB-02: Home renders all 16 sections in order; testimonials hidden without content.
- [ ] AC-WEB-03: Plans show live DB prices; changing a price in admin updates `/plans` after revalidation without a deploy.
- [ ] AC-WEB-04: Lighthouse mobile (throttled) Performance ≥ 90, Accessibility 100, SEO 100 on Home and Plans.
- [ ] AC-WEB-05: With JS disabled, Home content and forms work.
- [ ] AC-WEB-06: Under `prefers-reduced-motion`, no parallax, pinning, marquee motion or auto-advance occurs.
- [ ] AC-WEB-07: The page is ≈ 70% light by scroll length (visual review), lime used only as fills.
