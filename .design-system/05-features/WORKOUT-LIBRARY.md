# Workout Library

Phase: **v1** · R-APP-04 · C-19 · Starter content: [EXERCISE-STARTER-CATALOG](EXERCISE-STARTER-CATALOG.md)

## 1. Purpose
A browsable, searchable exercise reference organised by muscle group, with clear instructions and safety guidance, that powers workout templates and logging.

## 2. User roles
Member (browse, search, favourite), Owner (manage library, categories, media), Trainer P2 (manage), Receptionist (read-only in admin).

## 3. User flows
- **Browse:** Workout tab → Library → category grid (Chest, Back, Shoulders, Biceps, Triceps, Legs, Abs & Core, Forearms, Full Body) → exercise list (filters: equipment, difficulty; sort A–Z / most used) → exercise detail. Example path: Chest → Barbell Bench Press → detail.
- **Search:** debounced search across name, muscles and equipment ("incline", "dumbbell", "lats").
- **Favourite:** heart toggle on list and detail; Favourites filter chip; optimistic update.
- **Add to workout:** from detail, "Add to today's workout" (if a workout is in progress) or "Add to my template".
- **Admin manage:** Exercises page: table with filters; create/edit form with all fields, image upload, video URL, instruction steps (reorderable), mistakes/safety lists, variations picker, publish toggle. Categories page: name, image, order.

## 4. UI requirements (member app)
- **Category grid:** 2 columns, tiles 4:5 with photo (placeholder per [CONTENT-PLACEHOLDERS](../02-brand/CONTENT-PLACEHOLDERS.md)), dark gradient scrim, category name bottom-left, exercise count. Not identical boxes: Full Body spans 2 columns as a wide tile.
- **Exercise list:** rows (not cards): 56 px thumbnail, name, primary muscle · equipment, difficulty dots (1–3), favourite heart.
- **Exercise detail:**
  1. Media hero (16:10 image, or video poster with play; lite embed loads on tap).
  2. Name (`app-title`), chips: primary muscle, equipment, difficulty.
  3. "Target" row: sets × reps, rest (e.g., `3 × 8–12 · Rest 90 s`).
  4. Muscles: primary + secondary (pills).
  5. **How to do it:** numbered steps.
  6. **Breathing**.
  7. **Common mistakes** (list with `CircleX` icons, muted).
  8. **Safety** (callout with `TriangleAlert`, info styling, not alarmist).
  9. **Variations** horizontal row.
  10. Your history (if logged): last performance, PR, a small strength line chart.
  11. Sticky bottom action: "Add to workout".
- Text blocks max 60ch; generous spacing; collapsible sections on long content.

## 5. Business rules
| # | Rule |
|---|---|
| WL-1 | Global exercises (`gym_id null`) are visible to all gyms; gym-specific exercises only to that gym. Gyms can't edit global rows; they can **clone** to customise. |
| WL-2 | Only `is_published` exercises appear to members. |
| WL-3 | An exercise referenced by logs or templates cannot be deleted; it can be unpublished. |
| WL-4 | Each exercise has exactly one primary category; secondary muscles are free-tagged from a controlled list. |
| WL-5 | Default sets/reps/rest are suggestions; templates and logs override them. |
| WL-6 | Content is general guidance; the library footer states "Consult a trainer or doctor if you have an injury or medical condition." |

## 6. Data requirements
`workout_categories`, `exercises`, `exercise_variations`, `exercise_favorites`; media in `exercise-media`. Fields as in [DATABASE-SCHEMA §8](../06-architecture/DATABASE-SCHEMA.md). Controlled muscle list: chest (upper/mid/lower), front_delts, side_delts, rear_delts, lats, upper_back, traps, lower_back, biceps, brachialis, triceps, forearms, quads, hamstrings, glutes, adductors, abductors, calves, abs, obliques, hip_flexors.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

Library reads are simple RLS-guarded selects (published + scope). Search uses the generated `tsvector` with `websearch_to_tsquery('simple', q)` plus trigram fallback. Library pages are cacheable per gym (tag `exercises:{gym}`; revalidated on admin change).

## 8. Validation
Name 3–80, unique slug per scope; at least 3 instruction steps to publish; image required to publish (placeholder allowed, flagged); video URL https from allow-list (youtube.com, youtu.be, vimeo.com, storage host); reps min ≤ max; rest 0–600 s.

## 9. Error states
Media upload fails → keep form state, retry. Video unavailable → hide the player, show the image. Empty category → "No exercises here yet."

## 10. Edge cases
Exercise renamed → slug kept (old links work); duplicate names across scopes allowed (gym clone). Member favourites an exercise later unpublished → hidden from list with "No longer available" in favourites. Offline → library pages cached by the service worker (stale-while-revalidate) for the last viewed categories.

## 11. Security considerations
Write access only `exercises.manage`; public media bucket contains no personal data; video embeds use `youtube-nocookie.com` and are loaded only on tap (privacy + performance).

## 12. Acceptance criteria
- [ ] AC-WL-01: All nine categories show with their exercise counts; navigating Chest → Barbell Bench Press shows every required field.
- [ ] AC-WL-02: Search "dumbbell row" returns the Dumbbell Row first.
- [ ] AC-WL-03: Favourites persist across devices and appear under the Favourites filter.
- [ ] AC-WL-04: Unpublished exercises are invisible to members but visible to owners.
- [ ] AC-WL-05: Deleting a logged exercise is blocked with a clear message.
