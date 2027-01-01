"use client";

import * as React from "react";
import Link from "next/link";
import {
  Flame,
  Coins,
  Dumbbell,
  Trophy,
  ArrowRight,
  Check,
  Circle,
  CalendarDays,
  Target as TargetIcon,
  Timer,
  Weight,
} from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useCurrentWorkspace, useFitQuest, questMetricValue } from "@/store/useFitQuest";
import { computeStats, sessionProgress } from "@/lib/gamification";
import { formatCompact } from "@/lib/utils";
import { toDateKey, todayKey, weekDays } from "@/lib/date";
import { DAILY_QUESTS } from "@/data/quests";
import { ACHIEVEMENTS, getAchievementById } from "@/data/achievements";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, StatCard, XpBar, ProgressRing, EmptyState, Chip } from "@/components/common";
import { cn } from "@/lib/utils";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const ws = useCurrentWorkspace();
  const toggleExercise = useFitQuest((s) => s.toggleExercise);
  const toggleWorkoutComplete = useFitQuest((s) => s.toggleWorkoutComplete);

  if (!ws) return null;

  const stats = computeStats(ws);
  const { level, title, xpIntoLevel, xpForNext, pct } = stats.levelProgress;
  const today = todayKey();

  const todaysSessions = ws.sessions
    .filter((s) => s.date === today)
    .sort((a) => (a.kind === "workout" ? -1 : 1));
  const todaySession = todaysSessions[0];

  const week = weekDays(new Date());
  const weeklyXp = week.map((d) => {
    const key = toDateKey(d);
    const xp = ws.activity.filter((a) => a.date === key).reduce((sum, a) => sum + a.xp, 0);
    return { day: key.slice(8), label: d.toLocaleDateString(undefined, { weekday: "short" }), xp };
  });
  const maxXp = Math.max(1, ...weeklyXp.map((w) => w.xp));

  const unlocked = new Set(ws.achievements.map((a) => a.id));
  const nextAchievements = ACHIEVEMENTS.filter((a) => !unlocked.has(a.id))
    .map((a) => {
      const p = a.progress(stats);
      return { def: a, pct: p.target > 0 ? Math.round((p.current / p.target) * 100) : 0 };
    })
    .filter((a) => a.pct > 0)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);
  const recentAchievements = [...ws.achievements]
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt))
    .slice(0, 1)
    .map((a) => getAchievementById(a.id))
    .filter(Boolean);

  const activeGoals = ws.goals.filter((g) => !g.completed).slice(0, 3);
  const dailyQuests = DAILY_QUESTS.slice(0, 3).map((q) => ({
    quest: q,
    value: questMetricValue(ws, q.metric, q.period),
    claimed: ws.questClaims.some((c) => c.id === q.id && c.periodKey === today),
  }));

  const recentActivity = [...ws.activity].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);

  return (
    <div className="space-y-6 rounded-2xl bg-gradient-to-br from-foreground/[0.035] via-transparent to-foreground/[0.02] p-3 sm:p-5">
      <PageHeader
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        title={`${greeting()}, ${ws.profile.name.split(" ")[0]}`}
        description="Here's your quest board for today. Complete workouts, earn XP and keep the streak alive."
        actions={
          <Button asChild>
            <Link href="/plan">
              Open workout plan <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {/* Hero */}
      <Card className="panel overflow-hidden bg-gradient-to-br from-foreground/[0.04] via-card to-card">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[auto_1fr] lg:gap-10">
          <div className="flex items-center gap-6">
            <ProgressRing value={pct} size={132}>
              <div className="text-center">
                <p className="label-caps">Level</p>
                <p className="font-display text-3xl font-extrabold leading-none">{level}</p>
                <p className="mt-1 text-[0.65rem] uppercase tracking-wider text-muted-foreground">{title}</p>
              </div>
            </ProgressRing>
            <div className="space-y-3">
              <div>
                <p className="font-display text-xl font-bold">{stats.totalXp.toLocaleString()} XP</p>
                <p className="text-sm text-muted-foreground">
                  {xpIntoLevel.toLocaleString()} / {xpForNext.toLocaleString()} XP to level {level + 1}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Chip>
                  <Flame className="h-3.5 w-3.5" /> {stats.currentStreak}-day streak
                </Chip>
                <Chip>
                  <Coins className="h-3.5 w-3.5" /> {stats.pointsBalance.toLocaleString()} pts
                </Chip>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:border-l lg:border-border lg:pl-10">
            <StatCard label="Workouts this week" value={stats.workoutsThisWeek} icon={Dumbbell} />
            <StatCard label="Longest streak" value={`${stats.longestStreak}d`} icon={Flame} />
            <StatCard label="Exercises logged" value={stats.completedExercises} icon={TargetIcon} />
            <StatCard label="Volume lifted" value={`${formatCompact(stats.totalVolumeKg)} kg`} icon={Weight} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today's workout */}
        <Card className="panel lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">Today&apos;s Workout</CardTitle>
            {todaySession ? (
              <Badge variant="outline" className="gap-1 border-border">
                <CalendarDays className="h-3 w-3" /> {todaySession.focus}
              </Badge>
            ) : null}
          </CardHeader>
          <CardContent>
            {!todaySession ? (
              <EmptyState
                icon={Dumbbell}
                title="No workout planned for today"
                description="Schedule a session or apply a template to get moving."
                action={
                  <Button asChild size="sm">
                    <Link href="/plan">Plan a workout</Link>
                  </Button>
                }
              />
            ) : todaySession.kind === "rest" ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border py-10 text-center">
                <Timer className="h-6 w-6 text-muted-foreground" />
                <div>
                  <p className="font-display font-semibold">Rest &amp; Recovery</p>
                  <p className="text-sm text-muted-foreground">
                    Recovery is part of the program. Recharge for tomorrow.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <ProgressRing value={sessionProgress(todaySession)} size={64} stroke={6}>
                    <span className="text-xs font-semibold tabular-nums">
                      {sessionProgress(todaySession)}%
                    </span>
                  </ProgressRing>
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-semibold">{todaySession.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {todaySession.exercises.filter((e) => e.completed).length}/
                      {todaySession.exercises.length} exercises complete
                    </p>
                  </div>
                  <Button
                    variant={todaySession.completed ? "secondary" : "default"}
                    size="sm"
                    onClick={() => toggleWorkoutComplete(todaySession.id)}
                  >
                    {todaySession.completed ? "Undo" : "Finish"}
                  </Button>
                </div>

                <ul className="divide-y divide-border rounded-lg border border-border">
                  {todaySession.exercises.map((pe) => (
                    <li key={pe.id}>
                      <button
                        onClick={() => toggleExercise(todaySession.id, pe.id)}
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/5"
                      >
                        {pe.completed ? (
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3" />
                          </span>
                        ) : (
                          <Circle className="h-5 w-5 text-muted-foreground" />
                        )}
                        <span className={cn("flex-1", pe.completed && "text-muted-foreground line-through")}>
                          {pe.name}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {pe.sets}×{pe.reps}
                          {pe.weight ? ` · ${pe.weight}kg` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Weekly XP chart */}
        <Card className="panel">
          <CardHeader>
            <CardTitle className="font-display text-lg">This Week</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyXp} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "hsl(0 0% 58%)", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.06)" }}
                    contentStyle={{
                      background: "hsl(0 0% 7%)",
                      border: "1px solid hsl(0 0% 17%)",
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                    labelStyle={{ color: "#fff" }}
                    formatter={(v: number) => [`${v} XP`, "XP"]}
                  />
                  <Bar dataKey="xp" radius={[4, 4, 0, 0]}>
                    {weeklyXp.map((entry, i) => (
                      <Cell
                        key={i}
                        style={{
                          fill:
                            entry.xp >= maxXp && entry.xp > 0
                              ? "hsl(var(--primary))"
                              : "hsl(var(--primary) / 0.35)",
                        }}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Weekly XP</span>
                <span className="tabular-nums text-foreground">
                  {weeklyXp.reduce((s, d) => s + d.xp, 0).toLocaleString()}
                </span>
              </div>
              <XpBar value={xpIntoLevel} max={xpForNext} />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily quests */}
        <Card className="panel">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">Daily Quests</CardTitle>
            <Link href="/challenges" className="text-xs text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {dailyQuests.map(({ quest, value, claimed }) => {
              const done = value >= quest.target;
              return (
                <div key={quest.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{quest.title}</span>
                    {claimed ? (
                      <Badge variant="secondary" className="shrink-0">
                        Claimed
                      </Badge>
                    ) : done ? (
                      <Badge className="shrink-0">Ready</Badge>
                    ) : (
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {Math.min(value, quest.target)}/{quest.target}
                      </span>
                    )}
                  </div>
                  <XpBar value={Math.min(value, quest.target)} max={quest.target} />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Achievement tracker */}
        <Card className="panel">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">Next Achievements</CardTitle>
            <Chip>
              <Trophy className="h-3.5 w-3.5" /> {ws.achievements.length}/{ACHIEVEMENTS.length}
            </Chip>
          </CardHeader>
          <CardContent className="space-y-4">
            {nextAchievements.length > 0 ? (
              nextAchievements.map(({ def, pct: progress }) => (
                <div key={def.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{def.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {progress}%
                    </span>
                  </div>
                  <XpBar value={progress} max={100} />
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                All achievements unlocked. You are a legend.
              </p>
            )}
            {recentAchievements[0] ? (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-white/5 p-3">
                <Trophy className="h-4 w-4" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">Latest: {recentAchievements[0]!.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {recentAchievements[0]!.description}
                  </p>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Goals */}
        <Card className="panel">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">Active Goals</CardTitle>
            <Link href="/goals" className="text-xs text-muted-foreground hover:text-foreground">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeGoals.length > 0 ? (
              activeGoals.map((g) => {
                const pctg = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
                return (
                  <div key={g.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{g.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {g.current}/{g.target} {g.unit}
                      </span>
                    </div>
                    <XpBar value={pctg} max={100} />
                  </div>
                );
              })
            ) : (
              <EmptyState
                icon={TargetIcon}
                title="No active goals"
                description="Set a target to keep yourself accountable."
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link href="/goals">Add goal</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent activity */}
      <Card className="panel">
        <CardHeader>
          <CardTitle className="font-display text-lg">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {recentActivity.length > 0 ? (
            <ul className="divide-y divide-border">
              {recentActivity.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-md border border-border bg-white/5">
                      {a.type === "achievement" ? (
                        <Trophy className="h-4 w-4" />
                      ) : (
                        <Dumbbell className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate">{a.description}</p>
                      <p className="text-xs text-muted-foreground">{a.date}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">+{a.xp} XP</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No activity yet — complete a workout to appear here.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
