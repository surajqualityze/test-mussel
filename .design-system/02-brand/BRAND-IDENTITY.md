# Brand Identity

> **Figma sync (2026-12-16):** in Figma the Member and Trainer sign-in screens use an "MH" brand mark and the Admin uses a navy "M" tile; no lime logo dot appears outside the website. Whether the lime dot (C-20) stays on the apps is open (FQ-01 in [FIGMA-DESIGN-INVENTORY](../03-design-system/FIGMA-DESIGN-INVENTORY.md)).

> No final logo exists [C-03]. This document defines the brand's character and an interim wordmark so the product can ship. Replace the wordmark when the real logo arrives, and keep the rules.

## Name

- **MuscleHub.** One word, capital M and H [C-79]. It replaces the earlier name "Mussel Hub" (C-01, superseded).
- Short form in tight UI: **MH** (monogram, favicon, app icon). The member code prefix `MH-` shares it.
- Code identifiers: `musclehub` (package name, slugs, storage keys, file names), `MuscleHub` where PascalCase is needed. The GitHub repository (`test-mussel`) and the local folder (`mussel-hub`) keep their old names until the owner renames them.

## Positioning

> A serious gym for people who show up. Premium space, honest numbers, no gimmicks.

| We are | We are not |
|---|---|
| Confident, direct, warm | Shouty, "beast mode", aggressive |
| Precise (times, numbers, dates) | Vague ("lots of equipment") |
| Encouraging for beginners | Elitist |
| Premium through restraint | Premium through gold and gradients |

## Voice

- **Short declaratives.** "Be stronger. Be consistent." Not "Unlock your ultimate potential with our state-of-the-art…"
- **Numbers over adjectives.** "Open 5:30 am–10 pm" beats "convenient timings". Real numbers only, from settings or data. Never invent counts like "10,000+ clients" [C-03].
- **UI microcopy:** sentence case, verbs on buttons ("Check out", "Record payment"), no exclamation marks except PR celebrations.
- **Errors:** what happened + what to do. "Membership expired on 12 Nov. Renew to check in."
- **Indian English** spelling (colour, centre, organise), with one exception: **"program"** (not "programme") everywhere, matching the `/programs` URL and common Indian search usage [Proposed]. Currency is always `₹1,500` with Indian digit grouping (`₹1,25,000`) via `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.
- Dates: `3 Dec 2026` in UI; `03/12/2026` never (ambiguous). Times: `7:42 am`, 12-hour, lower-case am/pm.

## Interim wordmark [Proposed]

- Geist Sans, weight 700, tracking `-0.04em`, set as `MUSCLEHUB` uppercase **or** `.musclehub` lowercase with a lime dot. The lime-dot device echoes reference 1's `.T` motif without copying it.
- Monogram: `MH` in Geist 700, tracking `-0.06em`, on a lime square with radius 22% (app icon) or a near-black circle (favicon).
- Clear space: the cap height on all sides. Minimum width 88 px (wordmark) and 16 px (monogram).
- **Never:** outline it, add gradients, stretch it, or put lime text on white (contrast fails; see [COLOR-TOKENS](../03-design-system/COLOR-TOKENS.md)).

## Brand colours (summary)

| Role | Colour | Notes |
|---|---|---|
| Ink | `#0B0B0C` near-black | Text, black sections |
| Paper | `#FFFFFF` / `#F4F4F1` | Website surfaces |
| Signal lime | `#C8F230` | Fills only: CTAs, highlight cards, the dot. Text on lime is always ink. |
| Lime ink | `#4A6600` | When a lime-family colour must be text on white (6.6:1) |
| Member teal | `#0D2A2C` → `#4FD8D0` | Member app only [C-20] |

The full token system is in [COLOR-TOKENS](../03-design-system/COLOR-TOKENS.md).

## Photography direction

- Real gym, real members (with consent), natural or dramatic directional light. Dark, contrasty interiors (references 1, 4); concrete, steel and rubber textures.
- People mid-effort, focused, never posing at the camera. Diverse in age, gender and body type.
- **For men and women equally** (owner decision 2026-12-03). Show both genders training throughout the site (hero, facilities, programs, trainers, transformations), including women in strength training, weightlifting and equipment work, not only yoga or cardio. Copy and imagery never target one gender.
- No stock clichés: no flexing at mirrors, no laughing-with-salad, no glowing sparkles.
- Colour-grade toward neutral or cool shadows so lime accents pop. Never tint photos lime.
- Until real shoots exist, use placeholders per [CONTENT-PLACEHOLDERS](CONTENT-PLACEHOLDERS.md).
