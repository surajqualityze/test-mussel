"use client";

import type { MemberAction } from "@/services/contracts/member-account";
import type { NotificationId } from "@/types/primitives";
import type { UpdateSelfInput } from "@/services/contracts/members";
// The member app's data layer (FRONTEND-DATA-STRATEGY §3): the only route from member screens to
// the services. Every read goes through a contract method as the signed-in member, so permission
// and privacy checks stay in the service. Phase 1B swaps the implementation behind these hooks;
// screens don't change.
//
// Hooks are hydration-safe ("loading" on the server and in the first client render) and refresh
// when demo data or the demo clock changes, here or in another tab (AC-APP-03: a desk check-in
// shows on Home without a reload). Each returns its own state, so one slow or failed read doesn't
// blank the page (MEMBER-APPLICATION §4). The demo runtime is loaded on demand (C-63): reads await
// it, and the clock and change subscriptions start once it has arrived.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { toActionResult, type ActionResult } from "@/lib/result";
import { loadedMockRuntime, loadMockRuntime, subscribeToMockRuntime } from "@/services/mock/load";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { Gym } from "@/types/domain/gym";
import type { MemberSelf } from "@/types/domain/members";
import type { MembershipView, MemberValidity } from "@/types/domain/memberships";
import type { Streaks } from "@/types/domain/progress";
import type { WorkoutSession } from "@/types/domain/workouts";
import type { GymId, IsoDate, IsoInstant, MemberId } from "@/types/primitives";

/** The demo services, loaded on demand (C-63). For feature data layers only. */
export const services = async () => (await loadMockRuntime()).mock.services;

export type Failure = Extract<ActionResult<never>, { ok: false }>;
export type Query<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; failure: Failure; retry: () => void };

/** Bumps when demo data or the clock changes, in this tab or another. */
function useDemoVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((n) => n + 1);
    return subscribeToMockRuntime(({ store, clockStore }) => {
      const offs = [store.subscribe(bump), clockStore.subscribe(bump)];
      return () => offs.forEach((off) => off());
    }, () => {});
  }, []);
  return version;
}

/**
 * Runs `load` after mount and again when `key` or the demo changes. While it refreshes, the last
 * answer stays on screen (no flash back to skeletons); a new `key` starts from "loading".
 * Shared with the other member feature data layers (workout, F4.2.2b).
 */
export function useQuery<T>(key: string | null, load: () => Promise<T>): Query<T> {
  const version = useDemoVersion();
  const [retries, setRetries] = useState(0);
  const [state, setState] = useState<{ key: string | null; query: Query<T> }>({ key: null, query: { status: "loading" } });
  const retry = useCallback(() => setRetries((n) => n + 1), []);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    void toActionResult(load, "mock").then((result) => {
      if (!live) return;
      setState({ key, query: result.ok ? { status: "ready", data: result.data } : { status: "error", failure: result, retry } });
    });
    return () => {
      live = false;
    };
    // `load` is rebuilt every render; `key` says when what it reads has changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, retries, retry]);
  return state.key === key ? state.query : { status: "loading" };
}

export interface GymClock {
  now: IsoInstant;
  today: IsoDate;
}

const clockSubscribe = (onChange: () => void) => {
  const off = subscribeToMockRuntime(({ clockStore }) => clockStore.subscribe(onChange), onChange);
  // Real time moves on: refresh "now" every 30 s for live durations. A pinned clock never moves.
  const timer = window.setInterval(onChange, 30_000);
  return () => {
    off();
    window.clearInterval(timer);
  };
};
let lastClock: GymClock | null = null;
const clockSnapshot = (): GymClock | null => {
  const runtime = loadedMockRuntime();
  if (!runtime) return null; // still loading the demo runtime
  const clock = runtime.clockStore.clock();
  const now = clock.now();
  // Same object until the minute changes, as useSyncExternalStore requires.
  if (!lastClock || lastClock.now.slice(0, 16) !== now.slice(0, 16)) lastClock = { now, today: clock.today() };
  return lastClock;
};

/** "Now" and today's gym date: the demo clock in Phase 1A (real time unless pinned); null until hydrated and loaded. */
export function useGymClock(): GymClock | null {
  return useSyncExternalStore(clockSubscribe, clockSnapshot, () => null);
}

/** The gym (name, time zone) the member belongs to. */
export function useGym(gymId: GymId): Query<Gym> {
  return useQuery(`gym:${gymId}`, async () => (await services()).gym.getGym(gymId));
}

export interface MyMembership {
  validity: MemberValidity;
  memberships: MembershipView[];
}

