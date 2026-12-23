// Demo data for the Trainer Portal: the cast in the Figma "TRAINER PORTAL" sections (05 Clients,
// 06 Packages, 08 Bookings, 09 Workouts). Invented people. Everything is dated from the day the
// trainer first opens the portal, and every total a screen shows is counted from these records.
// shortcut: the dates don't move on afterwards; "Reset demo data" starts again from today.

import { addDays, isoWeekday } from "@/lib/iso-date";
import { at, dayOf, HOUR, insideHours, minutes, overlaps, rangesFor } from "@/lib/trainer/rules";
import type { ClientPack, PackCategory, PackOffer, Recommendation, TemplateExercise, TimeRange, TrainerBooking, TrainerClient, TrainerNotification, TrainerRecord, TrainerTemplate } from "@/services/contracts/trainer";
import type { IsoDate, IsoInstant } from "@/types/primitives";

const offer = (id: string, sessions: number, months: number, category: PackCategory, price: number | null, buddy = false): PackOffer => ({ id, sessions, months, category, price, buddy });
/** The gym's training packages (rupees). The owner sets every price; null is "not configured". */
export const packOffers: readonly PackOffer[] = [
  offer("s8", 8, 1, "personal", 10400), offer("s12", 12, 2, "strength", 14400), offer("s24", 24, 3, "strength", 26400), offer("s36", 36, 4, "strength", 36000),
  offer("w24", 24, 3, "weight", 25200), offer("m48", 48, 6, "muscle", 45600), offer("r12", 12, 2, "mobility", null),
  offer("b12", 12, 2, "functional", 21600, true), offer("b24", 24, 3, "functional", 40800, true), offer("b36", 36, 4, "strength", null, true),
];

const ex = (name: string, sets: number, reps: number, rest: number, note = "", unit: "reps" | "s" = "reps"): TemplateExercise => ({ name, sets, reps, rest, note, unit });
/** What "Add exercise" can search. */
export const exerciseCatalogue: readonly TemplateExercise[] = [
  ex("Back squat", 4, 8, 120), ex("Box squat", 3, 8, 90), ex("Goblet squat", 3, 12, 75), ex("Romanian deadlift", 3, 10, 90), ex("Trap bar deadlift", 4, 6, 120),
  ex("Bench press", 4, 8, 120), ex("Incline dumbbell press", 3, 10, 90), ex("Dumbbell shoulder press", 3, 10, 75), ex("Seated cable row", 3, 12, 75), ex("Lat pulldown", 3, 10, 75),
  ex("Band pull-up", 3, 8, 75), ex("Face pull", 3, 15, 60), ex("Walking lunge", 3, 12, 60), ex("Leg press", 3, 12, 90), ex("Calf raise", 3, 15, 45), ex("Dead bug", 3, 10, 45),
  ex("Plank", 3, 40, 45, "", "s"), ex("Side plank", 3, 30, 45, "", "s"), ex("Kettlebell swing", 4, 15, 60), ex("Farmer carry", 4, 40, 60, "", "s"), ex("Battle rope", 6, 30, 30, "", "s"),
  ex("Bike sprint", 8, 20, 60, "", "s"), ex("90/90 hip switch", 2, 10, 20), ex("World’s greatest stretch", 2, 8, 20), ex("Thoracic rotation", 2, 10, 20), ex("Couch stretch", 2, 45, 15, "", "s"),
];
const pick = (...names: string[]) => names.map((n) => ({ ...exerciseCatalogue.find((e) => e.name === n)! }));

