"use client";

import type { Query } from "@/features/member/data";
import type { CalendarDay, TodayVisit } from "@/features/member/home-model";
import { fitnessProgress, HOME_WEEKS, targetMet, weeklyBars, type WeekSummary } from "@/features/member/home-stats";
import type { WorkoutOverview } from "@/features/workout/data";
import type { Streaks } from "@/types/domain/progress";
import type { WorkoutSession } from "@/types/domain/workouts";
import type { IsoDate } from "@/types/primitives";
import { both, map } from "./glass";
import { AttendanceSummary, FitnessProgress, Shortcuts, ThisWeek, WorkoutsPerWeek } from "./HomeSections";

export interface BelowFoldProps {
  today: IsoDate;
  monthName: string;
  week: Query<WeekSummary>;
  workouts: Query<WorkoutSession[]>;
  target: Query<number>;
  visit: Query<TodayVisit>;
  month: Query<CalendarDay[]>;
  streaks: Query<Streaks>;
  overview: Query<WorkoutOverview | null>;
}

/**
 * Home below the first screen (Figma 142:5703): this week, workouts per week, fitness progress,
 * attendance and shortcuts. Loaded just after the first screen (C-63, F5), so its sections and
 * icons stay out of the member app's first JavaScript. Uses the same reads as the cards above.
 */
export function HomeBelowFold({ today, monthName, week, workouts, target, visit, month, streaks, overview }: BelowFoldProps) {
  const bars = map(workouts, (w) => weeklyBars(w, today, HOME_WEEKS));
  const met = map(both(bars, target), ([b, t]) => targetMet(b, t));
  const progress = map(workouts, (w) => fitnessProgress(w, today));
  const templateName = (id: string | null) => (id && overview.status === "ready" ? overview.data?.templates.get(id)?.name : undefined) ?? "Workout";
  return (
    <div className="mt-[5.25rem] grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-x-6 lg:gap-x-8">
      <ThisWeek week={week} visit={visit} templateName={templateName} today={today} />
      <WorkoutsPerWeek bars={bars} target={target} />
      <FitnessProgress progress={progress} met={met} />
      <AttendanceSummary month={month} streaks={streaks} monthName={monthName} />
      <div className="md:col-span-2">
        <Shortcuts streaks={streaks} />
      </div>
    </div>
  );
}