/** Today's membership status and the member's memberships (to see a queued renewal). */
export function useMyMembership(gymId: GymId, memberId: MemberId, today: IsoDate | null): Query<MyMembership> {
  return useQuery(today && `membership:${memberId}:${today}`, async () => {
    const { memberships: service } = await services();
    const [validity, memberships] = await Promise.all([service.validity(gymId, memberId, today!), service.myMemberships(gymId)]);
    return { validity, memberships };
  });
}

/** The member's own visits between two gym dates, newest first (every page). */
export function useMyVisits(gymId: GymId, memberId: MemberId, from: IsoDate | null, to: IsoDate | null): Query<AttendanceSession[]> {
  return useQuery(from && to && `visits:${memberId}:${from}:${to}`, async () => {
    const { attendance } = await services();
    const sessions: AttendanceSession[] = [];
    let cursor: string | null = null;
    do {
      const page = await attendance.listSessions(gymId, { from: from!, to: to!, memberId, overrideOnly: false }, { cursor, limit: 100 });
      sessions.push(...page.items.map((row) => row.session));
      cursor = page.nextCursor;
    } while (cursor);
    return sessions;
  });
}

/** Gym and workout streaks (`member_streaks`, SA-1…SA-3). */
export function useMyStreaks(gymId: GymId, memberId: MemberId): Query<Streaks> {
  return useQuery(`streaks:${memberId}`, async () => (await services()).progress.memberStreaks(gymId, memberId));
}

/**
 * Which of these gym dates have no opening hours (closed weekday or closed override).
 * One `dayHours` call per date (~37 for Home) is fine against the local demo store; Phase 1B
 * should read the range once (weekly hours plus overrides) instead (C-62).
 */
export function useClosedDays(gymId: GymId, dates: readonly IsoDate[]): Query<Map<IsoDate, boolean>> {
  return useQuery(dates.length ? `closed:${dates[0]}:${dates.at(-1)}` : null, async () => {
    const { gym } = await services();
    const days = await Promise.all(dates.map((date) => gym.dayHours(gymId, date)));
    return new Map(days.map((d) => [d.date, d.isClosed]));
  });
}

/** The member's own profile (member code for the menu header). */
export function useMe(gymId: GymId, enabled = true): Query<MemberSelf> {
  return useQuery(enabled ? `me:${gymId}` : null, async () => (await services()).members.me(gymId));
}

/** The member's completed workouts on or after `from` (a gym date), newest first (F5 Home). */
export function useMyWorkouts(gymId: GymId, memberId: MemberId, from: IsoDate | null): Query<WorkoutSession[]> {
  return useQuery(from && `workouts:${memberId}:${from}`, async () => {
    const { workouts } = await services();
    const items: WorkoutSession[] = [];
    let cursor: string | null = null;
    do {
      const page = await workouts.history(gymId, memberId, { cursor, limit: 100 });
      items.push(...page.items.filter((w) => w.status === "completed" && w.gymDate >= from!));
      // History is newest first, so once a page reaches before `from` there is nothing more to read.
      if (page.items.some((w) => w.gymDate < from!)) break;
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  });
}

export const saveProfile = (gymId: GymId, patch: UpdateSelfInput) =>
  toActionResult(async () => (await services()).members.updateSelf(gymId, patch), "mock");

export function useWeeklyGoal(gymId: GymId, memberId: MemberId) {
  return useQuery("goal:" + memberId, async () => (await services()).progress.goals(gymId, memberId));
}

export const saveWeeklyGoal = (gymId: GymId, weeklyWorkoutGoal: number) =>
  toActionResult(async () => (await services()).progress.setWeeklyGoal(gymId, { weeklyWorkoutGoal }), "mock");

export function useNotifications(gymId: GymId) {
  return useQuery("notifications:" + gymId, async () => (await (await services()).notifications.myNotifications(gymId,{ limit: 100 })).items);
}

export const markRead = (gymId: GymId, notificationIds: NotificationId[]) =>
  toActionResult(async () => (await services()).notifications.markRead(gymId, { notificationIds }), "mock");

export function useSettings(gymId: GymId) {
  return useQuery("settings:"+gymId, async () => (await services()).memberAccount.settings(gymId));
}

export const updateAccount = (gymId: GymId, action: MemberAction) =>
  toActionResult(async () => (await services()).memberAccount.update(gymId,action), "mock");

export const downloadAccount = (gymId: GymId) =>
  toActionResult(async () => (await services()).memberAccount.download(gymId), "mock");

export function useRequests(gymId: GymId, memberId: MemberId) {
  return useQuery("requests:"+memberId, async () => (await services()).memberAccount.requests(gymId));
}
export const requestMembership = (gymId: GymId, action: import("@/services/contracts/member-account").MembershipRequest, cancel = false) =>
  toActionResult(async () => (await services()).memberAccount.request(gymId,action,cancel), "mock");