const templates = (now: IsoInstant): TrainerTemplate[] => {
  const t = (id: string, name: string, focus: TrainerTemplate["focus"], minutes: number, mine: boolean, exercises: TemplateExercise[]): TrainerTemplate => ({ id, name, focus, minutes, mine, exercises, edited: new Date(Date.parse(now) - 96 * HOUR).toISOString() as IsoInstant });
  return [
    t("upper", "Strength foundations · Upper", "Strength", 50, true, [
      ex("Incline dumbbell press", 3, 10, 90, "Slow lowering, 3 seconds"), ex("Seated cable row", 3, 12, 75), ex("Lat pulldown", 3, 10, 75, "Swap for band pull-ups when ready"),
      ex("Dumbbell shoulder press", 3, 10, 75), ex("Face pull", 3, 15, 60), ex("Plank", 3, 40, 45, "", "s"),
    ]),
    t("lower", "Strength foundations · Lower", "Strength", 55, true, pick("Back squat", "Romanian deadlift", "Walking lunge", "Leg press", "Calf raise", "Dead bug")),
    t("hypertrophy", "Hypertrophy push / pull", "Strength", 60, true, pick("Bench press", "Seated cable row", "Incline dumbbell press", "Lat pulldown", "Dumbbell shoulder press", "Face pull", "Farmer carry")),
    t("mobility", "Mobility reset", "Mobility", 30, true, pick("90/90 hip switch", "World’s greatest stretch", "Thoracic rotation", "Couch stretch", "Dead bug", "Side plank", "Goblet squat", "Band pull-up")),
    t("circuit", "Buddy functional circuit", "Buddy", 45, true, pick("Kettlebell swing", "Farmer carry", "Battle rope", "Goblet squat", "Plank")),
    t("intervals", "Conditioning intervals", "Conditioning", 40, true, pick("Bike sprint", "Battle rope", "Kettlebell swing", "Walking lunge", "Farmer carry", "Plank")),
    t("gym-a", "Full Body A", "Strength", 55, false, pick("Goblet squat", "Bench press", "Seated cable row", "Romanian deadlift", "Plank")),
    t("gym-b", "Full Body B", "Strength", 55, false, pick("Trap bar deadlift", "Dumbbell shoulder press", "Lat pulldown", "Walking lunge", "Dead bug")),
    t("gym-warm", "Warm-up and mobility", "Mobility", 15, false, pick("90/90 hip switch", "World’s greatest stretch", "Thoracic rotation")),
    t("gym-buddy", "Partner strength", "Buddy", 45, false, pick("Goblet squat", "Farmer carry", "Kettlebell swing", "Side plank")),
  ];
};

const r = (from: string, to: string): TimeRange => ({ from, to });
const weekday = [r("06:30", "11:00"), r("17:00", "20:30")];
const settings: TrainerRecord["settings"] = { bookings: true, reminders: true, logs: true, recommendations: true, packages: false, quiet: true, quietFrom: "22:00", quietTo: "06:00" };

/** A trainer who has just joined: no clients, no hours, an empty profile. */
export function newTrainer(now: IsoInstant): TrainerRecord {
  return {
    joined: dayOf(now), hoursSet: false,
    profile: { photo: null, bio: "", specialisations: [], languages: [], experience: "", certifications: [] },
    week: [[], [], [], [], [], [], []], settings,
    clients: [], packs: [], bookings: [], timeOff: [], shifts: [], corrections: [], templates: templates(now).filter((t) => !t.mine), recommendations: [], logs: [], notes: [], notifications: [], live: null,
  };
}

