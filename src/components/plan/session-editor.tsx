"use client";

import * as React from "react";
import { Plus, Trash2, Dumbbell } from "lucide-react";
import type { PlannedExercise, SessionKind, WorkoutSession } from "@/types";
import { useFitQuest } from "@/store/useFitQuest";
import { uid } from "@/lib/utils";
import { createBasicWarmupExercises } from "@/lib/plan";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExercisePicker } from "@/components/plan/exercise-picker";

const FOCUS_OPTIONS = [
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Core",
  "Full Body",
  "Cardio",
  "Rest and Recovery",
  "Custom",
];

export function SessionEditor({
  open,
  onOpenChange,
  date,
  session,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  session?: WorkoutSession | null;
}) {
  const addSession = useFitQuest((s) => s.addSession);
  const updateSession = useFitQuest((s) => s.updateSession);

  const [title, setTitle] = React.useState(session?.title ?? "Custom Workout");
  const [focus, setFocus] = React.useState(
    session ? (FOCUS_OPTIONS.includes(session.focus) ? session.focus : "Full Body") : "Full Body"
  );
  const [kind, setKind] = React.useState<SessionKind>(session?.kind ?? "workout");
  const [notes, setNotes] = React.useState(session?.notes ?? "");
const [exercises, setExercises] = React.useState<PlannedExercise[]>(() =>
  session ? session.exercises.map((e) => ({ ...e })) : createBasicWarmupExercises()
);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  function save() {
    const clean: WorkoutSession = {
      id: session?.id ?? uid("ws"),
      date: session?.date ?? date,
      title: title.trim() || "Custom Workout",
      kind,
      focus: kind === "rest" ? "Rest and Recovery" : focus,
      exercises: kind === "rest" ? [] : exercises,
      completed: session?.completed ?? false,
      completedAt: session?.completedAt,
      durationMinutes: session?.durationMinutes,
      notes: notes.trim() || undefined,
      isSample: false,
    };
    if (session) updateSession(session.id, clean);
    else addSession(clean);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-4 border-border bg-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display">
            {session ? "Edit workout" : "New workout"} · {date}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto pr-1 scrollbar-thin">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="s-title">Title</Label>
              <Input id="s-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as SessionKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  <SelectItem value="workout">Workout</SelectItem>
                  <SelectItem value="rest">Rest day</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Focus</Label>
              <Select value={focus} onValueChange={setFocus} disabled={kind === "rest"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  {FOCUS_OPTIONS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {kind === "workout" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Exercises ({exercises.length})</Label>
                <Button size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
                  <Plus className="mr-1 h-4 w-4" /> Add
                </Button>
              </div>
              {session ? null : (
                <p className="text-xs text-muted-foreground">
                  Basic warmup is included — add the main workout exercises below.
                </p>
              )}
              <ul className="divide-y divide-border rounded-lg border border-border">
                {exercises.length === 0 ? (
                  <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No exercises yet — add some from the library.
                  </li>
                ) : (
                  exercises.map((pe) => (
                    <li key={pe.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                      <Dumbbell className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{pe.name}</span>
                      <EditorNum
                        value={pe.sets}
                        onChange={(v) => setExercises((list) => list.map((x) => (x.id === pe.id ? { ...x, sets: v } : x)))}
                        suffix="sets"
                      />
                      <EditorNum
                        value={pe.reps}
                        onChange={(v) => setExercises((list) => list.map((x) => (x.id === pe.id ? { ...x, reps: v } : x)))}
                        suffix="reps"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setExercises((list) => list.filter((x) => x.id !== pe.id))}
                        aria-label="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="s-notes">Notes</Label>
            <Textarea
              id="s-notes"
              placeholder="Optional notes for this session…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>{session ? "Save changes" : "Create workout"}</Button>
        </DialogFooter>

        <ExercisePicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          onSelect={(ex) =>
            setExercises((list) => [
              ...list,
              {
                id: uid("pe"),
                exerciseId: ex.id,
                name: ex.name,
                sets: ex.defaultSets,
                reps: ex.defaultReps,
                weight: 0,
                restSeconds: 60,
                completed: false,
              },
            ])
          }
        />
      </DialogContent>
    </Dialog>
  );
}

function EditorNum({
  value,
  onChange,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  suffix: string;
}) {
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value))))}
        className="h-7 w-12 rounded-md border border-border bg-background/60 px-1.5 text-center tabular-nums outline-none focus:border-white/40"
      />
      <span className="hidden sm:inline">{suffix}</span>
    </span>
  );
}
