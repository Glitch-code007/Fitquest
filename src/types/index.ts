import type { ThemeId } from "@/lib/themes";

export type MuscleGroup =
  | "Chest"
  | "Back"
  | "Lats"
  | "Shoulders"
  | "Biceps"
  | "Triceps"
  | "Forearms"
  | "Quadriceps"
  | "Hamstrings"
  | "Glutes"
  | "Calves"
  | "Core"
  | "Full Body"
  | "Cardio";

export type Equipment =
  | "Barbell"
  | "Dumbbell"
  | "Machine"
  | "Cable"
  | "Bodyweight"
  | "Kettlebell"
  | "Resistance Band"
  | "Cardio Machine"
  | "None";

export type Difficulty = "Beginner" | "Intermediate" | "Advanced";

export type ExerciseCategory =
  | "Strength"
  | "Cardio"
  | "HIIT"
  | "Flexibility"
  | "Core"
  | "Full Body";

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  muscleGroups: MuscleGroup[];
  equipment: Equipment;
  difficulty: Difficulty;
  instructions: string[];
  tips?: string;
  defaultSets: number;
  defaultReps: number;
  /** For time-based movements (cardio / HIIT / flexibility) the rep count is a duration in seconds. */
  isTimed?: boolean;
  isCustom?: boolean;
  updatedAt?: string;
}

/** A single exercise slot inside a planned workout. */
export interface PlannedExercise {
  id: string;
  exerciseId: string;
  name: string;
  sets: number;
  reps: number;
  weight: number;
  restSeconds: number;
  completed: boolean;
  notes?: string;
  updatedAt?: string;
}

export type SessionKind = "workout" | "rest";

export interface WorkoutSession {
  id: string;
  /** ISO date, yyyy-MM-dd */
  date: string;
  title: string;
  kind: SessionKind;
  focus: string;
  exercises: PlannedExercise[];
  completed: boolean;
  completedAt?: string;
  durationMinutes?: number;
  notes?: string;
  /** true when the record originates from the bundled demonstration dataset */
  isSample?: boolean;
  updatedAt?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  heightCm: number;
  weightKg: number;
  age: number;
  goalWeightKg: number;
  units: "metric" | "imperial";
  updatedAt?: string;
}

export type GoalType =
  | "weekly-frequency"
  | "strength"
  | "weight"
  | "cardio-duration"
  | "cardio-distance"
  | "consistency"
  | "custom";

export interface Goal {
  id: string;
  type: GoalType;
  title: string;
  description: string;
  target: number;
  current: number;
  unit: string;
  deadline?: string;
  /** For weight goals */
  startValue?: number;
  createdAt: string;
  completed: boolean;
  updatedAt?: string;
}

export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
  updatedAt?: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: "bronze" | "silver" | "gold" | "legendary";
  /** XP bonus granted once when unlocked */
  xpReward: number;
  pointsReward: number;
}

export interface AchievementState {
  id: string;
  unlockedAt: string;
}

export interface Reward {
  id: string;
  name: string;
  description: string;
  cost: number;
  category: "rest" | "food" | "gear" | "experience" | "custom";
  icon: string;
  isCustom?: boolean;
  updatedAt?: string;
}

export interface Redemption {
  id: string;
  rewardId: string;
  rewardName: string;
  cost: number;
  redeemedAt: string;
}

export type QuestPeriod = "daily" | "weekly";

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  period: QuestPeriod;
  target: number;
  metric:
    | "exercises-completed"
    | "workouts-completed"
    | "xp-earned"
    | "cardio-minutes"
    | "streak-days"
    | "points-spent";
}

export interface QuestClaim {
  /** quest id */
  id: string;
  /** the bucket the claim applies to (date key for daily, week key for weekly) */
  periodKey: string;
  claimedAt: string;
}

export interface ScoringConfig {
  exerciseXp: number;
  workoutXp: number;
  dailyGoalsXp: number;
  dailyQuestXp: number;
  weeklyMissionXp: number;
  pointsPerXp: number;
}

export interface UserSettings {
  scoring: ScoringConfig;
  streakMilestones: number[];
  showSampleData: boolean;
  soundEffects: boolean;
  theme: ThemeId;
  updatedAt?: string;
}

export type ActivityType =
  | "exercise"
  | "workout"
  | "daily-goals"
  | "weekly-mission"
  | "achievement"
  | "quest"
  | "redeem"
  | "manual";

export interface ActivityEntry {
  id: string;
  type: ActivityType;
  /** Deterministic key used to prevent duplicate awards for the same activity. */
  dedupeKey: string;
  description: string;
  xp: number;
  points: number;
  date: string;
  at: string;
}

/** All data that belongs to a single account. */
export interface UserWorkspace {
  profile: UserProfile;
  sessions: WorkoutSession[];
  goals: Goal[];
  weightLog: WeightEntry[];
  achievements: AchievementState[];
  redemptions: Redemption[];
  questClaims: QuestClaim[];
  activity: ActivityEntry[];
  settings: UserSettings;
  /** Custom rewards created by the user in the reward shop. */
  customRewards: Reward[];
  /** Exercises created by the user in the exercise library. */
  customExercises: Exercise[];
  createdAt: string;
  isDemo?: boolean;
}

export interface LocalUser {
  id: string;
  email: string;
  name: string;
  /** A salted hash. Never store plaintext. */
  passwordHash: string;
  salt: string;
  createdAt: string;
  isDemo?: boolean;
  provider?: "password" | "google";
}

export type PlanView = "month" | "year";