interface Cast { name: string; username: string; code: number; plan: string; until: number; joined: number; goal: string; shares: boolean; visit: number | null }
const cast: Record<string, Cast> = {
  sara: { name: "Sara Shah", username: "sara.shah", code: 42, plan: "Pro Quarterly", until: 82, joined: 640, goal: "Build strength", shares: true, visit: 1 },
  kabir: { name: "Kabir Singh", username: "kabir.lifts", code: 95, plan: "Pro Quarterly", until: 60, joined: 300, goal: "Build muscle", shares: false, visit: 1 },
  neha: { name: "Neha Kapoor", username: "neha.kapoor", code: 118, plan: "Pro Quarterly", until: 68, joined: 550, goal: "Move better", shares: true, visit: 2 },
  isha: { name: "Isha Menon", username: "isha.menon", code: 121, plan: "Pro Quarterly", until: 68, joined: 520, goal: "Move better", shares: true, visit: 2 },
  vikram: { name: "Vikram Rao", username: "vikram.rao", code: 87, plan: "Basic Monthly", until: 28, joined: 330, goal: "Recover shoulder mobility", shares: true, visit: 3 },
  arjun: { name: "Arjun Mehta", username: "arjun.m", code: 140, plan: "Pro Monthly", until: 21, joined: 90, goal: "Build strength", shares: true, visit: 1 },
  tanvi: { name: "Tanvi Desai", username: "tanvi.d", code: 102, plan: "Pro Quarterly", until: 40, joined: 260, goal: "Train for a trek", shares: true, visit: 2 },
  farhan: { name: "Farhan Ali", username: "farhan.a", code: 133, plan: "Pro Annual", until: 250, joined: 120, goal: "Build strength", shares: true, visit: 1 },
  pooja: { name: "Pooja Iyer", username: "pooja.iyer", code: 138, plan: "Pro Monthly", until: 18, joined: 80, goal: "Lose weight", shares: true, visit: 4 },
  karan: { name: "Karan Malhotra", username: "karan.m", code: 145, plan: "Pro Quarterly", until: 80, joined: 40, goal: "Football pre-season", shares: false, visit: 3 },
  rhea: { name: "Rhea Pillai", username: "rhea.p", code: 126, plan: "Pro Quarterly", until: 57, joined: 180, goal: "Lose weight", shares: true, visit: 12 },
  dev: { name: "Dev Kumar", username: "dev.k", code: 131, plan: "Pro Monthly", until: 25, joined: 60, goal: "Lose weight", shares: true, visit: 2 },
  meera: { name: "Meera Joshi", username: "meera.j", code: 56, plan: "Pro Annual", until: 235, joined: 880, goal: "Run a half marathon", shares: true, visit: 8 },
  aditya: { name: "Aditya Nair", username: "aditya.n", code: 71, plan: "Basic Monthly", until: 12, joined: 660, goal: "Build muscle", shares: false, visit: 40 },
};

/** Usernames in the demo portfolio: nobody else may choose them. */
export const DEMO_CLIENT_NAMES: readonly string[] = Object.values(cast).map((c) => c.username);

// id, clients, offer, category, sessions, days since start, days until expiry, used, usual focus
const packRows: [string, string[], string, PackCategory, number, number, number, number, string][] = [
  ["PT-0142", ["sara"], "s24", "strength", 24, 24, 67, 9, "Strength"],
  ["PT-0139", ["kabir"], "s12", "muscle", 12, 36, 24, 4, "Muscle building"],
  ["PT-0157", ["neha", "isha"], "b24", "functional", 24, 40, 51, 12, "Functional"],
  ["PT-0118", ["vikram"], "r12", "mobility", 12, 56, 4, 11, "Mobility"],
  ["PT-0161", ["arjun"], "s12", "strength", 12, 13, 47, 2, "Strength"],
  ["PT-0121", ["tanvi"], "s12", "custom", 12, 50, 10, 9, "Custom"],
  ["PT-0148", ["farhan"], "s24", "strength", 24, 18, 73, 10, "Strength"],
  ["PT-0152", ["pooja"], "s12", "weight", 12, 15, 45, 5, "Conditioning"],
  ["PT-0160", ["karan"], "s24", "sports", 24, 7, 82, 3, "Sports"],
  ["PT-0133", ["rhea"], "w24", "weight", 24, 34, 57, 6, "Conditioning"],
  ["PT-0109", ["dev"], "s12", "weight", 12, 48, 12, 12, "Conditioning"],
  ["PT-0087", ["meera"], "s36", "sports", 36, 130, -8, 36, "Sports"],
  ["PT-0064", ["aditya"], "s12", "muscle", 12, 114, -54, 10, "Muscle building"],
];

