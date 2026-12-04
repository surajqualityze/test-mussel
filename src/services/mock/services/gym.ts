// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// GymService on browser demo state (GYM-SETTINGS). Any signed-in user of the gym may read it;
// writes need `settings.manage` (owner). Edits change demo data only: the public website reads
// server-safe fixtures and never sees them (C-49), so there is nothing to revalidate (C-53 D8).
// GS-2 audit rows come with the audit service (F10).

import { gymProfileSchema, gymSettingsPatchSchema, hoursOverrideSchema, weekHoursSchema, type GymService } from "@/services/contracts/gym";
import type { HoursOverride, OpeningHours } from "@/types/domain/gym";
import type { IsoDate, LocalTime } from "@/types/primitives";
import { dateRangeSchema, isoDateSchema } from "@/services/contracts/common";
import { dayHours } from "../rules/attendance";
import { fail } from "../rules/fail";
import { copy, type Runtime } from "../runtime/context";

const asDayHours = (h: { isClosed: boolean; opensAt?: LocalTime; closesAt?: LocalTime }) =>
  h.isClosed ? ({ isClosed: true } as const) : ({ isClosed: false, opensAt: h.opensAt!, closesAt: h.closesAt! } as const);

export function createMockGymService(rt: Runtime): GymService {
  async function reader(gymId: Parameters<GymService["getGym"]>[0]) {
    await rt.enter();
    rt.actor(gymId);
    return rt.data();
  }
  async function owner(gymId: Parameters<GymService["getGym"]>[0]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, "settings.manage");
    return a;
  }

  return {
    async getGym(gymId) {
      return copy((await reader(gymId)).gym);
    },

    async updateProfile(gymId, input) {
      await owner(gymId);
      const profile = rt.parse(gymProfileSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        // Slug, time zone (GS-5) and currency are not part of the profile form.
        d.gym = { ...d.gym, ...profile };
        return copy(d.gym);
      });
    },

    async getSettings(gymId) {
      return copy((await reader(gymId)).settings);
    },

    async updateSettings(gymId, patch) {
      const a = await owner(gymId);
      const changes = rt.parse(gymSettingsPatchSchema, patch);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        // C-13: the member-code prefix is fixed once the first member exists.
        if (changes.memberCodePrefix !== undefined && changes.memberCodePrefix !== d.settings.memberCodePrefix && (d.counters.member ?? 0) > 0) {
          fail("FORBIDDEN_FIELD", { field: "memberCodePrefix" }, { memberCodePrefix: "The member code prefix can't change after the first member is added." });
        }
        if (changes.featuredPlanId && !d.plans.some((p) => p.id === changes.featuredPlanId)) fail("VALIDATION", { featuredPlanId: "unknown" }, { featuredPlanId: "Choose one of the gym's plans." });
        // GS-4: grace is read on every status computation, so this applies at once.
        d.settings = { ...d.settings, ...changes, updatedAt: a.now, updatedBy: a.user.id };
        return copy(d.settings);
      });
    },

    async getHours(gymId) {
      return copy((await reader(gymId)).hours).sort((x, y) => x.weekday - y.weekday);
    },

    async setHours(gymId, input) {
      await owner(gymId);
      const week = rt.parse(weekHoursSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        // GS-3: open sessions pick up a new closing time at the next auto-checkout run.
        d.hours = week.map((h) => ({ weekday: h.weekday, ...asDayHours(h) }) as OpeningHours).sort((x, y) => x.weekday - y.weekday);
        return copy(d.hours);
      });
    },

    async listOverrides(gymId, range) {
      const d = await reader(gymId);
      const { from, to } = rt.parse(dateRangeSchema, range);
      return copy(d.overrides.filter((o) => o.date >= from && o.date <= to).sort((x, y) => (x.date < y.date ? -1 : 1)));
    },

    async setOverride(gymId, input) {
      await owner(gymId);
      const o = rt.parse(hoursOverrideSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const row = { date: o.date, note: o.note, ...asDayHours(o) } as HoursOverride;
        d.overrides = [...d.overrides.filter((x) => x.date !== o.date), row].sort((x, y) => (x.date < y.date ? -1 : 1));
        return copy(row);
      });
    },

    async removeOverride(gymId, date) {
      await owner(gymId);
      const day = rt.parse(isoDateSchema, date) as IsoDate;
      rt.write((d) => {
        rt.sameGym(d, gymId);
        if (!d.overrides.some((o) => o.date === day)) fail("NOT_FOUND");
        d.overrides = d.overrides.filter((o) => o.date !== day);
      });
    },

    async dayHours(gymId, date) {
      const d = await reader(gymId);
      const day = rt.parse(isoDateSchema, date) as IsoDate;
      return copy(dayHours(day, d.hours, d.overrides));
    },
  };
}
