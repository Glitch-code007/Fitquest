"use client";

import * as React from "react";
import { Trophy, Flame, Check, Lock } from "lucide-react";
import { useCurrentWorkspace, useFitQuest, questMetricValue } from "@/store/useFitQuest";
import { computeStats } from "@/lib/gamification";
import { DAILY_QUESTS, WEEKLY_MISSIONS } from "@/data/quests";
import { ACHIEVEMENTS } from "@/data/achievements";
import { todayKey, weekKey } from "@/lib/date";
import { cn, clamp } from "@/lib/utils";
import { toast } from "sonner";
import { PageHeader, XpBar, Chip } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ChallengesPage() {
  const ws = useCurrentWorkspace();
  const claimQuest = useFitQuest((s) => s.claimQuest);
  const [busy, setBusy] = React.useState<string | null>(null);

  if (!ws) return null;
  const stats = computeStats(ws);
  const today = todayKey();
  const week = weekKey();
  const scoring = ws.settings.scoring;

  function isClaimed(questId: string, period: "daily" | "weekly") {
    const key = period === "daily" ? today : week;
    return ws!.questClaims.some((c) => c.id === questId && c.periodKey === key);
  }

  function onClaim(questId: string) {
    setBusy(questId);
    const res = claimQuest(questId);
    setBusy(null);
    if (res.ok) toast.success("Quest reward claimed!");
    else toast.error(res.error ?? "Could not claim quest.");
  }

  const nextMilestone = ws.settings.streakMilestones.find((m) => m > stats.currentStreak);
  const prevMilestone = [...ws.settings.streakMilestones].reverse().find((m) => m <= stats.currentStreak);

  const unlockedCount = ws.achievements.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Challenges"
        description="Complete daily quests, clear weekly missions and unlock achievements to bank XP."
        actions={
          <>
            <Chip>
              <Flame className="h-3.5 w-3.5" /> {stats.currentStreak}-day streak
            </Chip>
            <Chip>
              <Trophy className="h-3.5 w-3.5" /> {unlockedCount}/{ACHIEVEMENTS.length}
            </Chip>
          </>
        }
      />

      {/* Streak */}
      <Card className="panel overflow-hidden">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl border border-white/30 bg-white text-black">
                <Flame className="h-6 w-6" />
              </span>
              <div>
                <p className="font-display text-3xl font-extrabold leading-none">
                  {stats.currentStreak} days
                </p>
                <p className="text-sm text-muted-foreground">Longest streak: {stats.longestStreak} days</p>
              </div>
            </div>
            {nextMilestone ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Next milestone</span>
                  <span className="tabular-nums text-muted-foreground">
                    {stats.currentStreak}/{nextMilestone} days
                  </span>
                </div>
                <XpBar value={clamp(streakMilestone(stats.currentStreak, prevMilestone ?? 0, nextMilestone), 0, 100)} max={100} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                You&apos;ve hit every streak milestone. Legendary dedication.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {ws.settings.streakMilestones.map((m) => (
                <span
                  key={m}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums",
                    stats.currentStreak >= m
                      ? "border-white/40 bg-white/10 text-foreground"
                      : "border-border text-muted-foreground"
                  )}
                >
                  {m} days
                </span>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-lg border border-border bg-white/[0.02] p-4 text-center">
              <p className="font-display text-2xl font-bold tabular-nums">{stats.workoutsThisWeek}</p>
              <p className="label-caps">Workouts this week</p>
            </div>
            <div className="rounded-lg border border-border bg-white/[0.02] p-4 text-center">
              <p className="font-display text-2xl font-bold tabular-nums">
                {ws.activity.filter((a) => a.date === today).reduce((s, a) => s + a.xp, 0)}
              </p>
              <p className="label-caps">XP today</p>
            </div>
            <div className="rounded-lg border border-border bg-white/[0.02] p-4 text-center">
              <p className="font-display text-2xl font-bold tabular-nums">{stats.perfectDays}</p>
              <p className="label-caps">Perfect days</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Daily quests */}
        <Card className="panel">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">Daily Quests</CardTitle>
            <Badge variant="secondary">+{scoring.dailyQuestXp} XP</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {DAILY_QUESTS.map((q) => {
              const value = questMetricValue(ws, q.metric, q.period);
              const done = value >= q.target;
              const claimed = isClaimed(q.id, q.period);
              return (
                <div key={q.id} className="rounded-lg border border-border bg-white/[0.02] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold">{q.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{q.description}</p>
                    </div>
                    {claimed ? (
                      <Badge variant="outline" className="shrink-0 gap-1 border-border">
                        <Check className="h-3 w-3" /> Claimed
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        disabled={!done || busy === q.id}
                        onClick={() => onClaim(q.id)}
                        className={cn("shrink-0", done && "bg-white text-black hover:bg-white/90")}
                      >
                        {claimed ? "Claimed" : "Claim"}
                      </Button>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {Math.min(value, q.target)} / {q.target}
                    </span>
                    <span className={cn("uppercase tracking-wider", done ? "text-foreground" : "")}>
                      {done ? "Complete" : "In progress"}
                    </span>
                  </div>
                  <XpBar className="mt-1.5" value={Math.min(value, q.target)} max={q.target} />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Weekly missions */}
        <Card className="panel">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="font-display text-lg">Weekly Missions</CardTitle>
            <Badge variant="secondary">+{scoring.weeklyMissionXp} XP</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {WEEKLY_MISSIONS.map((q) => {
              const value = questMetricValue(ws, q.metric, q.period);
              const done = value >= q.target;
              const claimed = isClaimed(q.id, q.period);
              return (
                <div key={q.id} className="rounded-lg border border-border bg-white/[0.02] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold">{q.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{q.description}</p>
                    </div>
                    {claimed ? (
                      <Badge variant="outline" className="shrink-0 gap-1 border-border">
                        <Check className="h-3 w-3" /> Claimed
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        disabled={!done || busy === q.id}
                        onClick={() => onClaim(q.id)}
                        className={cn("shrink-0", done && "bg-white text-black hover:bg-white/90")}
                      >
                        {claimed ? "Claimed" : "Claim"}
                      </Button>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {Math.min(value, q.target)} / {q.target}
                    </span>
                    <span className={cn("uppercase tracking-wider", done ? "text-foreground" : "")}>
                      {done ? "Complete" : "In progress"}
                    </span>
                  </div>
                  <XpBar className="mt-1.5" value={Math.min(value, q.target)} max={q.target} />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Achievements */}
      <Card className="panel">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="font-display text-lg">Achievements</CardTitle>
          <span className="text-sm tabular-nums text-muted-foreground">
            {unlockedCount}/{ACHIEVEMENTS.length} unlocked
          </span>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVEMENTS.map((def) => {
              const state = ws.achievements.find((a) => a.id === def.id);
              const unlocked = !!state;
              const p = def.progress(stats);
              const pct = p.target > 0 ? Math.min(100, Math.round((p.current / p.target) * 100)) : 0;
              return (
                <div
                  key={def.id}
                  className={cn(
                    "flex gap-3 rounded-lg border p-4",
                    unlocked ? "border-white/30 bg-white/5" : "border-border bg-white/[0.02]"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-lg border",
                      unlocked ? "border-white/40 bg-white text-black" : "border-border bg-white/5 text-muted-foreground"
                    )}
                  >
                    {unlocked ? <Trophy className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{def.name}</p>
                      <Badge variant="outline" className="shrink-0 border-border text-[0.6rem] uppercase">
                        {def.tier}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{def.description}</p>
                    {unlocked ? (
                      <p className="mt-1 text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                        Unlocked {state!.unlockedAt.slice(0, 10)} · +{def.xpReward} XP
                      </p>
                    ) : (
                      <>
                        <p className="mt-1 text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                          Reward: +{def.xpReward} XP · {def.pointsReward} pts
                        </p>
                        <XpBar className="mt-2" value={pct} max={100} />
                      </>
                    )}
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

function streakMilestone(current: number, prev: number, next: number): number {
  if (next <= prev) return 100;
  return ((current - prev) / (next - prev)) * 100;
}
