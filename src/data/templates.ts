import type { WorkoutSession, PlannedExercise } from "@/types";
import { getExerciseById } from "@/data/exercises";
import { uid } from "@/lib/utils";
import { toDateKey } from "@/lib/date";

export interface TemplateDay {
  title: string;
  focus: string;
  kind: "workout" | "rest";
  exerciseIds: string[];
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description: string;
  daysPerWeek: number;
  days: TemplateDay[];
}

/** Muscle-group default exercise sets used by the default weekly split. */
export const FOCUS_EXERCISES: Record<string, string[]> = {
  Chest: ["ex-barbell-bench", "ex-incline-dumbbell", "ex-cable-fly", "ex-pushup"],
  Biceps: ["ex-barbell-curl", "ex-db-curl", "ex-hammer-curl", "ex-cable-curl"],
  Shoulders: ["ex-ohp", "ex-lateral-raise", "ex-front-raise", "ex-rear-delt-fly"],
  Triceps: ["ex-close-grip-bench", "ex-tricep-pushdown", "ex-overhead-tricep-ext", "ex-skullcrusher"],
  Back: ["ex-pullup", "ex-lat-pulldown", "ex-barbell-row", "ex-seated-row"],
  Legs: ["ex-back-squat", "ex-leg-press", "ex-romanian-deadlift", "ex-calf-raise"],
  "Rest and Recovery": [],
};

export const DEFAULT_WEEKLY_TEMPLATE: TemplateDay[] = [
  { title: "Chest Day", focus: "Chest", kind: "workout", exerciseIds: FOCUS_EXERCISES.Chest },
  { title: "Biceps Day", focus: "Biceps", kind: "workout", exerciseIds: FOCUS_EXERCISES.Biceps },
  { title: "Shoulders Day", focus: "Shoulders", kind: "workout", exerciseIds: FOCUS_EXERCISES.Shoulders },
  { title: "Triceps Day", focus: "Triceps", kind: "workout", exerciseIds: FOCUS_EXERCISES.Triceps },
  { title: "Back Day", focus: "Back", kind: "workout", exerciseIds: FOCUS_EXERCISES.Back },
  { title: "Legs Day", focus: "Legs", kind: "workout", exerciseIds: FOCUS_EXERCISES.Legs },
  { title: "Rest & Recovery", focus: "Rest and Recovery", kind: "rest", exerciseIds: [] },
];

