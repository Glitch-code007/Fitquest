"use client";

import * as React from "react";
import {
  MoreVertical,
  Pencil,
  Copy,
  CalendarClock,
  Trash2,
  Check,
  Circle,
  Plus,
  Moon,
  X,
} from "lucide-react";
import type { PlannedExercise, WorkoutSession } from "@/types";
import { useFitQuest } from "@/store/useFitQuest";
import { sessionProgress } from "@/lib/gamification";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ExercisePicker } from "@/components/plan/exercise-picker";

export function SessionCard({
  session,
  onEdit,
  onMove,
  onDelete,
  onOpen,
  compact,
}: {
  session: WorkoutSession;
  onEdit?: (session: WorkoutSession) => void;
  onMove?: (session: WorkoutSession) => void;
  onDelete?: (session: WorkoutSession) => void;
  onOpen?: (session: WorkoutSession) => void;
  compact?: boolean;
}) {
  const toggleExercise = useFitQuest((s) => s.toggleExercise);
  const updatePlannedExercise = useFitQuest((s) => s.updatePlannedExercise);
  const removeExerciseFromSession = useFitQuest((s) => s.removeExerciseFromSession);
  const addExerciseToSession = useFitQuest((s) => s.addExerciseToSession);
  const toggleWorkoutComplete = useFitQuest((s) => s.toggleWorkoutComplete);

  const [pickerOpen, setPickerOpen] = React.useState(false);
  const progress = sessionProgress(session);

  if (compact) {
    const total = session.exercises.length;
    const done = session.exercises.filter((e) => e.completed).length;
    const isRest = session.kind === "rest";
    return (
      <button
        type="button"
        onClick={() => onOpen?.(session)}
        className={cn(
          "group w-full rounded-lg border p-2.5 text-left transition-colors",
          session.completed
            ? "border-white/40 bg-white/[0.07]"
            : "border-border bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]"
        )}
      >
        <div className="flex items-center gap-1.5">
          {isRest ? (
            <Moon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          ) : null}
          <p className={cn("min-w-0 flex-1 truncate text-xs font-semibold", session.completed && "text-muted-foreground")}>
            {session.title}
          </p>
          {session.completed ? (
            <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white text-black">
              <Check className="h-2.5 w-2.5" />
            </span>
          ) : null}
        </div>
        {!isRest ? (
          <>
            <p className="mt-1 truncate text-[0.65rem] text-muted-foreground">{session.focus}</p>
            {total > 0 ? (
              <div className="mt-2 space-y-1">
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-white transition-[width] duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[0.6rem] tabular-nums text-muted-foreground">
                  {done}/{total} exercises
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[0.6rem] text-muted-foreground">No exercises yet</p>
            )}
          </>
        ) : (
          <p className="mt-1 text-[0.65rem] text-muted-foreground">Rest &amp; Recovery</p>
        )}
      </button>
    );
  }

  if (session.kind === "rest") {
    return (
      <div className="rounded-lg border border-border bg-white/[0.02] p-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-md border border-border bg-white/5">
            <Moon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{session.title}</p>
            <p className="text-xs text-muted-foreground">Rest &amp; Recovery</p>
          </div>
          <Button
            size="sm"
            variant={session.completed ? "secondary" : "outline"}
            onClick={() => toggleWorkoutComplete(session.id)}
          >
            {session.completed ? "Done" : "Mark rest"}
          </Button>
          <SessionMenu session={session} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-white/[0.02]">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold">{session.title}</p>
            {session.completed ? (
              <Badge className="shrink-0 gap-1 bg-white text-black hover:bg-white">
                <Check className="h-3 w-3" /> Done
              </Badge>
            ) : null}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            <span>{session.focus}</span>
            <span>·</span>
            <span className="tabular-nums">
              {session.exercises.filter((e) => e.completed).length}/{session.exercises.length} · {progress}%
            </span>
          </div>
        </div>
        <Button
          size="sm"
          variant={session.completed ? "secondary" : "default"}
          onClick={() => toggleWorkoutComplete(session.id)}
        >
          {session.completed ? "Undo" : "Finish"}
        </Button>
        <SessionMenu session={session} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />
      </div>

      <ul className="divide-y divide-border">
        {session.exercises.length === 0 ? (
          <li className="px-3 py-3 text-xs text-muted-foreground">No exercises yet.</li>
        ) : (
          session.exercises.map((pe) => (
            <ExerciseRow
              key={pe.id}
              pe={pe}
              onToggle={() => toggleExercise(session.id, pe.id)}
              onPatch={(patch) => updatePlannedExercise(session.id, pe.id, patch)}
              onRemove={() => removeExerciseFromSession(session.id, pe.id)}
            />
          ))
        )}
      </ul>

      {!compact ? (
        <div className="px-3 py-2">
          <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => setPickerOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Add exercise
          </Button>
        </div>
      ) : null}

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(ex) => addExerciseToSession(session.id, ex.id)}
      />
    </div>
  );
}

