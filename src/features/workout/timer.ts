// Tab-local UI state only. The service still owns the workout, logged sets and inactivity limit.
interface TimerState {
  paused: number | null;
  offset: number;
  rest: number;
}

const key = "musclehub:workout-timer";
const initial: TimerState = { paused: null, offset: 0, rest: 0 };

export function readTimer(id: string): TimerState {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (value?.id === id && (value.paused === null || Number.isFinite(value.paused)) &&
        Number.isFinite(value.offset) && Number.isFinite(value.rest)) return value;
  } catch {
    // Private browsing or invalid cached data. Keep the in-memory controls usable.
  }
  return initial;
}

export function rememberTimer(id: string, state: TimerState | null) {
  try {
    if (state) sessionStorage.setItem(key, JSON.stringify({ id, ...state }));
    else sessionStorage.removeItem(key);
  } catch {
    // A blocked session store should never prevent logging or finishing a workout.
  }
}

// Rebase both clocks once on resume, including after a page reload.
export function resumeTimer(paused: number, rest: number, offset: number, now = Date.now()) {
  const duration = Math.max(0, now - paused);
  return { now, offset: offset + duration, rest: rest > paused ? rest + duration : 0 };
}
