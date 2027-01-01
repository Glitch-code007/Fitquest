"use client";

import * as React from "react";
import {
  Search,
  Dumbbell,
  Plus,
  Trash2,
  Clock,
  Flame,
  CalendarPlus,
  Info,
  Layers,
} from "lucide-react";
import type { Exercise } from "@/types";
import {
  EXERCISE_LIBRARY,
  EXERCISE_CATEGORIES,
  EXERCISE_EQUIPMENT,
  EXERCISE_MUSCLE_GROUPS,
  EXERCISE_DIFFICULTIES,
} from "@/data/exercises";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import { todayKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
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

const ALL = "__all__";

export default function LibraryPage() {
  const ws = useCurrentWorkspace();
  const [query, setQuery] = React.useState("");
  const [muscle, setMuscle] = React.useState(ALL);
  const [category, setCategory] = React.useState(ALL);
  const [equipment, setEquipment] = React.useState(ALL);
  const [difficulty, setDifficulty] = React.useState(ALL);
  const [detail, setDetail] = React.useState<Exercise | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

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

  const hasFilters =
    query !== "" || muscle !== ALL || category !== ALL || equipment !== ALL || difficulty !== ALL;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exercise Library"
        description="Browse the full movement library, learn proper form and drop exercises into your plan."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Create exercise
          </Button>
        }
      />

      {/* Filters */}
      <div className="panel space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <FilterSelect value={muscle} onChange={setMuscle} label="Muscle" options={EXERCISE_MUSCLE_GROUPS} />
          <FilterSelect value={category} onChange={setCategory} label="Category" options={[...EXERCISE_CATEGORIES]} />
          <FilterSelect value={equipment} onChange={setEquipment} label="Equipment" options={[...EXERCISE_EQUIPMENT]} />
          <FilterSelect value={difficulty} onChange={setDifficulty} label="Level" options={[...EXERCISE_DIFFICULTIES]} />
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{results.length} exercises</span>
          {hasFilters ? (
            <button
              className="underline-offset-4 hover:text-foreground hover:underline"
              onClick={() => {
                setQuery("");
                setMuscle(ALL);
                setCategory(ALL);
                setEquipment(ALL);
                setDifficulty(ALL);
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {/* Grid */}
      {results.length === 0 ? (
        <EmptyState icon={Dumbbell} title="No exercises found" description="Try adjusting your search or filters." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((ex) => (
            <button
              key={ex.id}
              onClick={() => setDetail(ex)}
              className="panel-interactive flex flex-col gap-3 p-4 text-left"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-white/5">
                  <Dumbbell className="h-4 w-4" />
                </span>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant="outline" className="border-border text-[0.65rem]">
                    {ex.category}
                  </Badge>
                  {ex.isCustom ? (
                    <Badge className="bg-white text-black text-[0.65rem] hover:bg-white">Custom</Badge>
                  ) : null}
                </div>
              </div>
              <div>
                <p className="font-display text-sm font-semibold">{ex.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{ex.equipment}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {ex.muscleGroups.slice(0, 3).map((m) => (
                  <span key={m} className="rounded-md bg-white/5 px-2 py-0.5 text-[0.65rem] text-muted-foreground">
                    {m}
                  </span>
                ))}
                {ex.muscleGroups.length > 3 ? (
                  <span className="rounded-md bg-white/5 px-2 py-0.5 text-[0.65rem] text-muted-foreground">
                    +{ex.muscleGroups.length - 3}
                  </span>
                ) : null}
              </div>
              <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary" className="text-[0.65rem]">
                  {ex.difficulty}
                </Badge>
                <span className="tabular-nums">
                  {ex.defaultSets}×{ex.defaultReps}
                  {ex.isTimed ? "s" : ""}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <ExerciseDetail
        exercise={detail}
        onClose={() => setDetail(null)}
      />
      <CreateExerciseDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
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

function ExerciseDetail({ exercise, onClose }: { exercise: Exercise | null; onClose: () => void }) {
  const scheduleExerciseOnDate = useFitQuest((s) => s.scheduleExerciseOnDate);
  const removeCustomExercise = useFitQuest((s) => s.removeCustomExercise);
  const [date, setDate] = React.useState(todayKey());

  if (!exercise) return null;

  return (
    <Dialog open={!!exercise} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[88vh] gap-4 overflow-y-auto border-border bg-card sm:max-w-lg scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-display">{exercise.name}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-border">{exercise.category}</Badge>
            <Badge variant="secondary">{exercise.difficulty}</Badge>
            <span>{exercise.equipment}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5">
          {exercise.muscleGroups.map((m) => (
            <span key={m} className="rounded-md bg-white/5 px-2.5 py-1 text-xs text-muted-foreground">
              {m}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat icon={Layers} label="Sets" value={exercise.defaultSets} />
          <Stat icon={Clock} label={exercise.isTimed ? "Seconds" : "Reps"} value={exercise.defaultReps} />
          <Stat icon={Flame} label="Category" value={exercise.category} />
        </div>

        {exercise.instructions.length > 0 ? (
          <div className="space-y-2">
            <p className="label-caps flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5" /> How to perform
            </p>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
              {exercise.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        ) : null}

        {exercise.tips ? (
          <div className="rounded-lg border border-border bg-white/[0.03] p-3 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Tip: </span>
            {exercise.tips}
          </div>
        ) : null}

        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="label-caps flex items-center gap-1.5">
            <CalendarPlus className="h-3.5 w-3.5" /> Add to a day
          </p>
          <div className="flex gap-2">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="flex-1" />
            <Button
              onClick={() => {
                scheduleExerciseOnDate(date, exercise.id);
                toast.success(`${exercise.name} added to ${date}`);
                onClose();
              }}
            >
              Add
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Adds the exercise to that day&apos;s session, creating one if needed.
          </p>
        </div>

        {exercise.isCustom ? (
          <DialogFooter>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                removeCustomExercise(exercise.id);
                toast.success("Custom exercise deleted");
                onClose();
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete custom exercise
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Layers;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-white/[0.02] p-3">
      <Icon className="mx-auto h-4 w-4 text-muted-foreground" />
      <p className="mt-1 font-display text-sm font-semibold">{value}</p>
      <p className="text-[0.65rem] uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

function CreateExerciseDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addCustomExercise = useFitQuest((s) => s.addCustomExercise);
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<string>(EXERCISE_CATEGORIES[0]);
  const [equipment, setEquipment] = React.useState<string>(EXERCISE_EQUIPMENT[0]);
  const [difficulty, setDifficulty] = React.useState<string>(EXERCISE_DIFFICULTIES[0]);
  const [muscleGroups, setMuscleGroups] = React.useState<string[]>(["Chest"]);
  const [instructions, setInstructions] = React.useState("");
  const [sets, setSets] = React.useState(3);
  const [reps, setReps] = React.useState(10);
  const [isTimed, setIsTimed] = React.useState(false);

  function reset() {
    setName("");
    setCategory(EXERCISE_CATEGORIES[0]);
    setEquipment(EXERCISE_EQUIPMENT[0]);
    setDifficulty(EXERCISE_DIFFICULTIES[0]);
    setMuscleGroups(["Chest"]);
    setInstructions("");
    setSets(3);
    setReps(10);
    setIsTimed(false);
  }

  function save() {
    if (!name.trim()) {
      toast.error("Give your exercise a name.");
      return;
    }
    if (muscleGroups.length === 0) {
      toast.error("Select at least one muscle group.");
      return;
    }
    addCustomExercise({
      name: name.trim(),
      category: category as Exercise["category"],
      equipment: equipment as Exercise["equipment"],
      difficulty: difficulty as Exercise["difficulty"],
      muscleGroups: muscleGroups as Exercise["muscleGroups"],
      instructions: instructions
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      defaultSets: sets,
      defaultReps: reps,
      isTimed,
    });
    toast.success("Custom exercise created");
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] gap-4 overflow-y-auto border-border bg-card sm:max-w-lg scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-display">Create a custom exercise</DialogTitle>
          <DialogDescription>Add your own movement to the library and your workouts.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ce-name">Name</Label>
            <Input id="ce-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weighted Dip" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  {EXERCISE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Equipment</Label>
              <Select value={equipment} onValueChange={setEquipment}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  {EXERCISE_EQUIPMENT.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Difficulty</Label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  {EXERCISE_DIFFICULTIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Muscle groups</Label>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border p-3 sm:grid-cols-3">
              {EXERCISE_MUSCLE_GROUPS.map((m) => {
                const checked = muscleGroups.includes(m);
                return (
                  <label key={m} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) =>
                        setMuscleGroups((list) => (v ? [...list, m] : list.filter((x) => x !== m)))
                      }
                    />
                    {m}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ce-sets">Default sets</Label>
              <Input id="ce-sets" type="number" min={1} value={sets} onChange={(e) => setSets(Math.max(1, Number(e.target.value)))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ce-reps">{isTimed ? "Seconds" : "Reps"}</Label>
              <Input id="ce-reps" type="number" min={1} value={reps} onChange={(e) => setReps(Math.max(1, Number(e.target.value)))} />
            </div>
            <div className="space-y-2">
              <Label>Time based</Label>
              <div className="flex h-10 items-center gap-2">
                <Switch checked={isTimed} onCheckedChange={setIsTimed} />
                <span className="text-sm text-muted-foreground">Seconds</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ce-instr">Instructions (one step per line)</Label>
            <Textarea
              id="ce-instr"
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={"Set up…\nLower under control…\nPress back up…"}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>Create exercise</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
