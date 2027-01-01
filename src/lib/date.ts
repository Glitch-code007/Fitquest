import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";

/** yyyy-MM-dd */
export function toDateKey(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "yyyy-MM-dd");
}

export function fromDateKey(key: string): Date {
  return startOfDay(parseISO(key));
}

export function todayKey(): string {
  return toDateKey(new Date());
}

/** ISO week key, e.g. 2026-W42 — stable buckets for weekly quests. */
export function weekKey(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  const thursday = addDays(d, 3 - ((d.getDay() + 6) % 7));
  const year = thursday.getFullYear();
  const firstThursday = new Date(year, 0, 4);
  const week =
    1 +
    Math.round(
      (differenceInCalendarDays(thursday, firstThursday) - 3 + ((firstThursday.getDay() + 6) % 7)) / 7
    );
  return `${year}-W${week.toString().padStart(2, "0")}`;
}

export function monthKey(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "yyyy-MM");
}

/** Monday-based week start. */
export function weekStart(date: Date | string = new Date()): Date {
  const d = typeof date === "string" ? parseISO(date) : date;
  return startOfWeek(d, { weekStartsOn: 1 });
}

export function weekDays(date: Date | string = new Date()): Date[] {
  const start = weekStart(date);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i));
}

export function monthGrid(date: Date | string = new Date()): Date[] {
  const d = typeof date === "string" ? parseISO(date) : date;
  const start = startOfWeek(startOfMonth(d), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(d), { weekStartsOn: 1 });
  return eachDayOfInterval({ start, end });
}

export function yearMonths(year: number): Date[] {
  return Array.from({ length: 12 }, (_, i) => new Date(year, i, 1));
}

export {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfYear,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const DEFAULT_WEEKLY_SPLIT: Record<number, string> = {
  1: "Chest",
  2: "Biceps",
  3: "Shoulders",
  4: "Triceps",
  5: "Back",
  6: "Legs",
  0: "Rest and Recovery",
};

export function relativeLabel(dateKey: string): string {
  const diff = differenceInCalendarDays(fromDateKey(dateKey), startOfDay(new Date()));
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return `In ${diff} days`;
  if (diff < -1 && diff > -7) return `${Math.abs(diff)} days ago`;
  return format(fromDateKey(dateKey), "MMM d");
}
