import type { ScoringConfig, UserProfile, UserSettings, UserWorkspace } from "@/types";
import { DEFAULT_WEEKLY_TEMPLATE, buildWeekFromTemplate, createRestSession } from "@/data/templates";
import { addDays, toDateKey, weekStart } from "@/lib/date";
import { uid } from "@/lib/utils";

export const DEFAULT_SCORING: ScoringConfig = {
  exerciseXp: 5,
  workoutXp: 50,
  dailyGoalsXp: 25,
  dailyQuestXp: 25,
  weeklyMissionXp: 100,
  pointsPerXp: 1,
};

export const DEFAULT_SETTINGS: UserSettings = {
  scoring: { ...DEFAULT_SCORING },
  streakMilestones: [3, 7, 14, 30, 60, 100],
  showSampleData: true,
  soundEffects: true,
  theme: "midnight",
};

export function createDefaultProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    name: "Athlete",
    email: "",
    avatar: "A",
    heightCm: 178,
    weightKg: 80,
    age: 28,
    goalWeightKg: 75,
    units: "metric",
    ...overrides,
  };
}

/** Seed the current + next week from the default weekly split. */
function seedDefaultSchedule(startFromToday = false) {
  const sessions = [];
  const monday = weekStart(new Date());
  const startKey = startFromToday ? toDateKey(new Date()) : toDateKey(monday);
  const weeks = [0, 1];
  for (const w of weeks) {
    const weekMonday = addDays(monday, w * 7);
    const week = buildWeekFromTemplate(toDateKey(weekMonday), DEFAULT_WEEKLY_TEMPLATE);
    for (const s of week) {
      if (s.date < startKey && !startFromToday) continue;
      sessions.push(s);
    }
  }
  if (sessions.length === 0) {
    sessions.push(createRestSession(toDateKey(new Date())));
  }
  return sessions;
}

export function createDefaultWorkspace(
  profile: Partial<UserProfile> = {},
  isDemo = false
): UserWorkspace {
  return {
    profile: createDefaultProfile(profile),
    sessions: seedDefaultSchedule(),
    goals: [],
    weightLog: [],
    achievements: [],
    redemptions: [],
    questClaims: [],
    activity: [],
    settings: { ...DEFAULT_SETTINGS, scoring: { ...DEFAULT_SCORING } },
    customRewards: [],
    customExercises: [],
    createdAt: new Date().toISOString(),
    isDemo,
  };
}

// ---------------------------------------------------------------------------
// Demo / sample dataset — clearly flagged with isDemo and isSample so it can be
// removed in one action from Settings. Never mixed into real user accounts.
// ---------------------------------------------------------------------------
export const DEMO_EMAIL = "demo@fitquest.app";
export const DEMO_PASSWORD = "demo1234";

export function createSampleWorkspace(): UserWorkspace {
  const profile: UserProfile = createDefaultProfile({
    name: "Alex Carter",
    email: DEMO_EMAIL,
    avatar: "AC",
    heightCm: 180,
    weightKg: 82,
    age: 30,
    goalWeightKg: 76,
  });

  const workspace: UserWorkspace = {
    profile,
    sessions: [],
    goals: [],
    weightLog: [],
    achievements: [],
    redemptions: [],
    questClaims: [],
    activity: [],
    settings: { ...DEFAULT_SETTINGS, scoring: { ...DEFAULT_SCORING } },
    customRewards: [],
    customExercises: [],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 56).toISOString(),
    isDemo: true,
  };

  const today = new Date();
  const monday = weekStart(today);
  const scoring = workspace.settings.scoring;

  // Seed 8 weeks of history (weeks -7 .. 0).
  for (let w = -7; w <= 0; w++) {
    const weekMonday = addDays(monday, w * 7);
    const week = buildWeekFromTemplate(toDateKey(weekMonday), DEFAULT_WEEKLY_TEMPLATE, true);
    for (const session of week) {
      const isPast = session.date < toDateKey(today);
      const isToday = session.date === toDateKey(today);
      if (session.kind === "rest") {
        if (isPast) session.completed = true;
        workspace.sessions.push(session);
        continue;
      }
      if (isPast) {
        session.completed = true;
        session.completedAt = new Date(`${session.date}T18:30:00`).toISOString();
        session.durationMinutes = 55 + ((w + 7) % 3) * 7;
        session.exercises.forEach((pe, idx) => {
          pe.completed = true;
          pe.weight = 20 + idx * 7 + (7 + w) * 2;
        });
      } else if (isToday) {
        // Today: partially complete for a lively dashboard.
        session.exercises.forEach((pe, idx) => {
          if (idx < Math.ceil(session.exercises.length / 2)) pe.completed = true;
          pe.weight = 25 + idx * 5;
        });
      }
      workspace.sessions.push(session);

      if (isPast) {
        workspace.activity.push({
          id: uid("act"),
          type: "workout",
          dedupeKey: `session:${session.id}`,
          description: `Completed ${session.title}`,
          xp: scoring.workoutXp,
          points: scoring.workoutXp * scoring.pointsPerXp,
          date: session.date,
          at: session.completedAt!,
        });
        for (const pe of session.exercises) {
          workspace.activity.push({
            id: uid("act"),
            type: "exercise",
            dedupeKey: `exercise:${session.id}:${pe.id}`,
            description: `${pe.name} × ${pe.sets}`,
            xp: scoring.exerciseXp,
            points: scoring.exerciseXp * scoring.pointsPerXp,
            date: session.date,
            at: session.completedAt!,
          });
        }
      }
    }
  }

  // Weight log trending down over 8 weeks.
  const startWeight = 86;
  for (let i = 0; i < 8; i++) {
    const d = addDays(today, -(7 - i) * 7);
    workspace.weightLog.push({
      id: uid("wt"),
      date: toDateKey(d),
      weightKg: Math.round((startWeight - i * 0.6) * 10) / 10,
    });
  }

  workspace.goals = [
    {
      id: uid("goal"),
      type: "weekly-frequency",
      title: "Train 5× Per Week",
      description: "Complete at least five workouts every week.",
      target: 5,
      current: 3,
      unit: "workouts",
      createdAt: workspace.createdAt,
      completed: false,
    },
    {
      id: uid("goal"),
      type: "weight",
      title: "Reach 76 kg",
      description: "Lose weight steadily while keeping strength up.",
      target: 76,
      current: 82,
      unit: "kg",
      startValue: 86,
      createdAt: workspace.createdAt,
      completed: false,
    },
    {
      id: uid("goal"),
      type: "strength",
      title: "Bench Press 100 kg",
      description: "Build up to a 100 kg barbell bench press for 5 reps.",
      target: 100,
      current: 80,
      unit: "kg",
      createdAt: workspace.createdAt,
      completed: false,
    },
    {
      id: uid("goal"),
      type: "cardio-distance",
      title: "Run 40 km This Month",
      description: "Accumulate 40 km of running or rowing this month.",
      target: 40,
      current: 22,
      unit: "km",
      createdAt: workspace.createdAt,
      completed: false,
    },
  ];

  workspace.redemptions = [
    {
      id: uid("rd"),
      rewardId: "rw-movie",
      rewardName: "Movie Night",
      cost: 100,
      redeemedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 9).toISOString(),
    },
  ];

  return workspace;
}