/** The demo trainer's portfolio. Only `recordFor` (mock/services/trainer-access) may hand it out. */
export function seededTrainer(now: IsoInstant): TrainerRecord {
  const today = dayOf(now);
  const record = newTrainer(now);
  const time = (day: IsoDate, clock: string) => at(day, minutes(clock));
  const before = (h: number) => new Date(Date.parse(now) - h * HOUR).toISOString() as IsoInstant;
  /** The nth day from today that isn't a Sunday (0 is today, or Monday on a Sunday). */
  const work = (n: number): IsoDate => {
    let day = today;
    while (isoWeekday(day) === 7) day = addDays(day, 1);
    for (let i = 0; i < n;) { day = addDays(day, 1); if (isoWeekday(day) !== 7) i++; }
    return day;
  };
  const workedDay = (back: number): IsoDate => {
    let day = today;
    for (let i = 0; i < back;) { day = addDays(day, -1); if (isoWeekday(day) !== 7) i++; }
    return day;
  };

  record.joined = addDays(today, -640);
  record.hoursSet = true;
  record.week = [weekday, weekday, weekday, weekday, weekday, [r("07:00", "13:00")], []].map((d) => d.map((x) => ({ ...x })));
  record.profile = {
    photo: null, experience: "6–9 years",
    bio: "I coach strength and everyday movement. We start with clean technique, add load when it is earned, and keep every session practical and measurable.",
    specialisations: ["Strength Training", "Functional Training", "Rehabilitation / Mobility", "Muscle Building"], languages: ["English", "Hindi", "Marathi"], certifications: [],
  };
  record.templates = templates(now);
  record.clients = Object.entries(cast).map(([id, c]): TrainerClient => ({
    id, name: c.name, username: c.username, memberCode: `MH-${String(c.code).padStart(5, "0")}`, plan: c.plan, planUntil: addDays(today, c.until), joined: addDays(today, -c.joined),
    phone: `+91 90000 0${String(1000 + c.code).slice(-4)}`, sharesLogs: c.shares, askedToShare: false, lastVisit: c.visit === null ? null : addDays(today, -c.visit), currentPlan: "Pull day", goal: c.goal,
  }));
  record.packs = packRows.map(([id, clientIds, offerId, category, sessions, since, until]): ClientPack => ({ id, clientIds, offerId, category, sessions, start: addDays(today, -since), expires: addDays(today, until), reminded: null }));

  const add = (packId: string, start: IsoInstant, status: TrainerBooking["status"], extra: Partial<TrainerBooking> = {}) => {
    const focus = packRows.find((p) => p[0] === packId)![8];
    const b: TrainerBooking = { id: `b${record.bookings.length + 1}`, packId, start, status, focus, requested: new Date(Date.parse(start) - 60 * HOUR).toISOString() as IsoInstant, checkedIn: null, decided: null, reason: null, suggested: [], message: null, review: false, ...extra };
    if (b.requested > now) b.requested = before(20);
    if (status !== "pending" && !b.decided) b.decided = status === "completed" || status === "no_show" ? (new Date(Date.parse(start) + HOUR).toISOString() as IsoInstant) : b.requested;
    record.bookings.push(b);
    return b;
  };
  const free = (start: IsoInstant) => insideHours(start, record) && !record.bookings.some((b) => overlaps(b.start, start));
  /** The wanted time if it is free, else the next free half hour from that day on (Saturdays are short). */
  const place = (day: IsoDate, clock: string, latest?: IsoDate): IsoInstant => {
    if (free(time(day, clock))) return time(day, clock);
    for (let d = day; !latest || d <= latest; d = addDays(d, 1))
      for (const x of rangesFor(d, record.week)) for (let m = minutes(x.from); m + 60 <= minutes(x.to); m += 30) if (free(at(d, m))) return at(d, m);
    return time(day, clock);
  };

  // Today and the days ahead.
  const past = (start: IsoInstant) => Date.parse(start) + HOUR <= Date.parse(now);
  const live = (packId: string, day: IsoDate, clock: string) => {
    const start = place(day, clock);
    add(packId, start, "confirmed", past(start) ? { checkedIn: new Date(Date.parse(start) - 4 * 60_000).toISOString() as IsoInstant } : {});
  };
  live("PT-0142", work(0), "07:00"); live("PT-0139", work(0), "08:00");
  const joint = place(work(0), "09:30");
  if (Date.parse(joint) - Date.parse(now) > 2 * HOUR) add("PT-0157", joint, "pending", { requested: before(10) });
  live("PT-0118", work(0), "17:30"); live("PT-0161", work(0), "19:00");
  for (const [pack, n, clock] of [["PT-0139", 1, "18:30"], ["PT-0148", 1, "07:00"], ["PT-0148", 2, "07:00"], ["PT-0121", 2, "18:00"], ["PT-0152", 3, "08:00"], ["PT-0161", 3, "18:00"], ["PT-0160", 4, "10:00"], ["PT-0148", 4, "08:00"], ["PT-0142", 6, "07:00"], ["PT-0160", 6, "18:00"], ["PT-0139", 7, "08:00"], ["PT-0157", 7, "09:30"], ["PT-0121", 8, "18:00"], ["PT-0152", 8, "08:00"], ["PT-0160", 10, "10:00"]] as const) live(pack, work(n), clock);
  add("PT-0142", place(work(3), "07:00"), "pending", { requested: before(0.5) });
  add("PT-0152", time(work(4), "10:00"), "pending", { requested: before(14) }); // clashes with Karan when Saturday hours allow
  add("PT-0118", place(work(5), "17:30"), "pending", { requested: before(9) }); // after the package ends

  // What each package has already used, spread back from yesterday.
  const usual = ["07:00", "08:00", "09:30", "17:30", "19:00"];
  packRows.forEach(([id, , , , , since, until, used], row) => {
    const last = until < 0 ? -until + 1 : 1;
    const span = since - last;
    for (let i = 0; i < used; i++) {
      let day = addDays(today, -last - Math.floor((i * span) / used));
      if (isoWeekday(day) === 7) day = addDays(day, -1);
      let start = place(day, usual[(row + i) % usual.length]!, day);
      while (!free(start)) { day = addDays(day, -1); start = place(day, usual[row % usual.length]!, day); }
      const status = id === "PT-0142" && i === 4 ? "cancelled_late" : id === "PT-0109" && i === 0 ? "no_show" : id === "PT-0064" && i === 2 ? "cancelled_late" : "completed";
      add(id, start, status, status === "completed" ? { checkedIn: new Date(Date.parse(start) - 5 * 60_000).toISOString() as IsoInstant } : status === "cancelled_late" ? { reason: "Change of plans", decided: new Date(Date.parse(start) - 4 * HOUR).toISOString() as IsoInstant } : {});
    }
  });
  record.bookings.sort((a, b) => a.start.localeCompare(b.start));

  // Shifts, leave, workouts, notes.
  const leaveDay = workedDay(5);
  record.shifts = [1, 2, 3, 4, 5, 6].map((n) => {
    const date = workedDay(n);
    const leave = date === leaveDay;
    return { id: `s${n}`, date, leave, in: leave ? null : time(date, n % 2 ? "06:45" : "07:00"), out: leave || n === 4 ? null : time(date, n % 3 ? "15:00" : "15:15") };
  });
  const missed = record.shifts.find((s) => s.in && !s.out);
  if (missed) { missed.out = time(missed.date, "15:00"); record.corrections = [{ id: "c1", date: missed.date, kind: "Forgot to check out", time: "15:00", note: "", sent: before(60) }]; }
  record.timeOff = [
    { id: "t1", from: addDays(today, 11), to: addDays(today, 12), reason: "Family event", status: "waiting" },
    { id: "t2", from: leaveDay, to: leaveDay, reason: "Personal", status: "approved" },
    { id: "t3", from: addDays(today, -29), to: addDays(today, -28), reason: "Personal", status: "approved" },
  ];
  const rec = (id: string, clientId: string, templateId: string, hours: number, status: Recommendation["status"], name?: string): Recommendation => ({
    id, clientId, templateId, name: name ?? record.templates.find((t) => t.id === templateId)!.name, mode: "replace", day: 0, message: status === "waiting" ? "This builds on the rows you did well last week. Try it on Monday." : "",
    sent: before(hours), status, decided: status === "waiting" ? null : before(hours - 20),
  });
  record.recommendations = [
    rec("r1", "sara", "upper", 1, "waiting"), rec("r2", "pooja", "intervals", 90, "waiting"), rec("r3", "sara", "lower", 150, "accepted", "Box squat instead of goblet squat"),
    rec("r4", "farhan", "hypertrophy", 260, "accepted"), rec("r5", "kabir", "hypertrophy", 190, "declined"), rec("r6", "tanvi", "mobility", 300, "withdrawn"),
  ];
  const entry = (name: string, sets: string, highlight: string | null = null) => ({ name, sets, highlight });
  record.logs = [
    { id: "l1", clientId: "sara", title: "Lower body", at: time(workedDay(3), "18:45"), minutes: 52, session: 9, comment: "", note: "", reviewed: false, entries: [entry("Back squat", "40 kg × 8 · 40 × 8 · 42.5 × 6", "Top set up 2.5 kg from last week"), entry("Romanian deadlift", "35 kg × 10 · 35 × 10 · 35 × 10"), entry("Walking lunge", "12 kg × 12 · 12 × 12"), entry("Leg press", "80 kg × 12 · 80 × 12 · 90 × 10"), entry("Calf raise", "3 × 15"), entry("Dead bug", "3 × 10 each side")] },
    { id: "l2", clientId: "farhan", title: "Push day", at: time(workedDay(2), "19:30"), minutes: 61, session: null, comment: "", note: "", reviewed: false, entries: [entry("Bench press", "60 kg × 8 · 60 × 8 · 62.5 × 6", "New best: 62.5 kg × 6"), entry("Incline dumbbell press", "20 kg × 10 · 20 × 10 · 20 × 9"), entry("Dumbbell shoulder press", "16 kg × 10 · 16 × 10")] },
    { id: "l3", clientId: "tanvi", title: "Trek conditioning", at: time(workedDay(2), "08:15"), minutes: 44, session: null, comment: "", note: "", reviewed: false, entries: [entry("Step-up", "14 kg × 12 · 14 × 12 · 14 × 12"), entry("Farmer carry", "4 × 40 s"), entry("Side plank", "3 × 30 s")] },
  ];
  record.notes = [
    { id: "n1", clientId: "sara", text: "Left knee feels fine on box squats. Keep depth above parallel for one more week.", visibility: "private", at: before(70) },
    { id: "n2", clientId: "vikram", text: "Shoulder flexion is close to full range. Move to light overhead work.", visibility: "shared", at: before(120) },
  ];
  const note = (id: string, group: TrainerNotification["group"], icon: TrainerNotification["icon"], title: string, body: string, hours: number, read: boolean, href: string): TrainerNotification => ({ id, group, icon, title, body, at: before(hours), read, href });
  const pending = record.bookings.filter((b) => b.status === "pending");
  const asked = (pack: string) => pending.find((b) => b.packId === pack);
  const joinable = asked("PT-0157");
  record.notifications = [
    note("a1", "bookings", "attendance", "New booking request", "Sara Shah asked for a session. All checks pass.", 0.5, false, `/trainer/bookings/${asked("PT-0142")!.id}`),
    ...(joinable ? [note("a2", "bookings", "group", "Buddy request ready", "Isha Menon joined Neha’s request. Confirm it before it expires.", 9, false, `/trainer/bookings/${joinable.id}`)] : []),
    note("a3", "clients", "alert", "Package ending", "Vikram Rao’s PT-0118 ends soon. The next session is the last one.", 1, false, "/trainer/packages/clients/PT-0118"),
    note("a4", "clients", "history", "Sara shared a workout log", "Lower body · 52 min", 60, false, "/trainer/workouts/logs/l1"),
    note("a5", "clients", "check", "Recommendation accepted", "Sara Shah accepted “Box squat instead of goblet squat”.", 130, true, "/trainer/workouts/recommendations/r3"),
    note("a6", "gym", "announcement", "Leave approved", "Your day off was approved by the owner.", 170, true, "/trainer/schedule/time-off"),
  ];
  return record;
}
