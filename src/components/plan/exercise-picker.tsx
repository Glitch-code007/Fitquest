"use client";

import * as React from "react";
import { Search, Plus, Dumbbell } from "lucide-react";
import type { Exercise } from "@/types";
import {
  EXERCISE_LIBRARY,
  EXERCISE_CATEGORIES,
  EXERCISE_EQUIPMENT,
  EXERCISE_MUSCLE_GROUPS,
  EXERCISE_DIFFICULTIES,
} from "@/data/exercises";
import { useCurrentWorkspace } from "@/store/useFitQuest";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const ALL = "__all__";

export function ExercisePicker({
  open,
  onOpenChange,
  onSelect,
  title = "Add exercise",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (exercise: Exercise) => void;
  title?: string;
}) {
  const ws = useCurrentWorkspace();
  const [query, setQuery] = React.useState("");
  const [muscle, setMuscle] = React.useState(ALL);
  const [category, setCategory] = React.useState(ALL);
  const [equipment, setEquipment] = React.useState(ALL);
  const [difficulty, setDifficulty] = React.useState(ALL);

  const pool = React.useMemo(
    () => [...(ws?.customExercises ?? []), ...EXERCISE_LIBRARY],
    [ws?.customExercises]
  );

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return pool.filter((ex) => {
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      if (muscle !== ALL && !ex.muscleGroups.includes(muscle as Exercise["muscleGroups"][number]))
        return false;
      if (category !== ALL && ex.category !== category) return false;
      if (equipment !== ALL && ex.equipment !== equipment) return false;
      if (difficulty !== ALL && ex.difficulty !== difficulty) return false;
      return true;
    });
  }, [pool, query, muscle, category, equipment, difficulty]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 border-border bg-card sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>Search the library and pick an exercise to add.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              placeholder="Search exercises…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <FilterSelect label="Muscle" value={muscle} onChange={setMuscle} options={EXERCISE_MUSCLE_GROUPS} />
            <FilterSelect label="Category" value={category} onChange={setCategory} options={[...EXERCISE_CATEGORIES]} />
            <FilterSelect label="Equipment" value={equipment} onChange={setEquipment} options={[...EXERCISE_EQUIPMENT]} />
            <FilterSelect label="Level" value={difficulty} onChange={setDifficulty} options={[...EXERCISE_DIFFICULTIES]} />
          </div>
        </div>

        <div className="-mr-2 flex-1 space-y-2 overflow-y-auto pr-2 scrollbar-thin">
          {results.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No exercises match your filters.</p>
          ) : (
            results.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center gap-3 rounded-lg border border-border bg-white/[0.02] p-3"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-border bg-white/5">
                  <Dumbbell className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{ex.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {ex.muscleGroups.join(", ")} · {ex.equipment}
                  </p>
                </div>
                <div className="hidden shrink-0 gap-1 sm:flex">
                  <Badge variant="outline" className="border-border text-[0.65rem]">
                    {ex.category}
                  </Badge>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onSelect(ex);
                    onOpenChange(false);
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={cn("h-9 text-xs", value !== ALL && "border-white/30")}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent className="border-border bg-popover">
        <SelectItem value={ALL}>{label}: All</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
