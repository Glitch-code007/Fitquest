"use client";

import * as React from "react";
import {
  Target,
  Plus,
  Pencil,
  Trash2,
  Check,
  RotateCcw,
  CalendarClock,
  Trophy,
  Minus,
} from "lucide-react";
import type { Goal, GoalType } from "@/types";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import { computeStats } from "@/lib/gamification";
import { clamp } from "@/lib/utils";
import { PageHeader, EmptyState, ConfirmDialog, XpBar } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const GOAL_TYPES: { value: GoalType; label: string; unit: string }[] = [
  { value: "weekly-frequency", label: "Weekly frequency", unit: "workouts" },
  { value: "strength", label: "Strength (1RM)", unit: "kg" },
  { value: "weight", label: "Body weight", unit: "kg" },
  { value: "cardio-duration", label: "Cardio duration", unit: "minutes" },
  { value: "cardio-distance", label: "Cardio distance", unit: "km" },
  { value: "consistency", label: "Consistency (days)", unit: "days" },
  { value: "custom", label: "Custom", unit: "" },
];

const LIVE_TYPES = new Set<GoalType>(["weekly-frequency", "weight"]);

function goalProgress(g: Goal, current: number): number {
  if (g.type === "weight" && typeof g.startValue === "number" && g.startValue !== g.target) {
    const remaining = Math.abs(current - g.target);
    const total = Math.abs(g.startValue - g.target) || 1;
    return clamp(100 - (remaining / total) * 100, 0, 100);
  }
  return g.target > 0 ? clamp((current / g.target) * 100, 0, 100) : 0;
}

export default function GoalsPage() {
  const ws = useCurrentWorkspace();
  const updateGoal = useFitQuest((s) => s.updateGoal);
  const removeGoal = useFitQuest((s) => s.removeGoal);

  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Goal | null>(null);
  const [editorKey, setEditorKey] = React.useState(0);
  const [deleteTarget, setDeleteTarget] = React.useState<Goal | null>(null);

  if (!ws) return null;
  const stats = computeStats(ws);

  function openEditor(g: Goal | null) {
    setEditing(g);
    setEditorKey((k) => k + 1);
    setEditorOpen(true);
  }

  function liveCurrent(g: Goal): number {
    if (g.type === "weekly-frequency") return stats.workoutsThisWeek;
    if (g.type === "weight") return ws!.profile.weightKg;
    return g.current;
  }

  const active = ws.goals.filter((g) => !g.completed);
  const completed = ws.goals.filter((g) => g.completed);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goals"
        description="Set concrete targets for your training, body and cardio — then watch them fill up."
        actions={
          <Button onClick={() => openEditor(null)}>
            <Plus className="mr-2 h-4 w-4" /> Add goal
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {active.length === 0 ? (
          <EmptyState
            className="lg:col-span-2"
            icon={Target}
            title="No active goals"
            description="Create your first goal to start tracking a target."
            action={
              <Button size="sm" onClick={() => openEditor(null)}>
                Add goal
              </Button>
            }
          />
        ) : (
          active.map((g) => {
            const current = liveCurrent(g);
            const pct = goalProgress(g, current);
            const manual = !LIVE_TYPES.has(g.type);
            return (
              <div key={g.id} className="panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-semibold">{g.title}</h3>
                      <Badge variant="outline" className="border-border text-[0.65rem]">
                        {GOAL_TYPES.find((t) => t.value === g.type)?.label ?? g.type}
                      </Badge>
                    </div>
                    {g.description ? (
                      <p className="mt-1 text-sm text-muted-foreground">{g.description}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {manual ? (
                      <>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => updateGoal(g.id, { current: Math.max(0, g.current - 1) })}
                          aria-label="Decrease"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => updateGoal(g.id, { current: g.current + 1 })}
                          aria-label="Increase"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : null}
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEditor(g)}
                      aria-label="Edit goal"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setDeleteTarget(g)}
                      aria-label="Delete goal"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <XpBar value={pct} max={100} />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {current} / {g.target} {g.unit}
                    </span>
                    <span className="tabular-nums">{Math.round(pct)}%</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {g.deadline ? (
                      <span className="flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" /> {g.deadline}
                      </span>
                    ) : null}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => updateGoal(g.id, { completed: true })}>
                    <Check className="mr-2 h-4 w-4" /> Mark complete
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {completed.length > 0 ? (
        <div className="space-y-3">
          <h2 className="label-caps flex items-center gap-2">
            <Trophy className="h-4 w-4" /> Completed goals
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {completed.map((g) => (
              <div key={g.id} className="panel flex items-center gap-3 p-4 opacity-80">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-black">
                  <Check className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium line-through">{g.title}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {liveCurrent(g)} / {g.target} {g.unit}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => updateGoal(g.id, { completed: false })}
                  aria-label="Reopen goal"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setDeleteTarget(g)}
                  aria-label="Delete goal"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <GoalEditor
        key={editorKey}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        goal={editing}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete goal?"
        description={`“${deleteTarget?.title}” will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTarget && removeGoal(deleteTarget.id)}
      />
    </div>
  );
}

function GoalEditor({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal | null;
}) {
  const addGoal = useFitQuest((s) => s.addGoal);
  const updateGoal = useFitQuest((s) => s.updateGoal);

  const [type, setType] = React.useState<GoalType>(goal?.type ?? "weekly-frequency");
  const [title, setTitle] = React.useState(goal?.title ?? "");
  const [description, setDescription] = React.useState(goal?.description ?? "");
  const [target, setTarget] = React.useState(goal?.target ?? 5);
  const [unit, setUnit] = React.useState(goal?.unit ?? "workouts");
  const [startValue, setStartValue] = React.useState(
    goal?.startValue != null ? String(goal.startValue) : ""
  );
  const [deadline, setDeadline] = React.useState(goal?.deadline ?? "");

  function onTypeChange(t: GoalType) {
    setType(t);
    const def = GOAL_TYPES.find((x) => x.value === t);
    if (def) setUnit(def.unit || unit);
  }

  function save() {
    if (!title.trim()) return;
    const payload = {
      type,
      title: title.trim(),
      description: description.trim(),
      target,
      unit: unit.trim() || "units",
      startValue: startValue ? Number(startValue) : undefined,
      deadline: deadline || undefined,
    };
    if (goal) updateGoal(goal.id, { ...payload });
    else addGoal({ ...payload, current: type === "weight" ? Number(startValue || 0) : 0 });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">{goal ? "Edit goal" : "New goal"}</DialogTitle>
          <DialogDescription>Define a measurable target and deadline.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => onTypeChange(v as GoalType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  {GOAL_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-unit">Unit</Label>
              <Input id="g-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg, km, minutes…" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="g-title">Title</Label>
            <Input id="g-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bench press 100 kg" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="g-desc">Description</Label>
            <Textarea id="g-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why this goal matters…" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="g-target">Target</Label>
              <Input id="g-target" type="number" min={0} value={target} onChange={(e) => setTarget(Math.max(0, Number(e.target.value)))} />
            </div>
            {type === "weight" ? (
              <div className="space-y-2">
                <Label htmlFor="g-start">Start weight</Label>
                <Input id="g-start" type="number" min={0} value={startValue} onChange={(e) => setStartValue(e.target.value)} placeholder="86" />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="g-deadline">Deadline (optional)</Label>
              <Input id="g-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>{goal ? "Save changes" : "Create goal"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