function ExerciseRow({
  pe,
  onToggle,
  onPatch,
  onRemove,
}: {
  pe: PlannedExercise;
  onToggle: () => void;
  onPatch: (patch: Partial<PlannedExercise>) => void;
  onRemove: () => void;
}) {
  const commit = (field: "sets" | "reps" | "weight", raw: string, fallback: number) => {
    const n = Math.max(0, Math.round(Number(raw)));
    onPatch({ [field]: Number.isFinite(n) ? n : fallback } as Partial<PlannedExercise>);
  };

  return (
    <li className="group flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
      <button onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        {pe.completed ? (
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-black">
            <Check className="h-3 w-3" />
          </span>
        ) : (
          <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
        )}
        <span className={cn("truncate", pe.completed && "text-muted-foreground line-through")}>
          {pe.name}
        </span>
      </button>

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <NumInput defaultValue={pe.sets} onCommit={(raw) => commit("sets", raw, pe.sets)} title="Sets" />
        <span>×</span>
        <NumInput defaultValue={pe.reps} onCommit={(raw) => commit("reps", raw, pe.reps)} title="Reps" />
        <span>·</span>
        <NumInput defaultValue={pe.weight} onCommit={(raw) => commit("weight", raw, pe.weight)} title="Weight (kg)" suffix="kg" />
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 opacity-60 hover:opacity-100"
          onClick={onRemove}
          aria-label="Remove exercise"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </li>
  );
}

function NumInput({
  defaultValue,
  onCommit,
  title,
  suffix,
}: {
  defaultValue: number;
  onCommit: (raw: string) => void;
  title: string;
  suffix?: string;
}) {
  return (
    <span className="relative inline-flex items-center">
      <input
        type="number"
        inputMode="numeric"
        title={title}
        defaultValue={defaultValue}
        min={0}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => onCommit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className={cn(
          "h-7 w-11 rounded-md border border-border bg-background/60 px-1.5 text-center text-xs tabular-nums outline-none focus:border-white/40",
          suffix && "w-14 pr-4"
        )}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-1.5 text-[0.6rem] text-muted-foreground">
          {suffix}
        </span>
      ) : null}
    </span>
  );
}

function SessionMenu({
  session,
  onEdit,
  onMove,
  onDelete,
}: {
  session: WorkoutSession;
  onEdit?: (session: WorkoutSession) => void;
  onMove?: (session: WorkoutSession) => void;
  onDelete?: (session: WorkoutSession) => void;
}) {
  const duplicateSession = useFitQuest((s) => s.duplicateSession);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Session options">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="border-border bg-popover">
        {onEdit ? (
          <DropdownMenuItem onSelect={() => onEdit(session)}>
            <Pencil className="mr-2 h-4 w-4" /> Edit
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={() => duplicateSession(session.id)}>
          <Copy className="mr-2 h-4 w-4" /> Duplicate
        </DropdownMenuItem>
        {onMove ? (
          <DropdownMenuItem onSelect={() => onMove(session)}>
            <CalendarClock className="mr-2 h-4 w-4" /> Move to date
          </DropdownMenuItem>
        ) : null}
        {onDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => onDelete(session)}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
