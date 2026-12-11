# Exercise Starter Catalog

Curated starter list for the global library [C-19]. Media are placeholders until provided or licensed. Full instruction text (steps, breathing, mistakes, safety, variations) is written per exercise in a single content file written once during implementation: `src/services/fixtures/exercises.json` in Phase 1A (kept permanently [C-37]), which becomes the source for `supabase/seed/exercises.json` in Phase 1B [C-31], following the content template below. **Instructional content must be reviewed by a certified trainer at the gym before publishing** (flag `is_published = false` until reviewed).

> **Phase 1A demo exception [C-65, D3], mock only.** The browser demo publishes ten exercises (Full Body A and B) with general text written for the demo, labelled "Demo content · not reviewed by a trainer". This does not change the rule above: real gym content, and anything seeded in Phase 1B, stays unpublished until a certified trainer reviews it.

Legend: Diff = B beginner / I intermediate / A advanced. Default = sets × reps · rest.

## Content template (per exercise)
```json
{
  "slug": "barbell-bench-press",
  "name": "Barbell Bench Press",
  "category": "chest",
  "primary_muscle": "chest_mid",
  "secondary_muscles": ["front_delts", "triceps"],
  "equipment": ["barbell", "bench"],
  "difficulty": "intermediate",
  "mechanics": "compound",
  "tracking_type": "weight_reps",
  "default_sets": 3, "default_reps_min": 6, "default_reps_max": 10, "default_rest_seconds": 120,
  "instructions": [
    "Lie on the bench with eyes under the bar, feet flat, shoulder blades pulled back and down.",
    "Grip the bar slightly wider than shoulder width and unrack it over your shoulders.",
    "Lower the bar under control to mid-chest, elbows about 45–70° from your torso.",
    "Press up and slightly back to the start position without bouncing off the chest."
  ],
  "breathing": "Breathe in and brace before lowering; breathe out as you press through the hardest part.",
  "common_mistakes": ["Flaring elbows to 90°", "Bouncing the bar off the chest", "Lifting hips off the bench", "Wrists bent back"],
  "safety_notes": ["Use a spotter or safety arms for heavy sets", "Keep collars on the bar"],
  "variations": ["incline-barbell-bench-press", "dumbbell-bench-press", "close-grip-bench-press"],
  "image_path": null, "video_url": null
}
```

## Chest
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Barbell Bench Press | Barbell, bench | I | 3 × 6–10 · 120 s |
| Incline Barbell Bench Press | Barbell, bench | I | 3 × 6–10 · 120 s |
| Dumbbell Bench Press | Dumbbell, bench | B | 3 × 8–12 · 90 s |
| Incline Dumbbell Press | Dumbbell, bench | B | 3 × 8–12 · 90 s |
| Machine Chest Press | Machine | B | 3 × 10–12 · 75 s |
| Cable Fly (mid) | Cable | B | 3 × 12–15 · 60 s |
| Pec Deck | Machine | B | 3 × 12–15 · 60 s |
| Push-up | Bodyweight | B | 3 × AMRAP (8–20) · 60 s |
| Chest Dip | Bodyweight / dip bars | I | 3 × 6–12 · 90 s |

## Back
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Deadlift (conventional) | Barbell | A | 3 × 3–6 · 180 s |
| Pull-up | Pull-up bar | I | 3 × AMRAP (4–12) · 120 s |
| Lat Pulldown | Cable/machine | B | 3 × 8–12 · 90 s |
| Barbell Bent-over Row | Barbell | I | 3 × 6–10 · 120 s |
| One-arm Dumbbell Row | Dumbbell, bench | B | 3 × 8–12 each · 75 s |
| Seated Cable Row | Cable | B | 3 × 10–12 · 75 s |
| Chest-supported T-bar Row | Machine | B | 3 × 8–12 · 90 s |
| Straight-arm Pulldown | Cable | B | 3 × 12–15 · 60 s |
| Back Extension | Hyperextension bench | B | 3 × 12–15 · 60 s |

## Shoulders
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Standing Overhead Press | Barbell | I | 3 × 5–8 · 120 s |
| Seated Dumbbell Shoulder Press | Dumbbell, bench | B | 3 × 8–12 · 90 s |
| Machine Shoulder Press | Machine | B | 3 × 10–12 · 75 s |
| Dumbbell Lateral Raise | Dumbbell | B | 3 × 12–15 · 60 s |
| Cable Lateral Raise | Cable | B | 3 × 12–15 each · 45 s |
| Rear Delt Fly (reverse pec deck) | Machine | B | 3 × 12–15 · 60 s |
| Face Pull | Cable, rope | B | 3 × 12–15 · 60 s |
| Arnold Press | Dumbbell | I | 3 × 8–12 · 90 s |

