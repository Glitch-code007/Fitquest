"use client";

import * as React from "react";
import { TrendingUp, Weight, Trophy, Flame, Timer, Layers, Dumbbell, Plus } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import { computeStats } from "@/lib/gamification";
import { addDays, todayKey, toDateKey } from "@/lib/date";
import { formatCompact, clamp, cn } from "@/lib/utils";
import { getExerciseById } from "@/data/exercises";
import { ACHIEVEMENTS } from "@/data/achievements";
import { PageHeader, StatCard, XpBar } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

const RANGES = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 84, label: "12w" },
];

const chartTooltip = {
  contentStyle: {
    background: "hsl(0 0% 7%)",
    border: "1px solid hsl(0 0% 17%)",
    borderRadius: 10,
    fontSize: 12,
  },
  labelStyle: { color: "#fff" },
  cursor: { stroke: "rgba(255,255,255,0.2)", strokeWidth: 1 },
};

export default function ProgressPage() {
  const ws = useCurrentWorkspace();
  const addWeight = useFitQuest((s) => s.addWeight);
  const [rangeDays, setRangeDays] = React.useState(30);
  const [weightInput, setWeightInput] = React.useState("");

  const daily = React.useMemo(() => {
    const rows: { key: string; label: string; xp: number; volume: number; workouts: number }[] = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const date = addDays(new Date(), -i);
      const key = toDateKey(date);
      const daySessions = (ws?.sessions ?? []).filter((s) => s.date === key);
      const completed = daySessions.filter((s) => s.completed && s.kind === "workout");
      let volume = 0;
      for (const s of completed) {
        for (const pe of s.exercises) {
          if (pe.completed) volume += (pe.sets || 0) * (pe.reps || 0) * (pe.weight || 0);
        }
      }
      const xp = (ws?.activity ?? []).filter((a) => a.date === key).reduce((sum, a) => sum + a.xp, 0);
      rows.push({ key, label: `${date.getDate()}/${date.getMonth() + 1}`, xp, volume, workouts: completed.length });
    }
    return rows;
  }, [ws?.sessions, ws?.activity, rangeDays]);

  const muscleData = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const s of ws?.sessions ?? []) {
      if (!s.completed || s.kind !== "workout") continue;
      for (const pe of s.exercises) {
        if (!pe.completed) continue;
        const vol = (pe.sets || 0) * (pe.reps || 0) * (pe.weight || 0);
        const ex = getExerciseById(pe.exerciseId);
        ex?.muscleGroups.forEach((m) => map.set(m, (map.get(m) ?? 0) + vol));
      }
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [ws?.sessions]);

  if (!ws) return null;
  const stats = computeStats(ws);
  const today = todayKey();

  const weightData = [...ws.weightLog]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((w) => ({ label: w.date.slice(5), weight: w.weightKg }));

  const goalWeight = ws.profile.goalWeightKg;

  function submitWeight(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(weightInput);
    if (!Number.isFinite(n) || n <= 0) {
      toast.error("Enter a valid weight.");
      return;
    }
    addWeight(n, today);
    setWeightInput("");
    toast.success(`Logged ${n} kg`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress & Statistics"
        description="Every rep, set and workout feeds these numbers. Here's how you're trending."
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total XP" value={formatCompact(stats.totalXp)} icon={TrendingUp} hint={`Level ${stats.level} · ${stats.levelProgress.title}`} />
        <StatCard label="Current streak" value={`${stats.currentStreak}d`} icon={Flame} hint={`Best: ${stats.longestStreak} days`} />
        <StatCard label="Workouts" value={stats.completedWorkouts} icon={Dumbbell} hint={`${stats.workoutsThisWeek} this week`} />
        <StatCard label="Total sets" value={formatCompact(stats.totalSets)} icon={Layers} />
        <StatCard label="Volume" value={`${formatCompact(stats.totalVolumeKg)} kg`} icon={Weight} />
        <StatCard label="Time trained" value={`${stats.totalMinutes}m`} icon={Timer} hint={`${stats.cardioMinutes}m cardio`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* XP chart */}
        <Card className="panel lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">XP Earned</CardTitle>
            <div className="inline-flex rounded-lg border border-border p-1">
              {RANGES.map((r) => (
                <button
                  key={r.days}
                  onClick={() => setRangeDays(r.days)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    rangeDays === r.days ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="xpFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={20} />
                  <YAxis tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} width={36} />
                  <Tooltip {...chartTooltip} formatter={(v: number) => [`${v} XP`, "XP"]} />
                  <Area type="monotone" dataKey="xp" stroke="#ffffff" strokeWidth={2} fill="url(#xpFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Body weight */}
        <Card className="panel">
          <CardHeader>
            <CardTitle className="font-display text-lg">Body Weight</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={submitWeight} className="flex gap-2">
              <Input
                type="number"
                step="0.1"
                min={0}
                placeholder="Log today (kg)"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
              />
              <Button type="submit" size="icon" aria-label="Log weight">
                <Plus className="h-4 w-4" />
              </Button>
            </form>
            <div className="h-48 w-full">
              {weightData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weightData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="label" tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis domain={["auto", "auto"]} tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} width={32} />
                    <Tooltip {...chartTooltip} formatter={(v: number) => [`${v} kg`, "Weight"]} />
                    <ReferenceLine y={goalWeight} stroke="rgba(255,255,255,0.4)" strokeDasharray="4 4" label={{ value: "Goal", fill: "hsl(0 0% 58%)", fontSize: 10, position: "insideTopRight" }} />
                    <Line type="monotone" dataKey="weight" stroke="#ffffff" strokeWidth={2} dot={{ r: 2.5 }} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">Log your weight to see the trend.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Volume */}
        <Card className="panel">
          <CardHeader>
            <CardTitle className="font-display text-lg">Volume by day</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={20} />
                  <YAxis tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => formatCompact(v)} />
                  <Tooltip {...chartTooltip} formatter={(v: number) => [`${v} kg`, "Volume"]} />
                  <Bar dataKey="volume" fill="#ffffff" fillOpacity={0.55} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Muscle distribution */}
        <Card className="panel">
          <CardHeader>
            <CardTitle className="font-display text-lg">Muscle focus</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              {muscleData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={muscleData} layout="vertical" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis type="number" tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatCompact(v)} />
                    <YAxis type="category" dataKey="name" width={92} tick={{ fill: "hsl(0 0% 58%)", fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip {...chartTooltip} formatter={(v: number) => [`${v} kg`, "Volume"]} />
                    <Bar dataKey="value" radius={[3, 3, 3, 3]}>
                      {muscleData.map((_, i) => (
                        <Cell key={i} fill="#ffffff" fillOpacity={0.7 - i * 0.06} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">Complete workouts to build muscle data.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Achievements */}
      <Card className="panel">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="font-display text-lg">Achievements</CardTitle>
          <span className="text-sm tabular-nums text-muted-foreground">
            {ws.achievements.length}/{ACHIEVEMENTS.length} unlocked
          </span>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVEMENTS.map((def) => {
              const state = ws.achievements.find((a) => a.id === def.id);
              const unlocked = !!state;
              const p = def.progress(stats);
              const pct = p.target > 0 ? clamp(Math.round((p.current / p.target) * 100), 0, 100) : 0;
              const Icon = getAchievementIcon(def.icon);
              return (
                <div
                  key={def.id}
                  className={cn(
                    "flex gap-3 rounded-lg border p-4",
                    unlocked ? "border-white/30 bg-white/5" : "border-border bg-white/[0.02] opacity-90"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-lg border",
                      unlocked ? "border-white/40 bg-white text-black" : "border-border bg-white/5 text-muted-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{def.name}</p>
                      {unlocked ? (
                        <Trophy className="h-4 w-4 shrink-0" />
                      ) : (
                        <span className="text-xs tabular-nums text-muted-foreground">{pct}%</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{def.description}</p>
                    <p className="mt-1 text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                      {def.tier} · +{def.xpReward} XP
                    </p>
                    {!unlocked ? (
                      <XpBar className="mt-2" value={pct} max={100} />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Swords: Trophy,
  Flame,
  Medal: Trophy,
  Cog: TrendingUp,
  CalendarCheck: Trophy,
  Shield: Trophy,
  Layers,
  Dumbbell,
  Target: TrendingUp,
  HeartPulse: Timer,
  CheckCheck: Trophy,
  Gift: Trophy,
  Star: Trophy,
  Crown: Trophy,
};

function getAchievementIcon(icon: string): React.ComponentType<{ className?: string }> {
  return ICON_MAP[icon] ?? Trophy;
}
