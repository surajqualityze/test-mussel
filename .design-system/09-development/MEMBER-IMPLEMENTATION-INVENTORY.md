# Member App implementation inventory

Baseline on 18 December 2026 against the [screen map](SCREEN-FIGMA-MAP.md#1-member-app-section-1654--phone-only-393--852-tokens-member-core-member-text-and-effect-styles). Each status covers all variants in the indicated group unless split out below. A placeholder route counts as missing. No screen is certified complete at baseline.

| Screen group | Status | Evidence |
| --- | --- | --- |
| Foundations, dock and drawer | Needs refinement | Plus Jakarta Sans and the glass theme exist. The dock and drawer use Lucide substitutions. Retain the C-85 sign-out and contrast exceptions. |
| Sign-in | Needs refinement | Browser comparison with 22:408 shows obsolete invitation instructions. |
| Invalid credentials, inactive, recovery and reset | Incomplete | Error handling and shared forms exist. The member states need their own layouts. |
| Email verification | Missing | No member verification route. |
| First login, password replacement, consent, profile completion, sheets and first visit | Missing | The existing invite flow predates C-86. |
| Home and scroll content | Needs refinement | Live mock data and glass cards exist. Header and dock positions differ from 23:519. |
| Home loading, failure, offline, expired and resume | Incomplete | Per-block states exist. Resume lacks a working logger. |
| Choose another workout and expanded streak | Missing | No matching sheet or expanded view. |
| Workout overview, plan day and exercise detail | Incomplete | Existing read-only routes use the older theme and disable workout start. |
| Plan selection, schedule and day picker | Missing | Schedule opens the generic placeholder. |
| Active workout, logger, all overlays, completion and history | Missing | No active session UI. History is a placeholder. |
| Exercise library, selection and custom workouts | Missing | Library is a placeholder. |
| Progress, body overview, insights and strength trends | Missing | Progress and insights are placeholders. |
| Attendance, secure QR, check-in, checkout and re-entry | Missing | Attendance and QR are placeholders. Resolve /app/qr versus mapped /app/card. |
| Membership, card, states, benefits and requests | Missing | Only Home summaries exist. Exclude upgrades under C-89. |
| Streaks, achievements, milestones and sharing | Missing | Only a Home summary exists. |
| Profile, edit, pickers and saved state | Missing | Profile is a placeholder. Preserve C-88 identity locks. |
| Settings, password change, deletion and legal | Missing | Settings is a placeholder. |
| Notifications and empty state | Missing | Notifications is a placeholder. |
| Help, reports, feedback and sign-out | Incomplete | Drawer sign-out works independently of the missing support and confirmation screens. |
| System states | Incomplete | Session gate and framework errors exist without the mapped member views. |
| Personal training, trainer directory, packages, requests, booking states, cancellation, history and recommendations | Missing | Training is a placeholder. |

## Delivery order

1. Verify the shared navigation and sign-in against Product Screens 16:54.
2. Implement the first-login gate, profile, Home and workouts through feature data modules and mock contracts.
3. Connect attendance, membership, progress, achievements, settings and support, then member PT.
4. Test persisted journeys and compare mobile screenshots with each approved frame.

Baseline browser sample used Edge at 393 × 852 for sign-in, Home, drawer and workout overview. Other rows reflect code inspection. Demo sign-in uses sara@musclehub.com with sara@123 or member.b@example.com with demo-password. Use only dummy information in this localStorage demo.

FQ-02 remains open for licensed production photos. Separate Goals, Personal Records and Body Metrics designs are pending. Exclude superseded QR, membership and upgrade frames.
