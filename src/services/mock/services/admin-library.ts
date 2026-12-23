// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
import { exerciseInput, templateInput, type LibraryService } from "@/services/contracts/admin-library";
import type { Exercise, WorkoutTemplate } from "@/types/domain/workouts";
import type { ExerciseId, TemplateExerciseId, WorkoutTemplateId } from "@/types/primitives";
import { fail } from "../rules/fail";
import { copy, type Runtime } from "../runtime/context";

export function createLibrary(rt: Runtime): LibraryService {
  return {
    async list(gym) {
      await rt.enter();
      const a = rt.actor(gym);
      rt.need(a, "exercises.manage");
      rt.need(a, "templates.manage");
      const d = rt.data();
      return copy({
        categories: d.workoutCategories.filter((c) => !c.gymId || c.gymId === gym),
        exercises: d.exercises.filter((e) => !e.gymId || e.gymId === gym).sort((a, b) => a.name.localeCompare(b.name)),
        plans: d.workoutTemplates.filter((t) => t.gymId === gym && !t.ownerMemberId && !t.archivedAt),
      });
    },
    async exercise(gym, input) {
      await rt.enter();
      rt.need(rt.actor(gym), "exercises.manage");
      const { id, ...data } = rt.parse(exerciseInput, input);
      return rt.write((d) => {
        rt.sameGym(d, gym);
        const current = d.exercises.find((e) => e.id === id);
        if (id && current?.gymId !== gym) fail("FORBIDDEN");
        if (!d.workoutCategories.some((c) => c.id === data.categoryId && (!c.gymId || c.gymId === gym))) fail("VALIDATION");
        const nextId = id ?? (rt.newId() as ExerciseId);
        const exercise: Exercise = {
          secondaryMuscles: [],
          imagePath: null,
          defaultSets: null,
          defaultRepsMin: null,
          defaultRepsMax: null,
          defaultRestSeconds: null,
          breathing: null,
          commonMistakes: [],
          ...current,
          ...data,
          id: nextId,
          gymId: gym,
          slug: current?.slug ?? "exercise-" + nextId,
        };
        if (current) Object.assign(current, exercise);
        else d.exercises.push(exercise);
        return copy(exercise);
      });
    },
    async template(gym, input) {
      await rt.enter();
      const actor = rt.actor(gym);
      rt.need(actor, "templates.manage");
      const { id, exercises, ...data } = rt.parse(templateInput, input);
      return rt.write((d) => {
        rt.sameGym(d, gym);
        const current = d.workoutTemplates.find((t) => t.id === id);
        if (id && (!current || current.ownerMemberId || current.gymId !== gym || current.archivedAt)) fail("FORBIDDEN");
        const plan: WorkoutTemplate = {
          ...data,
          id: id ?? (rt.newId() as WorkoutTemplateId),
          gymId: gym,
          createdBy: current?.createdBy ?? actor.user.id,
          ownerMemberId: null,
          archivedAt: null,
          exercises: exercises.map(({ exerciseId, targetSets, reps, seconds, restSeconds }, position) => {
            const source = d.exercises.find((e) => e.id === exerciseId && (!e.gymId || e.gymId === gym));
            if (!source || (!source.isPublished && data.isLibrary)) fail("VALIDATION");
            const timed = source.trackingType === "time" || source.trackingType === "distance_time";
            if (timed ? !seconds : !reps) fail("VALIDATION");
            return {
              id: rt.newId() as TemplateExerciseId,
              exerciseId,
              targetSets,
              position,
              restSeconds,
              targetRepsMin: timed ? null : reps,
              targetRepsMax: timed ? null : reps,
              targetSeconds: timed ? seconds : null,
              targetWeightKg: null,
              notes: null,
            };
          }),
        };
        if (current) Object.assign(current, plan);
        else d.workoutTemplates.push(plan);
        return copy(plan);
      });
    },
  };
}