export const WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: "tpl-default-split",
    name: "Bodybuilder Split",
    description: "Six training days hitting one muscle group a day, with Sunday as rest.",
    daysPerWeek: 6,
    days: DEFAULT_WEEKLY_TEMPLATE,
  },
  {
    id: "tpl-ppl",
    name: "Push / Pull / Legs",
    description: "A classic 6-day PPL rotating pushing, pulling and leg sessions.",
    daysPerWeek: 6,
    days: [
      { title: "Push A", focus: "Chest", kind: "workout", exerciseIds: ["ex-barbell-bench", "ex-ohp", "ex-incline-dumbbell", "ex-tricep-pushdown", "ex-lateral-raise"] },
      { title: "Pull A", focus: "Back", kind: "workout", exerciseIds: ["ex-deadlift", "ex-pullup", "ex-barbell-row", "ex-face-pull", "ex-barbell-curl"] },
      { title: "Legs A", focus: "Legs", kind: "workout", exerciseIds: ["ex-back-squat", "ex-romanian-deadlift", "ex-leg-press", "ex-calf-raise", "ex-plank"] },
      { title: "Push B", focus: "Chest", kind: "workout", exerciseIds: ["ex-incline-dumbbell", "ex-db-shoulder-press", "ex-cable-fly", "ex-overhead-tricep-ext", "ex-rear-delt-fly"] },
      { title: "Pull B", focus: "Back", kind: "workout", exerciseIds: ["ex-lat-pulldown", "ex-seated-row", "ex-single-arm-row", "ex-hammer-curl", "ex-face-pull"] },
      { title: "Legs B", focus: "Legs", kind: "workout", exerciseIds: ["ex-front-squat", "ex-walking-lunge", "ex-leg-curl", "ex-leg-extension", "ex-calf-raise"] },
    ],
  },
  {
    id: "tpl-upper-lower",
    name: "Upper / Lower",
    description: "Alternate upper and lower body sessions — great for 4 training days.",
    daysPerWeek: 4,
    days: [
      { title: "Upper A", focus: "Full Body", kind: "workout", exerciseIds: ["ex-barbell-bench", "ex-barbell-row", "ex-ohp", "ex-lat-pulldown", "ex-barbell-curl", "ex-tricep-pushdown"] },
      { title: "Lower A", focus: "Legs", kind: "workout", exerciseIds: ["ex-back-squat", "ex-romanian-deadlift", "ex-leg-press", "ex-calf-raise", "ex-plank"] },
      { title: "Upper B", focus: "Full Body", kind: "workout", exerciseIds: ["ex-incline-dumbbell", "ex-pullup", "ex-lateral-raise", "ex-seated-row", "ex-hammer-curl", "ex-bench-dip"] },
      { title: "Lower B", focus: "Legs", kind: "workout", exerciseIds: ["ex-front-squat", "ex-hip-thrust", "ex-leg-curl", "ex-leg-extension", "ex-calf-raise"] },
    ],
  },
  {
    id: "tpl-full-body",
    name: "Full Body",
    description: "Three full-body sessions a week hitting every major muscle group.",
    daysPerWeek: 3,
    days: [
      { title: "Full Body A", focus: "Full Body", kind: "workout", exerciseIds: ["ex-back-squat", "ex-barbell-bench", "ex-barbell-row", "ex-ohp", "ex-plank"] },
      { title: "Full Body B", focus: "Full Body", kind: "workout", exerciseIds: ["ex-deadlift", "ex-pushup", "ex-lat-pulldown", "ex-lateral-raise", "ex-bicycle-crunch"] },
      { title: "Full Body C", focus: "Full Body", kind: "workout", exerciseIds: ["ex-goblet-squat", "ex-incline-dumbbell", "ex-seated-row", "ex-db-shoulder-press", "ex-hanging-leg-raise"] },
    ],
  },
  {
    id: "tpl-custom",
    name: "Custom Split",
    description: "Start from scratch and build your own plan day by day.",
    daysPerWeek: 7,
    days: DEFAULT_WEEKLY_TEMPLATE.map((d) => ({ ...d, title: "Custom Session", exerciseIds: [] })),
  },
];

export function getTemplateById(id: string): WorkoutTemplate | undefined {
  return WORKOUT_TEMPLATES.find((t) => t.id === id);
}

function buildExercises(exerciseIds: string[]): PlannedExercise[] {
  return exerciseIds
    .map((id) => getExerciseById(id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .map((ex) => ({
      id: uid("pe"),
      exerciseId: ex.id,
      name: ex.name,
      sets: ex.defaultSets,
      reps: ex.defaultReps,
      weight: 0,
      restSeconds: 60,
      completed: false,
    }));
}

export function createSession(
  dateKey: string,
  day: TemplateDay,
  isSample = false
): WorkoutSession {
  return {
    id: uid("ws"),
    date: dateKey,
    title: day.title,
    kind: day.kind,
    focus: day.focus,
    exercises: buildExercises(day.exerciseIds),
    completed: false,
    isSample,
  };
}

export { buildExercises };

/** Build a rest session. */
export function createRestSession(dateKey: string, isSample = false): WorkoutSession {
  return {
    id: uid("ws"),
    date: dateKey,
    title: "Rest & Recovery",
    kind: "rest",
    focus: "Rest and Recovery",
    exercises: [],
    completed: false,
    isSample,
  };
}

/** Seed a full week of sessions starting from Monday of the given date. */
export function buildWeekFromTemplate(
  mondayKey: string,
  template: TemplateDay[],
  isSample = false
): WorkoutSession[] {
  const start = new Date(mondayKey);
  return template.map((day, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return createSession(toDateKey(d), day, isSample);
  });
}