## Biceps
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Barbell Curl | Barbell / EZ bar | B | 3 × 8–12 · 75 s |
| Dumbbell Curl (alternating) | Dumbbell | B | 3 × 10–12 each · 60 s |
| Hammer Curl | Dumbbell | B | 3 × 10–12 · 60 s |
| Incline Dumbbell Curl | Dumbbell, bench | I | 3 × 10–12 · 60 s |
| Preacher Curl | EZ bar / machine | B | 3 × 10–12 · 60 s |
| Cable Curl | Cable | B | 3 × 12–15 · 45 s |

## Triceps
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Close-grip Bench Press | Barbell, bench | I | 3 × 6–10 · 120 s |
| Triceps Pushdown (rope) | Cable | B | 3 × 10–15 · 60 s |
| Overhead Cable Extension | Cable | B | 3 × 10–15 · 60 s |
| EZ-bar Skull Crusher | EZ bar, bench | I | 3 × 8–12 · 75 s |
| Bench Dip | Bench, bodyweight | B | 3 × 10–15 · 60 s |
| Dumbbell Overhead Extension | Dumbbell | B | 3 × 10–12 · 60 s |

## Legs
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Barbell Back Squat | Barbell, rack | I | 3 × 5–8 · 180 s |
| Goblet Squat | Dumbbell / kettlebell | B | 3 × 10–12 · 75 s |
| Leg Press | Machine | B | 3 × 10–12 · 120 s |
| Romanian Deadlift | Barbell / dumbbell | I | 3 × 8–10 · 120 s |
| Walking Lunge | Dumbbell / bodyweight | B | 3 × 10–12 each · 90 s |
| Bulgarian Split Squat | Dumbbell, bench | I | 3 × 8–10 each · 90 s |
| Leg Extension | Machine | B | 3 × 12–15 · 60 s |
| Lying Leg Curl | Machine | B | 3 × 10–12 · 60 s |
| Hip Thrust | Barbell, bench | I | 3 × 8–12 · 90 s |
| Standing Calf Raise | Machine / Smith | B | 4 × 10–15 · 45 s |
| Seated Calf Raise | Machine | B | 3 × 12–20 · 45 s |

## Abs & Core
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Plank | Bodyweight | B | 3 × 30–60 s · 45 s (time) |
| Side Plank | Bodyweight | B | 3 × 20–40 s each · 30 s (time) |
| Dead Bug | Bodyweight | B | 3 × 8–10 each · 45 s |
| Hanging Knee Raise | Pull-up bar | I | 3 × 10–15 · 60 s |
| Cable Crunch | Cable | B | 3 × 12–15 · 60 s |
| Pallof Press | Cable / band | B | 3 × 10 each · 45 s |
| Ab Wheel Rollout | Ab wheel | A | 3 × 6–10 · 75 s |
| Russian Twist | Bodyweight / plate | B | 3 × 12–20 · 45 s |

## Forearms
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Wrist Curl | Dumbbell / barbell | B | 3 × 15–20 · 45 s |
| Reverse Wrist Curl | Dumbbell | B | 3 × 15–20 · 45 s |
| Farmer's Carry | Dumbbell / trap bar | B | 3 × 30–40 m · 90 s (distance) |
| Reverse Curl | EZ bar | B | 3 × 10–12 · 60 s |
| Dead Hang | Pull-up bar | B | 3 × 20–45 s · 60 s (time) |

## Full Body
| Exercise | Equipment | Diff | Default |
|---|---|---|---|
| Kettlebell Swing | Kettlebell | I | 3 × 15–20 · 60 s |
| Thruster | Barbell / dumbbell | I | 3 × 8–12 · 90 s |
| Burpee | Bodyweight | B | 3 × 10–15 · 60 s |
| Dumbbell Clean and Press | Dumbbell | I | 3 × 6–10 · 90 s |
| Rowing Machine Intervals | Rower | B | 6 × 250 m · 60 s (distance/time) |
| Sled Push | Sled | I | 4 × 20 m · 90 s (distance) |
| Battle Rope Waves | Battle rope | B | 4 × 30 s · 45 s (time) |

**Total: 69 exercises.** Equipment must match the gym's actual floor; owner reviews and unpublishes anything not available.

## Starter workout templates (library)
| Template | Exercises |
|---|---|
| Full Body A (beginner) | Goblet Squat, Dumbbell Bench Press, Lat Pulldown, Romanian Deadlift (dumbbell), Plank |
| Full Body B (beginner) | Leg Press, Seated Dumbbell Shoulder Press, Seated Cable Row, Walking Lunge, Dead Bug |
| Push | Barbell Bench Press, Incline Dumbbell Press, Standing Overhead Press, Dumbbell Lateral Raise, Triceps Pushdown |
| Pull | Deadlift, Pull-up, One-arm Dumbbell Row, Face Pull, Barbell Curl |
| Legs | Barbell Back Squat, Romanian Deadlift, Leg Press, Lying Leg Curl, Standing Calf Raise |
