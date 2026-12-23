# Screen → Figma Map (2026-12-16)

Every screen of the Member App, Trainer Portal and Admin Dashboard with its Figma frames. Frame IDs open as `https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o/?node-id=<id, ":" → "-">`. Build order and milestones still follow [DEVELOPMENT-PHASES](DEVELOPMENT-PHASES.md); priorities here only rank screens **inside** an experience by dependency. Nothing is implemented by this document.

Legend: **Ph** phone · **Tb** tablet · **Dt** desktop · **Dk** dark-mode frame (admin). ✓ designed · — not designed. Priority **P0** foundation/shell (everything depends on it) · **P1** daily core flow · **P2** secondary flow · **P3** settings, edge states, later phases. Component names: [COMPONENT-LIBRARY](../03-design-system/COMPONENT-LIBRARY.md). Token groups: [DESIGN-TOKENS](../03-design-system/DESIGN-TOKENS.md).

## 1. Member App (section 16:54) · phone only (393 × 852); tokens `member/*`, `core/*`, Member text and effect styles

See the [Member implementation inventory](MEMBER-IMPLEMENTATION-INVENTORY.md#member-frontend-delivery-21-december-2026) for routes, demo coverage, checks and remaining design differences.

| Screen (route) | Figma frames | Ph | Tb/Dt | Components | Priority | Depends on |
|---|---|---|---|---|---|---|
| Foundations, icons, base components | 16:64, 77:4880, 17:2, 19:2, 93:4917…96:4935 (approved overview), 68:4642 (motion), 68:4691 (visual direction) | — | — | all | P0 | Font + member tokens |
| Shell: dock + App Drawer (all routes) **built (C-85)** | 20:1161 (12 variants), 20:597 open, 23:789 Home · Drawer open | ✓ | adapted (D-F5-4) | Bottom bar, App Drawer, Icon button | P0 | — |
| Sign in (`/login`, member entry) **built (C-84)** | 22:408, 22:444 error | ✓ | — | Text field, Button | P1 | Shared auth flow |
| Set new password (first login, C-86; was accept invite), forgot, reset. Email-change verification excluded under C-88 | 22:485, 22:536, 22:568, 197:7537, 197:7568, 197:7588, 197:7606, 22:596 inactive | ✓ | — | Text field, Button, Toast | P2 | Sign in |
| Home (`/app`) **built (C-85)** including chooser and expanded streak | 23:519, 142:5641 full scroll, 23:1109 no plan, 128:4476 start a workout (choose), 66:4298 streak expanded | ✓ | adapted (D-F5-4) | Streak capsule, List row, Chip, Status pill, Button | P1 | Shell |
| First login (C-86, Member · 14) | 431:51462 sign in with temporary password, 431:51595 welcome, 22:485 set new password, 431:51518 password errors, 431:51686 complete profile (skippable), 431:51803 profile errors, 431:51904 profile saved, 431:51928 Home first visit (new-member empty states, Getting started), 431:52202 Home profile incomplete; sheets 436:52528 gender, 436:52570 relationship, 442:52987 date of birth | ✓ | — | Text field, Member/Field · Locked 430:51323, Member/Field · Password 430:51371, Member/Field · Select 436:52497, Member/Calendar 442:52975, Button | P1 | Sign in |
| Membership states (C-89, Member · 14) | 61:3487 active (Upgrade removed), 432:51826 expiring soon, 432:51921 expired, 432:52018 upcoming, 432:52115 no membership, 62:3848 paused, 22:596 inactive; 433:52413 prototype control, 7 states (not built); example timeline today = Tue 8 Dec 2026 | ✓ | — | Membership card, Status banner | P1 | Membership |
| Home states | 28:2233 loading, 28:2509 error & offline, 28:2664 membership expired, 28:2932 resume in progress | ✓ | — | Toast, Button | P1 | Home |
| Workouts overview / My training plan (`/app/workout`) | 24:903, 137:4613 choose a plan, 171:7158 edit schedule, 171:6993 choose a workout for a day, 28:2364 no plan | ✓ | — | Segmented control, Chip, List row | P1 | Home |
| Workout details (`/app/workout/[day]`) | 24:1099 Push, 140:5056 Pull, 140:5135 Legs, 140:5214 Legs & core, 162:6811…162:7611 Full body A–C and Home dumbbells, 175:7126, 175:7304 Upper/Lower | ✓ | — | Button, List row | P1 | Workouts overview |
| Exercise details | 24:1283 bench press, 164:6466…164:7098 (lat pulldown, OHP, squat, curl, plank) | ✓ | — | Chip, Button | P2 | Exercise library data |
| Active workout / logger | 24:1463 Push, 139:4951 blank, 159:5918 custom, 162:5418…162:6669 (each plan day + free) | ✓ | — | Button, sheets | P1 | Workout details |
| Workout overlays | 157:5326 configure, 157:5389 log set, 157:5447 rest timer, 157:5468 options, 157:5504 finish?, 157:5522 paused (static references 25:1297, 25:1470, 138:5112, 139:5086, 139:5240, 28:3067) | ✓ | — | Bottom sheet, Segmented control, Toggle | P1 | Active workout |
| Workout complete, history | 25:1612, 25:1680 | ✓ | — | List row, stats | P1 | Active workout |
| Exercise library + custom workout | 137:4831 browse, 137:5131 select, 137:5403 no results, 139:5367 adding during workout, 138:4897 review, 138:5043 reordering, 159:6399 reordered | ✓ | — | Chip, List row, Button | P2 | Workouts |
| Progress · Body, Insights, Strength trends (`/app/progress`) | 26:1505, 67:4425, 67:4649 | ✓ | — | charts, Segmented control | P2 | Workout history data |
| Attendance (`/app/attendance`) | 26:1702 | ✓ | — | calendar, List row | P2 | QR flow |
| Secure QR & check-in/out (`/app/card`, QR) | 51:2955 live, 51:3016 refreshing, 51:3070 expired, 51:3121 refresh failed, 52:3033 verification required, 52:3082 not active, 52:3124 denied, 52:3166 check-in confirmed, 53:3107 active session, 53:3248 check-out confirm, 53:3297 check-out pass, 53:3338 done, 53:3375 same-day re-entry | ✓ | — | QR plate, Status pill, Button | P1 | Shell (dock QR button) |
| Membership (`/app/membership`) | 61:3487 Pro card, 61:3692 flipped, 60:3602 card component, 63:4088 benefits usage, 63:4148 no benefits | ✓ | — | Membership card, List row | P2 | — |
| Membership actions | 61:3891, 61:3949 pause request/requested, 62:3801 not available, 62:3848 paused, 62:4010, 62:4054 transfer, 63:3985, 63:4055 upgrade (superseded C-89, do not build) | ✓ | — | Bottom sheet, Button | P3 | Membership |
| Streak & milestones, achievements, share | 65:4193, 65:4333 unlocked, 144:5792 empty, 143:5651 achievement, 143:5766, 165:7064, 165:7102 share previews, 144:5585 share sheet, 144:5676 shared, 144:5728 unavailable, 143:5562 share cards | ✓ | — | Streak capsule, Milestone badge | P2 | Attendance data |
| Profile (name and email locked, C-88), edit profile | 27:1865, 197:7626, 432:52218 updated toast; sheets 436:52627 gender, 436:52669 relationship, 442:53143 date of birth | ✓ | — | List row, Text field | P2 | — |
| Settings, change password, deletion, legal | 27:2062, 197:7657, 197:7694, 197:7714, 211:10057 | ✓ | — | Toggle, List row | P3 | Profile |
| Notifications | 27:2240, 28:2803 empty | ✓ | — | List row | P3 | — |
| Help & support, report a problem, feedback, sign out | 197:7734, 197:7803, 197:7842, 197:7862, 197:7929, 197:7949 | ✓ | — | Text field, Bottom sheet | P3 | — |
| System states | 197:7967 401, 197:7987 403, 197:8014 404, 197:8041 500, 197:8075 503, 197:8095 session expired, 211:10203 prototype setup | ✓ | — | Button | P1 (with shell) | Shell |
| Personal training (member side) | 359:49655 overview, 361:50129 my trainer, 361:51928 no trainer, 359:49931 directory, 359:50159 trainer profile, 360:49693, 360:50022 packages, 360:50275 package details, 360:50504 request sheet, 360:50531 waiting for payment, 361:50447 my package, 361:52128 no package, 360:50768 choose slot, 360:51028 review booking, 360:51254 request sent, 361:51229, 367:2 pending, 361:51446 confirmed, 361:51662, 367:164 cancelled late, 361:51877 cancel sheet, 361:51897 what trainer can see, 361:50720 session history, 361:51020 recommendation, 367:292 accepted, 358:49447 package summary | ✓ | — | PT package summary, Slot, Bottom sheet | P2 (Phase per FEATURE-ROADMAP) | Trainer + booking services |
| Superseded (do not build) | 23:1056 Membership QR card → use 08 Secure QR; 26:1958 Membership → use 09 | | | | — | — |

## 2. Trainer Portal (section 308:38173) · tokens `member/*`, `core/*`, `trainer/*`

| Screen (route, proposed `/trainer/*`) | Figma frames | Ph | Tb | Dt | Components | Priority | Depends on |
|---|---|---|---|---|---|---|---|
| Foundations and components | 308:38186 photos, 309:38300, 309:38331, 318:39346, 318:39457, 318:39458, 315:39316 decisions, 368:51313 cross-role check | — | — | — | all | P0 | Member components, trainer scope |
| Shell: tab bar / rail | 309:38300; rail in 365:139, 365:540 | ✓ | ✓ | ✓ | Tab bar | P0 | Foundations |
| Sign in and account states (`/trainer/login`; **all built**; the username step and the account states show in the shell; `/trainer/invite` sets the password and has no frame of its own, so it reuses the set-up and state-card patterns) | 311:38226, 311:38270, 311:38321 not a trainer, 311:38370, 311:38415, 311:38448, 311:38508/38575/38634 username, 311:38696 pending, 311:38748 suspended, 311:38800 inactive, 311:38846 session expired | ✓ | — | — | Text field, Button | P1 | Auth service roles |
| Home | 313:38527, 313:38886 checked in, 313:39247 no clients, 313:39357 no sessions, 313:39515 loading, 313:39598 error, 313:39686 full scroll; tablet 365:139 | ✓ | ✓ | — | Client card, Slot, Button | P1 | Shell |
| QR attendance (staff shift pass) | 314:38984, 314:39056 check-out pass, 314:39120 expired, 314:39182, 314:39230, 314:39278 invalid, 314:39327, 314:39370, 314:39411 scanner unavailable, 314:39454 network, 314:39491 history, 314:39621 correction sheet; tablet 539:63970 shift pass + today, 539:64319 history + correction panel | ✓ | ✓ | — | QR plate, Button | P1 | QR service (shared with member) |
| Clients and client profile | 320:39296, 320:39733 search, 320:39931 no results, 320:40011 filter, 320:40140 empty, 320:40208 loading, 320:40267 error, 320:40330 sort; 321:40109…321:41010 six client states; 322:40357 history; sheets 322:40510, 322:40551, 322:40595; tablet 325:41239 | ✓ | ✓ | — | Client card, Duration selector, Bottom sheet | P1 | Home |
| Schedule and availability | 328:41592 day, 328:41812 week, 328:42014 day off, 328:42139 loading, 328:42203 error, 329:41829 weekly hours, 329:41991, 329:42041 edit hours, 329:42100 open slots, 329:42257 time off, 329:42355 request time off; tablet 332:42878 day, 539:65136 week, 539:65698 availability + member preview; desktop 365:540 | ✓ | ✓ | ✓ | Slot, Bottom sheet | P1 | Booking service |
| Bookings | 330:42070 requests, 330:42251, 330:42377, 330:42505, 330:42614 request states, 330:42724 confirmed, 330:42772, 330:42801 sheets, 330:42849 none, 331:42465 upcoming, 331:42682, 331:42785, 331:42891, 331:42995, 331:43025, 331:43051 sheets, 331:43077, 331:43122 past, 331:43279, 331:43382; tablet 539:64704 list + booking detail | ✓ | ✓ (332:42878, 539:64704) | ✓ (365:540) | Slot, Button, Bottom sheet | P1 | Schedule |
| Packages (read-only) | 323:40420, 323:40543, 323:40815, 323:41023, 323:41188, 323:41316, 323:41827 empty, 324:41254, 324:41445, 324:41537, 364:51133 filter; tablet 325:41562 | ✓ | ✓ | — | Package card, Duration selector | P2 | Package catalogue (admin) |
| Workouts, templates, recommendations, live session | 334:42924, 334:43156, 334:43302, 334:43424, 334:43581, 334:43620, 336:43220, 336:43269, 336:43368, 336:43502, 336:43592, 336:43704, 336:43766; tablet 340:44263, 539:66082 live session | ✓ | ✓ | — | List row, Bottom sheet | P2 | Member workout data |
| Profile | 339:43493, 339:43661 edit, 339:43793 certification sheet, 339:43826 member preview, 339:43902 my activity | ✓ | — | — | Text field, List row | P2 | — |
| Notifications, messages (future), settings, sign out, help | 340:43721, 340:43861 empty, 340:43922 (future, do not build), 340:43989, 340:44129, 340:44142 | ✓ | — | — | List row, Toggle | P3 | — |

### 2.1 Trainer tablet layouts (1194 × 834), finalised by owner 2026-12-18

Figma version `2434216803932546815`, section Trainer · 11 Tablet & desktop (308:38185). Built from the approved tablet shell (82 px rail, two columns) and copies of the approved phone panels; no new components, tokens or rules. Phone frames and the existing tablet frames are unchanged, except that tablet Home 365:139 now links "Show my QR" → 539:63970 and "Open session" → 539:66082.

| Frame | ID | Left column | Right column | Rail tab |
|---|---|---|---|---|
| QR attendance + today | 539:63970 | Shift pass, info rows | Summary, shift history, Request a correction → 539:64319 | Home |
| Attendance history + correction | 539:64319 | Summary, history | Correction form as a side panel (Cancel = back) | Home |
| Bookings + booking detail | 539:64704 | Calendar/Bookings switch, filters, upcoming list (Kabir selected) | Booking detail with actions | Schedule |
| Schedule week + requests | 539:65136 | Date strip, Day/Week switch, week list, totals | Requests (same as day view 332:42878) | Schedule |
| Availability + member preview | 539:65698 | Weekly hours, booking rules, Time off link | Open slots as members see them, legend | Schedule |
| Live session (Sara) | 539:66082 | Timer, exercise list | Current set, log note, Finish session | none (focus mode, as on phone) |

Prototype entry points: flow "Trainer · Tablet" (365:139) reaches QR attendance, Attendance history and Live session; flows "Trainer · Tablet · Bookings & availability" (539:64704) and "Trainer · Tablet · Week schedule" (539:65136). On every new frame the Home and Schedule rail tabs return to 365:139 and 332:42878.

Known limits:
- 14 links on these frames still open 13 phone-sized frames, because no tablet version exists: check-in result/expired states (314:39182, 314:39120), past bookings (331:43122, 331:42785, 331:42891), booking sheets (331:42995 mark complete, 331:43051 cancel), request states (330:42251, 330:42614), day off (328:42014), edit hours (329:41991), time off (329:42257), logs not shared (336:43704). On tablet, build these as side panels or dialogs in the same pattern.
- Present mode was not tested: the prototype needed a Figma sign-in. Links were checked in the file instead.
- Bookings, Week and Availability left columns scroll vertically, like the existing tablet frames.

## 3. Admin Dashboard (section 16:63) · tokens `admin/*` (Light/Dark), Admin text and effect styles

See the [Owner/Admin implementation inventory](ADMIN-IMPLEMENTATION-INVENTORY.md) for individual variants, status, QA and remaining gaps.

| Screen (route) | Figma frames | Dt | Tb | Ph | Dk | Components | Priority | Depends on |
|---|---|---|---|---|---|---|---|---|
| Foundations and components | 73:5070, 73:5169 tokens, 73:5268 type, 237:10264 icons, 239:10258 components light, 271:33277 dark, 288:38141 design-system board | — | — | — | ✓ | all | P0 | Admin tokens |
| Shell: sidebar, top bar, menus | 241:10955, 241:11005, 230:11750 phone menu, 269:25684 notifications overlay, 269:25740 account menu | ✓ | ✓ | ✓ | ✓ | Sidebar, Nav item, Top bar, Dropdown | P0 | Foundations |
| Sign in, errors, prototype notes (`/admin/login` **built (C-84)**) | 200:7724 sign in, 200:7754 403, 200:7777 404, 200:7800 500, 200:7826 503, 200:7850 offline, 200:7876 session expired, 212:10072 | ✓ | — | — | — | Form field, Button, Error state | P1 | Shell |
| Overview (`/admin`) | 224:10056 owner, 226:10855 receptionist, 228:10123 loading, 228:10987 new gym, 228:11811 widget failed | ✓ | 230:10204 | 230:10976 | 226:11639 | KPI card, Card header, charts, Badge, Person cell | P1 | Shell, demo data |
| QR scanner (`/admin/scanner`, 1194 × 834) | 55:3287 ready, 55:3379 confirm identity, 55:3485 checked in, 55:3586 not confirmed, 57:3353 expired/replayed, 57:3480 duplicate, 57:3609 already inside, 57:3743 check-out confirm, 58:3422 checked out, 58:3551 suspicious, 58:3679 concurrent, 58:3815 membership expired, 200:7900 camera denied, 200:7984 unavailable | — | ✓ (1194) | — | — | Button, Badge, `admin/camera` | P1 | Member secure QR |
| Attendance | 257:18050 inside now, 257:18562 today (receptionist), 257:19040 history, 257:19526 session drawer, 257:19593 manual check-in, 257:19641 correct session, 72:4780 session history, 72:5009 suspicious activity | ✓ | 270:27197 | 270:27562 | 271:30874 | Table, Drawer, Confirmation dialog | P1 | Scanner |
| Members directory and profile | 245:11990, 267:25764 receptionist, 245:12635 expiring, 245:13152 no results, 245:13480 quick view, 246:13053 overview, 246:13467 membership, 246:13848 payments, 247:13827 attendance, 247:14388 notes, 247:14717 deactivated, 71:4710 entitlements, 71:4954 record usage | ✓ | 270:25677, 287:39372 | 270:26029, 287:39427 | 271:28987, 271:29571 | Table, Person cell, Filter chip, Tab, Drawer | P1 | Shell |
| Add / edit member, account (Milestone 2) | 247:14980 add, 247:15319 errors, 247:15729 credentials (one-time), 473:53008 confirmed, 247:15651 edit drawer, 475:53995 email taken, 247:15699 deactivate, 475:53764 reactivate; Security tab 474:52781 owner, 474:53295 awaiting, 474:53811 expired, 474:54331 receptionist; 475:53809 reset, 493:59256 reset (Aarav), 475:53869 issue new, 475:53929 reset failed, 493:58963 / 493:59060 / 493:59158 reset credentials | ✓ | 481:56024, 482:55440, 482:56046, 482:56141, 482:56713, 482:56804 | 481:56390, 482:55817, 482:56093, 482:56501, 482:56758, 482:56848, 482:57603, 482:57637 | deferred (C-91) | Form field, Modal, Credentials card, Badge | P1 | Members |
| Membership operations (Milestone 2) | 246:13467 tab, 475:54127 receptionist, 479:55121 after plan change, 477:54116 resume, 477:54183 extend, 477:54253 change plan (+ 478:54234…478:54739 errors and blocked), 478:54806 cancel, 479:54464 requests, 483:58608 requests (receptionist), 479:54957 pause request, 493:59306 pause pre-filled from request, 479:55039 transfer request; QA states: extend 498:58695/58740/58816/58876 → results 498:58084, 498:58285; cancel 498:58975/59017/59082/59133 → result 498:58486; transfer decline 498:59520/59568 → 498:59360, approved 498:59207; role toggle (T) via "Admin · Prototype role" variables; owner paths: backdate 513:59889 (receptionist blocked 513:60038), custom discount 513:60199, freeze over limit 513:60352 (receptionist blocked 513:60418); after cancel: Overview 513:62054, Security 513:62253 | ✓ | 482:56893, 483:56709, 483:57307, 483:57939, 483:58032, 483:58145, transfer 513:61134 | 482:57322, 483:57082, 483:57697, 483:57985, 483:58088, 483:58210, 483:58276, 483:58337, 483:58425, transfer 513:61211 | deferred (C-91) | Modal, Change summary row, Table, Drawer | P1 | Members |
| Memberships and plans | 253:15167 all, 253:15726 expiring, 287:38624 lookup (receptionist), 253:17261 assign (was sell), 255:16840 renew, 255:16913 freeze, 255:17015 sold, 253:16206 plans catalogue, 253:16547 create, 253:16900 details, 255:16977 deactivate plan, 70:4642 benefits, 70:4854 edit allowance | ✓ | 270:26209 | 270:26544 | 271:29954 | Table, Modal, Form field, Badge | P1 | Members |
| Payments (offline only) | 256:16930 overview, 256:17395 history, 256:17873 to reconcile, 256:18178 desk (receptionist), 256:18399 record, 256:18461 validation, 256:18523 receipt, 256:18588 reverse | ✓ | 270:26711, 287:39255 | 270:27037, 287:39313 | 271:30459, 271:33145 | KPI card, Table, Drawer, Confirmation dialog | P1 | Memberships |
| Leads | 258:19136, 287:38036 receptionist, 258:19679 follow-ups, 258:19946 detail, 258:20243 add, 258:20311 log follow-up, 258:20369 mark lost | ✓ | 270:27751 | 270:28075 | 271:31330 | Table, Drawer, Modal | P2 | Members |
| Workout management (exercises, plans) | 259:19992 library, 259:20384 detail, 259:20450 add, 259:20516 plans, 259:20795 plan details, 259:21079 plan builder | ✓ | 271:27406 | 271:27664 | — | Table, Drawer | P2 | Exercise data |
| Reports & analytics | 261:20962 business overview, 261:21462 yearly, 261:21967 memberships & retention, 261:22435 attendance, 261:22940 export | ✓ | 271:27789 | 271:28108 | 271:31812 | KPI card, charts, Segment item, Date range | P2 | Payments, attendance data |
| Expenses | 284:33494 overview, 284:33998 history, 284:34399 add, 284:34470 details, 284:34534 categories | ✓ | 284:34617, 287:39483 | 284:34999, 287:39547 | 284:35210 | KPI card, Table, Drawer | P2 | Payments |
| Staff and roles | 263:22142 directory, 263:22602 profile, 263:22924 roles & permissions, 263:23400 add, 263:23456 deactivate | ✓ | 271:28277 | 271:28545 | 271:32283 | Table, Checkbox, Drawer | P2 | Auth roles |
| Trainers and PT (owner) | 346:845 directory, 346:1452 overview, 346:2018 clients, 348:941 schedule, 348:1447 bookings, 348:1970 packages, 348:2508 attendance, 348:3037 performance, 349:843, 349:960, 349:1073 add/edit, 349:1197 approve, 349:1278 suspend, 349:1345 deactivate, 349:1404 assign, 349:1526 reassign, 349:1636 reassign clients, 351:843 PT catalogue, 351:1525, 351:1683, 351:1795 package drawers, 351:1941 rules, 366:82 package details, 366:218 deactivate package, 353:1161, 353:1641 desk PT payments, 353:2109 record PT payment | ✓ | — | — | — | Table, Tab, Drawer, Modal | P2 | Trainer + package services |
| Notifications | 285:34902 centre, 285:35278 unread, 285:35580 all read, 285:36388 detail (phone) | ✓ | 285:35919 | 285:36238 | 285:36441 | List, Badge | P3 | — |
| Gym settings | 264:23007 profile, 264:23372 opening hours, 274:31826 special date, 264:23825 rules, 264:24160 notifications & receipts, 73:4846 streaks & milestones, 264:24492 my account, 264:24837 unsaved changes | ✓ | 271:28649 | 271:28897 | 271:32748 | Form field, Toggle, Modal | P3 | — |
| Audit history | 287:36176 log, 287:36654 payments, 287:36958 entry | ✓ | 287:37027, 287:39612 | 287:37362, 287:39675 | 287:37508 | Table, Drawer | P3 | Audit data |

## 4. Shared states (section 190:7169) · website + admin light

| Screen | Frames | Dt | Ph | Priority |
|---|---|---|---|---|
| Error pages 401, 403, 404, 500, 503, offline, session expired **built (C-108)** | 192:7147…192:7612 (desktop + mobile pairs), notes 212:10078 | ✓ | ✓ | P1 (website: 404, 500, offline and `/errors/*`; the apps keep their own states) |
| Website: About, Contact, Safety, Help, FAQs, Report, Feedback, six legal pages **built (C-108)** | Sections 190:7171, 190:7172, 190:7173; every frame and its status in `docs/qa/PUBLIC-WEBSITE-AND-SHARED-STATES-IMPLEMENTATION.md` | ✓ | ✓ | P1 |
| State/Message, State/Skeleton card, gallery | 193:7479, 193:7480, 193:7490 | — | — | P1 |

## 5. Gaps (no Figma design)

Member desktop/tablet layout (FQ-03; owner 2026-12-18: mobile only for now; exploratory frames in Member · 15 535:61354 are not approved); Trainer tablet sign-in, Profile/My Activity, Notifications and Settings (deferred by owner 2026-12-18); Admin dark for Leads detail, Trainers, Settings sub-pages; admin command palette, keyboard-shortcut help, Announcements (FQ-13); member Goals, Personal records and Body metrics as separate screens; tooltips anywhere.

## 6. Recommended implementation order

Derived from screen dependencies; each step is a milestone slice that must be approved before the next (AGENTS.md).

1. **Member foundations** — Plus Jakarta Sans (scoped), member tokens and effects, base components restyled. Blocked by FQ-02 (photography) and FQ-04 (navigation) answers.
2. **Member shell + Home + system states** — dock, App Drawer, Home with its states. Restyles already-built F4 screens.
3. **Member workout flow** — overview, details, active workout, overlays, complete, history (restyle of F4.2.2 plus the remaining frames).
4. **Member secure QR + attendance** — must precede the admin scanner (the scanner reads the member pass).
5. **Admin foundations + shell** — admin tokens (light + dark), effects, sidebar, top bar, menus, sign-in/errors.
6. **Admin Overview → Scanner → Attendance → Members → Memberships → Payments** (daily front-desk loop, in dependency order).
7. **Member membership, progress, streaks, profile/settings/help.**
8. **Admin Leads, Workout management, Reports, Expenses, Staff, Notifications, Settings, Audit.**
9. **Trainer foundations + shell**, then Home → QR → Clients → Schedule → Bookings → Packages → Workouts → Profile → Notifications/settings; tablet and desktop layouts last.
10. **Personal training across roles** — member PT screens, admin Trainers & PT, desk PT payments (needs trainer, package and booking services from step 9).

This order respects [DEVELOPMENT-PHASES](DEVELOPMENT-PHASES.md) as far as it goes (member and admin before trainer); where it differs from the F-milestone sequence, the milestone plan wins until the owner re-plans.
