import type { QuestDefinition } from "@/types";

export const DAILY_QUESTS: QuestDefinition[] = [
  {
    id: "dq-complete-workout",
    title: "Daily Grind",
    description: "Complete your scheduled workout today.",
    period: "daily",
    target: 1,
    metric: "workouts-completed",
  },
  {
    id: "dq-exercises",
    title: "Rep Farmer",
    description: "Check off 5 exercises today.",
    period: "daily",
    target: 5,
    metric: "exercises-completed",
  },
  {
    id: "dq-xp",
    title: "Streak Fuel",
    description: "Earn 60 XP today.",
    period: "daily",
    target: 60,
    metric: "xp-earned",
  },
];

export const WEEKLY_MISSIONS: QuestDefinition[] = [
  {
    id: "wm-workouts",
    title: "Weekly Warrior",
    description: "Complete 4 workouts this week.",
    period: "weekly",
    target: 4,
    metric: "workouts-completed",
  },
  {
    id: "wm-cardio",
    title: "Cardio Crusher",
    description: "Log 90 minutes of cardio this week.",
    period: "weekly",
    target: 90,
    metric: "cardio-minutes",
  },
  {
    id: "wm-streak",
    title: "Consistency Quest",
    description: "Reach a 5-day training streak.",
    period: "weekly",
    target: 5,
    metric: "streak-days",
  },
];

export const ALL_QUESTS: QuestDefinition[] = [...DAILY_QUESTS, ...WEEKLY_MISSIONS];

export function getQuestById(id: string): QuestDefinition | undefined {
  return ALL_QUESTS.find((q) => q.id === id);
}
