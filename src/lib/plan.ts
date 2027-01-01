import type { PlannedExercise, WorkoutSession } from "@/types";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfYear,
  parseISO,
  startOfMonth,
  startOfYear,
  toDateKey,
} from "@/lib/date";
import { uid } from "@/lib/utils";
import { getExerciseById } from "@/data/exercises";

export type RepeatRange = "month" | "year";

export const BASIC_WARMUP_EXERCISE_IDS = [
  "ex-basic-warmup",
  "ex-arm-circles",
  "ex-thoracic-rotation",
  "ex-hip-flexor-stretch",
] as const;

export function createBasicWarmupExercises(): PlannedExercise[] {
  return BASIC_WARMUP_EXERCISE_IDS.flatMap((id) => {
    const exercise = getExerciseById(id);
    if (!exercise) return [];
    return [
      {
        id: uid("pe"),
        exerciseId: exercise.id,
        name: exercise.name,
        sets: exercise.defaultSets,
        reps: exercise.defaultReps,
        weight: 0,
        restSeconds: 60,
        completed: false,
        notes: "Basic warmup",
      },
    ];
  });
}

export function getWeekDateKeys(mondayKey: string): string[] {
  const start = parseISO(mondayKey);
  return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(start, i)));
}

export function getWeekPattern(
  sessions: WorkoutSession[],
  mondayKey: string
): (WorkoutSession | null)[] {
  return getWeekDateKeys(mondayKey).map((key) => {
    const onDay = sessions.filter((session) => session.date === key);
    return onDay.find((session) => session.kind === "workout") ?? onDay[0] ?? null;
  });
}

export function getRepeatDates(range: RepeatRange, startDate: string): string[] {
  const base = parseISO(startDate);
  const from = range === "month" ? startOfMonth(base) : startOfYear(base);
  const to = range === "month" ? endOfMonth(base) : endOfYear(base);
  return eachDayOfInterval({ start: from, end: to }).map(toDateKey);
}

export function cloneSessionForDate(session: WorkoutSession, date: string): WorkoutSession {
  return {
    ...session,
    id: uid("ws"),
    date,
    completed: false,
    completedAt: undefined,
    isSample: false,
    exercises: session.exercises.map((exercise) => ({
      ...exercise,
      id: uid("pe"),
      completed: false,
    })),
  };
}
