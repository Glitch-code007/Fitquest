import type { UserWorkspace, WorkoutSession } from "@/types";
import { getExerciseById } from "@/data/exercises";
import { addDays, differenceInCalendarDays, fromDateKey, toDateKey, todayKey, weekKey } from "@/lib/date";

// ---------------------------------------------------------------------------
// Level curve
// XP required to advance FROM `level` to `level + 1`.
// Level 1 -> 2 needs 100 XP, level 2 -> 3 needs 150 XP, and so on.
// ---------------------------------------------------------------------------
export const BASE_LEVEL_XP = 100;
export const LEVEL_XP_STEP = 50;

export function xpForLevel(level: number): number {
  return BASE_LEVEL_XP + (level - 1) * LEVEL_XP_STEP;
}

export function cumulativeXpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpForLevel(l);
  return total;
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  xpTotalForLevel: number;
  pct: number;
  title: string;
}

export const LEVEL_TITLES = [
  "Rookie",
  "Trainee",
  "Athlete",
  "Contender",
  "Warrior",
  "Gladiator",
  "Champion",
  "Hero",
  "Titan",
  "Immortal",
  "Mythic",
];

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)] ?? "Mythic";
}

export function getLevelProgress(totalXp: number): LevelProgress {
  const xp = Math.max(0, totalXp);
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level++;
    if (level > 999) break;
  }
  const xpForNext = xpForLevel(level);
  return {
    level,
    xpIntoLevel: remaining,
    xpForNext,
    xpTotalForLevel: cumulativeXpForLevel(level),
    pct: Math.min(100, Math.round((remaining / xpForNext) * 100)),
    title: levelTitle(level),
  };
}

export function totalXpFromActivity(workspace: UserWorkspace): number {
  return workspace.activity.reduce((sum, a) => sum + a.xp, 0);
}

// ---------------------------------------------------------------------------
// Streaks
// ---------------------------------------------------------------------------
export interface StreakResult {
  current: number;
  longest: number;
}

/**
 * Current streak counts consecutive days with a completed workout, ending today
 * or yesterday (so an unfinished today does not break an active streak).
 */
export function computeStreak(completedDates: string[], today: string = todayKey()): StreakResult {
  const unique = Array.from(new Set(completedDates)).sort();
  if (unique.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    const diff = differenceInCalendarDays(fromDateKey(unique[i]), fromDateKey(unique[i - 1]));
    if (diff === 1) {
      run++;
      longest = Math.max(longest, run);
    } else if (diff > 1) {
      run = 1;
    }
  }

  // current streak
  const set = new Set(unique);
  let cursor = today;
  if (!set.has(cursor)) {
    const yesterday = toDateKey(addDays(fromDateKey(today), -1));
    if (set.has(yesterday)) cursor = yesterday;
    else return { current: 0, longest };
  }

  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = toDateKey(addDays(fromDateKey(cursor), -1));
  }

  return { current, longest: Math.max(longest, current) };
}

// ---------------------------------------------------------------------------
// Aggregate stats snapshot — consumed by achievements + quests
// ---------------------------------------------------------------------------
export interface GamificationStats {
  totalXp: number;
  level: number;
  levelProgress: LevelProgress;
  pointsEarned: number;
  pointsSpent: number;
  pointsBalance: number;
  completedWorkouts: number;
  completedExercises: number;
  totalSets: number;
  totalVolumeKg: number;
  currentStreak: number;
  longestStreak: number;
  workoutsThisWeek: number;
  workoutsThisMonth: number;
  activeDays: number;
  cardioMinutes: number;
  totalMinutes: number;
  perfectDays: number;
  redemptionCount: number;
  distinctMuscleGroups: number;
  weightEntries: number;
  achievementsUnlocked: number;
  restDays: number;
}

export function computeStats(workspace: UserWorkspace, today: string = todayKey()): GamificationStats {
  const sessions = workspace.sessions;
  const completed = sessions.filter((s) => s.completed && s.kind === "workout");
  const completedDates = completed.map((s) => s.date);
  const streak = computeStreak(completedDates, today);

  let completedExercises = 0;
  let totalSets = 0;
  let totalVolumeKg = 0;
  let cardioMinutes = 0;
  const muscleGroups = new Set<string>();

  for (const session of completed) {
    for (const pe of session.exercises) {
      if (!pe.completed) continue;
      completedExercises++;
      totalSets += pe.sets || 0;
      totalVolumeKg += (pe.sets || 0) * (pe.reps || 0) * (pe.weight || 0);
      const ex = getExerciseById(pe.exerciseId);
      if (ex) {
        ex.muscleGroups.forEach((m) => muscleGroups.add(m));
        if (ex.isTimed && (ex.category === "Cardio" || ex.category === "HIIT")) {
          cardioMinutes += ((pe.sets || 0) * (pe.reps || 0)) / 60;
        }
      }
    }
  }

  const currentWeek = weekKey(today);
  const currentMonth = today.slice(0, 7);
  const workoutsThisWeek = completed.filter((s) => weekKey(s.date) === currentWeek).length;
  const workoutsThisMonth = completed.filter((s) => s.date.slice(0, 7) === currentMonth).length;

  const activeDays = new Set(completedDates).size;

  const totalMinutes = completed.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

  // Perfect days: completed workout AND every planned exercise checked off.
  const perfectDays = completed.filter(
    (s) => s.exercises.length > 0 && s.exercises.every((e) => e.completed)
  ).length;

  const restDays = sessions.filter((s) => s.kind === "rest" && s.completed).length;

  const pointsEarned = workspace.activity.reduce((sum, a) => sum + a.points, 0);
  const pointsSpent = workspace.redemptions.reduce((sum, r) => sum + r.cost, 0);
  const totalXp = workspace.activity.reduce((sum, a) => sum + a.xp, 0);

  return {
    totalXp,
    level: getLevelProgress(totalXp).level,
    levelProgress: getLevelProgress(totalXp),
    pointsEarned,
    pointsSpent,
    pointsBalance: pointsEarned - pointsSpent,
    completedWorkouts: completed.length,
    completedExercises,
    totalSets,
    totalVolumeKg,
    currentStreak: streak.current,
    longestStreak: streak.longest,
    workoutsThisWeek,
    workoutsThisMonth,
    activeDays,
    cardioMinutes: Math.round(cardioMinutes),
    totalMinutes,
    perfectDays,
    redemptionCount: workspace.redemptions.length,
    distinctMuscleGroups: muscleGroups.size,
    weightEntries: workspace.weightLog.length,
    achievementsUnlocked: workspace.achievements.length,
    restDays,
  };
}

/** Percentage of the day's planned exercises that are complete. */
export function sessionProgress(session: WorkoutSession): number {
  if (session.kind === "rest") return session.completed ? 100 : 0;
  if (session.exercises.length === 0) return 0;
  const done = session.exercises.filter((e) => e.completed).length;
  return Math.round((done / session.exercises.length) * 100);
}
