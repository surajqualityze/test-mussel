// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Builds the browser demo data from the server-safe fixtures (FRONTEND-DATA-STRATEGY §4).
// Deterministic: the same seed and demo today always give the same data. Dates are computed
// relative to demo today and stored as real dates.
//
// F2b seeds gym, settings, hours, plans, users, staff, members, QR credentials and leads. F2c
// adds membership, payment and attendance history through the mock rules (seed/history.ts,
// C-51, C-52), so no seeded date, balance or receipt number is computed by hand. F4.2.2a (C-65,
// seed version 3) adds the demo workout library, two library templates and one plan for Member A;
// no workout history, records or weights are seeded.

import { addDays } from "@/lib/iso-date";
import { defaultSettings, demoOpeningHours, gym } from "@/services/fixtures/gym";
import { leadSeeds } from "@/services/fixtures/leads";
import { DEMO_MEMBER_COUNT, demoMemberNames, demoPhone, emailFor, personas } from "@/services/fixtures/people";
import { demoPlanDiscounts, demoPlans } from "@/services/fixtures/plans";
import { DEMO_PLAN_NAME, demoExercises, demoPlanDays, demoWorkoutTemplates, workoutCategories } from "@/services/fixtures/workouts";
import { genders } from "@/types/enums";
import type { StaffRole } from "@/types/domain/identity";
import type { Lead, LeadActivity } from "@/types/domain/leads";
import type { MemberWorkoutPlan } from "@/types/domain/workouts";
import type { IsoDate, LeadActivityId, LeadId, MemberCode, MemberId, PhoneE164, QrCredentialId, QrToken, UserId, WorkoutPlanDayId, WorkoutPlanId } from "@/types/primitives";
import { gymInstant } from "../clock";
import type { DemoData, MemberRecord, QrCredentialRecord, UserRecord } from "../store/records";
import { seedDesk } from "./desk";
import { seedHistory } from "./history";
import { createRng, demoQrToken } from "./prng";

export const DEFAULT_SEED = 20261204;

const staffNotesPool = [
  "Prefers morning sessions.",
  "Recovering from a knee strain; avoid deep squats for now.",
  "Asked about personal training.",
  null,
  null,
  null,
];

