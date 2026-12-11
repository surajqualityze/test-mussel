"use client";

import { useWorkoutOverview } from "@/features/workout/data";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import { NoPlan, TodayHero } from "../workout/TodayHero";
import { BlockError, BlockSkeleton } from "./BlockState";

/**
 * "What's my workout today?" (MEMBER-APPLICATION §4 hero, WT-7): the same plan day the Workout tab
 * shows, or "No plan yet" when the gym hasn't assigned one. `photo` is rendered on the server by
 * the page, so the photo manifest stays out of the client bundle (C-63).
 */
export function WorkoutHero({ gymId, memberId, today, photo }: { gymId: GymId; memberId: MemberId; today: IsoDate; photo: React.ReactNode }) {
  const overview = useWorkoutOverview(gymId, memberId, today);
  if (overview.status === "loading") {
    return (
      <div role="status" aria-label="Loading today's workout" className="flex min-h-60 flex-col justify-end rounded-[1.25rem] bg-surface p-5">
        <BlockSkeleton lines={3} />
      </div>
    );
  }
  if (overview.status === "error") {
    return (
      <section className="rounded-[1.25rem] bg-surface p-5">
        <BlockError what="today's workout" onRetry={overview.retry} />
      </section>
    );
  }
  return overview.data ? <TodayHero overview={overview.data} photo={photo} /> : <NoPlan />;
}