export function generateDemoData(today: IsoDate, seed = DEFAULT_SEED): DemoData {
  const rng = createRng(seed);
  const owner = personas.find((p) => p.key === "owner")!;
  const createdAt = gymInstant(addDays(today, -210), "09:00");

  // Members: the two member personas join first (MH-00001, MH-00002), then invented names with
  // join dates spread over the last six months and member codes follow join order, as the real counter would issue them.
  const memberPersonas = personas.filter((p) => p.memberIndex !== null);
  const names = [...memberPersonas.map((p) => p.fullName), ...demoMemberNames].slice(0, DEMO_MEMBER_COUNT);
  const joined = names
    .map((fullName, i) => ({ fullName, i, joinedOn: addDays(today, i < 2 ? -200 + i : -rng.int(0, 180)) }))
    .sort((a, b) => (a.joinedOn === b.joinedOn ? a.i - b.i : a.joinedOn < b.joinedOn ? -1 : 1));

  const members: MemberRecord[] = [];
  const qrCredentials: QrCredentialRecord[] = [];
  const users: UserRecord[] = [];

  joined.forEach(({ fullName, i, joinedOn }, index) => {
    const id = rng.uuid() as MemberId;
    const persona = memberPersonas.find((p) => p.fullName === fullName && i < 2);
    const seq = index + 1;
    const joinedAt = gymInstant(joinedOn, `${String(rng.int(7, 20)).padStart(2, "0")}:${rng.pick(["00", "15", "30", "45"])}`);
    const birthYear = rng.int(1975, 2006);
    members.push({
      id,
      gymId: gym.id,
      memberCode: `${defaultSettings.memberCodePrefix}-${String(seq).padStart(5, "0")}` as MemberCode,
      userId: persona?.userId ?? null,
      inviteStatus: persona ? "accepted" : rng.chance(0.3) ? "invited" : "not_invited",
      fullName,
      phone: demoPhone(seq) as PhoneE164,
      email: persona?.email ?? (rng.chance(0.8) ? emailFor(fullName) : null),
      dateOfBirth: rng.chance(0.85) ? (`${birthYear}-${String(rng.int(1, 12)).padStart(2, "0")}-${String(rng.int(1, 28)).padStart(2, "0")}` as IsoDate) : null,
      gender: rng.chance(0.9) ? rng.pick(genders) : null,
      emergencyContact: rng.chance(0.6) ? { name: "Family contact (demo)", phone: demoPhone(500 + seq) as PhoneE164 } : { name: null, phone: null },
      address: null,
      photoPath: null,
      // Two members are deactivated so inactive states can be reviewed; never a persona.
      status: !persona && (seq === 38 || seq === 39) ? "inactive" : "active",
      joinedOn,
      leadId: null,
      healthConsentAt: joinedAt,
      notificationPrefs: { reminderEmail: true, announcementEmail: rng.chance(0.8) },
      isTest: false,
      anonymizedAt: null,
      createdBy: owner.userId,
      createdAt: joinedAt,
      updatedAt: joinedAt,
      staffNotes: rng.pick(staffNotesPool),
    });
    qrCredentials.push({
      id: rng.uuid() as QrCredentialId,
      memberId: id,
      isActive: true,
      token: demoQrToken(rng) as QrToken,
      createdAt: joinedAt,
      createdBy: owner.userId,
      revokedAt: null,
      revokeReason: null,
      revokedBy: null,
    });
    if (persona) users.push({ id: persona.userId, email: persona.email, fullName, staffRoles: [], memberId: id });
  });

  // One replaced QR, so "QR revoked" can be reviewed with the scanner.
  const replaced = members[2];
  const current = qrCredentials.find((q) => q.memberId === replaced.id)!;
  qrCredentials.push({
    id: rng.uuid() as QrCredentialId,
    memberId: replaced.id,
    isActive: false,
    token: demoQrToken(rng) as QrToken,
    createdAt: replaced.createdAt,
    createdBy: owner.userId,
    revokedAt: current.createdAt,
    revokeReason: "Phone replaced (demo)",
    revokedBy: owner.userId,
  });
  current.createdAt = gymInstant(addDays(today, -30), "10:00");

  const staffPersonas = personas.filter((p) => p.staffRoles.length > 0);
  for (const p of staffPersonas) users.unshift({ id: p.userId, email: p.email, fullName: p.fullName, staffRoles: [...p.staffRoles], memberId: null });
  const staff: StaffRole[] = staffPersonas.flatMap((p) => p.staffRoles.map((role) => ({ gymId: gym.id, userId: p.userId as UserId, role, isActive: true })));

  const leads: Lead[] = [];
  const leadActivities: LeadActivity[] = [];
  for (const s of leadSeeds) {
    const id = rng.uuid() as LeadId;
    const on = addDays(today, -s.daysAgo);
    const at = gymInstant(on, "11:30");
    leads.push({
      id,
      gymId: gym.id,
      fullName: s.fullName,
      phone: demoPhone(s.phoneN) as PhoneE164,
      email: s.source === "website" ? emailFor(s.fullName) : null,
      source: s.source,
      type: s.type,
      interestedPlanId: null,
      preferredTime: s.preferredTime,
      message: s.message,
      status: s.status,
      followUpOn: s.followUpInDays === null ? null : addDays(today, s.followUpInDays),
      assignedTo: null,
      convertedMemberId: null,
      lostReason: s.lostReason ?? null,
      consentAt: s.source === "website" ? at : null,
      utm: null,
      createdAt: at,
      updatedAt: at,
    });
    if (s.status !== "new") {
      leadActivities.push({
        id: rng.uuid() as LeadActivityId,
        leadId: id,
        kind: "status_change",
        body: null,
        fromStatus: "new",
        toStatus: s.status,
        actorUserId: staffPersonas[1]?.userId ?? owner.userId,
        createdAt: gymInstant(on, "16:00"),
      });
    }
  }

  const data: DemoData = {
    gym: structuredClone(gym),
    settings: { ...defaultSettings, updatedAt: createdAt },
    hours: structuredClone(demoOpeningHours),
    overrides: [],
    counters: { member: members.length },
    users,
    staff,
    members,
    qrCredentials,
    plans: demoPlans(),
    planDiscounts: demoPlanDiscounts(),
    memberships: [],
    membershipAdjustments: [],
    payments: [],
    scanEvents: [],
    sessions: [],
    dailyCredits: [],
    attendanceAdjustments: [],
    scannerDevices: [],
    leads,
    leadActivities,
    workoutCategories: structuredClone([...workoutCategories]),
    exercises: demoExercises(),
    workoutTemplates: demoWorkoutTemplates(owner.userId as UserId),
    workoutPlans: seedWorkoutPlans(members, today, createRng(seed + 2), owner.userId as UserId),
    workoutSessions: [],
    idempotency: [],
  };
  // A separate random stream, so adding history leaves the F2b records unchanged.
  seedHistory(data, today, createRng(seed + 1), { owner: owner.userId as UserId, desk: (staffPersonas[1]?.userId ?? owner.userId) as UserId });
  seedDesk(data, today, createRng(seed + 3), owner.userId as UserId, (staffPersonas[1]?.userId ?? owner.userId) as UserId);
  return data;
}

/**
 * C-65: Member A gets the library rotation, assigned by the gym (the owner persona: D2, no
 * trainer); Member B and everyone else have no plan, so the empty state can be reviewed. Its own
 * random stream, so earlier records stay as they were.
 */
function seedWorkoutPlans(members: readonly MemberRecord[], today: IsoDate, rng: ReturnType<typeof createRng>, assignedBy: UserId): MemberWorkoutPlan[] {
  const memberA = personas.find((p) => p.key === "memberA")!;
  const meera = members.find((m) => m.userId === memberA.userId);
  if (!meera) return [];
  return [
    {
      id: rng.uuid() as WorkoutPlanId,
      gymId: gym.id,
      memberId: meera.id,
      name: DEMO_PLAN_NAME,
      assignedBy,
      startsOn: today,
      endsOn: null,
      isActive: true,
      days: demoPlanDays.map((d) => ({ ...d, id: rng.uuid() as WorkoutPlanDayId })),
    },
  ];
}
