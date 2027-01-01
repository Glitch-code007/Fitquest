"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarPlus,
  CalendarDays,
  Copy,
} from "lucide-react";
import type { WorkoutSession } from "@/types";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import {
  addMonths,
  addYears,
  format,
  monthGrid,
  todayKey,
  toDateKey,
  weekDays,
  weekStart,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { PageHeader, EmptyState, ConfirmDialog } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SessionCard } from "@/components/plan/session-card";
import { SessionEditor } from "@/components/plan/session-editor";
import { TemplateDialog } from "@/components/plan/template-dialog";
import { RepeatWeekDialog } from "@/components/plan/repeat-week-dialog";
import type { PlanView } from "@/types";

const VIEWS: { id: PlanView; label: string }[] = [
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

export default function PlanPage() {
  const ws = useCurrentWorkspace();
  const moveSessionAction = useFitQuest((s) => s.moveSession);
  const removeSession = useFitQuest((s) => s.removeSession);

  const [view, setView] = React.useState<PlanView>("month");
  const [anchor, setAnchor] = React.useState<Date>(() => new Date());
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editorDate, setEditorDate] = React.useState(todayKey());
  const [editorSession, setEditorSession] = React.useState<WorkoutSession | null>(null);
  const [editorKey, setEditorKey] = React.useState(0);
  const [tplOpen, setTplOpen] = React.useState(false);
  const [repeatOpen, setRepeatOpen] = React.useState(false);
  const [dayDate, setDayDate] = React.useState<string | null>(null);
  const [moveTarget, setMoveTarget] = React.useState<WorkoutSession | null>(null);
  const [moveDate, setMoveDate] = React.useState(todayKey());
  const [deleteTarget, setDeleteTarget] = React.useState<WorkoutSession | null>(null);

  const today = todayKey();
  const showingFromCurrentWeek = format(anchor, "yyyy-MM") === format(new Date(), "yyyy-MM");
  const monthDates = React.useMemo(() => {
    const grid = monthGrid(anchor);
    if (!showingFromCurrentWeek) return grid;
    const cutoff = toDateKey(weekStart(new Date()));
    return grid.filter((date) => toDateKey(weekStart(date)) >= cutoff);
  }, [anchor, showingFromCurrentWeek]);

  const sessionsByDate = React.useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    for (const s of ws?.sessions ?? []) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [ws?.sessions]);

  if (!ws) return null;

  function sessionsOn(date: string): WorkoutSession[] {
    return (sessionsByDate.get(date) ?? []).sort((a) => (a.kind === "workout" ? -1 : 1));
  }

  function openNewSession(date: string) {
    setEditorDate(date);
    setEditorSession(null);
    setEditorKey((k) => k + 1);
    setEditorOpen(true);
  }

  function openEditSession(session: WorkoutSession) {
    setEditorDate(session.date);
    setEditorSession(session);
    setEditorKey((k) => k + 1);
    setEditorOpen(true);
  }

  function stepPrev() {
    if (view === "month") setAnchor(addMonths(anchor, -1));
    else setAnchor(addYears(anchor, -1));
  }
  function stepNext() {
    if (view === "month") setAnchor(addMonths(anchor, 1));
    else setAnchor(addYears(anchor, 1));
  }

  const periodLabel = view === "month" ? format(anchor, "MMMM yyyy") : format(anchor, "yyyy");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workout Plan"
        description="Map out your training week, drop in templates and check off exercises as you go."
        actions={
          <>
            <Button variant="outline" onClick={() => setTplOpen(true)}>
              <CalendarPlus className="mr-2 h-4 w-4" /> Apply template
            </Button>
            <Button variant="outline" onClick={() => setRepeatOpen(true)}>
              <Copy className="mr-2 h-4 w-4" /> Repeat week
            </Button>
            <Button onClick={() => openNewSession(today)}>
              <Plus className="mr-2 h-4 w-4" /> New workout
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border border-border bg-card/60 p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                view === v.id ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={stepPrev} aria-label="Previous">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[10rem] text-center text-sm font-medium tabular-nums">{periodLabel}</span>
          <Button variant="outline" size="icon" onClick={stepNext} aria-label="Next">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setAnchor(new Date())}>
            Today
          </Button>
        </div>
      </div>

      {/* Month view */}
      {view === "month" ? (
        <div className="panel p-2">
          <p className="px-2 py-2 font-display text-lg font-bold">
            {format(anchor, "MMMM")}
          </p>
          <div className="grid grid-cols-7 gap-2 px-2 pb-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="text-center text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2 px-2 pb-2">
            {monthDates.map((d) => {
              const key = toDateKey(d);
              const inMonth = d.getMonth() === anchor.getMonth();
              const isToday = key === today;
              const sessions = sessionsOn(key);
              const doneCount = sessions.filter((session) => session.completed).length;
              return (
                <div
                  key={key}
                  className={cn(
                    "flex min-h-[9rem] flex-col rounded-xl border border-border bg-card/60 p-2",
                    !inMonth && "opacity-40",
                    isToday && "border-white/40"
                  )}
                >
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <div className="flex items-baseline gap-2">
                      <span className="label-caps">{format(d, "EEE")}</span>
                      <span className="font-display text-lg font-bold leading-none">{format(d, "d")}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => openNewSession(key)}
                      aria-label={`Add workout on ${key}`}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 pt-2">
                    {sessions.length === 0 ? (
                      <button
                        onClick={() => setDayDate(key)}
                        className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border px-2 py-4 text-center text-[0.65rem] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
                      >
                        Add workout
                      </button>
                    ) : (
                      sessions.map((session) => (
                        <SessionCard
                          key={session.id}
                          session={session}
                          compact
                          onOpen={(item) => setDayDate(item.date)}
                          onEdit={openEditSession}
                          onMove={(item) => {
                            setMoveTarget(item);
                            setMoveDate(item.date);
                          }}
                          onDelete={setDeleteTarget}
                        />
                      ))
                    )}
                  </div>
                  {sessions.length > 0 ? (
                    <div className="border-t border-border pt-1.5 text-[0.6rem] tabular-nums text-muted-foreground">
                      {doneCount}/{sessions.length} done
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Year view */}
      {view === "year" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }, (_, m) => new Date(anchor.getFullYear(), m, 1)).map((mDate) => {
            const monthSessions = ws.sessions.filter((s) => s.date.slice(0, 7) === toDateKey(mDate).slice(0, 7));
            const completed = monthSessions.filter((s) => s.completed && s.kind === "workout");
            const xp = ws.activity
              .filter((a) => a.date.slice(0, 7) === toDateKey(mDate).slice(0, 7))
              .reduce((sum, a) => sum + a.xp, 0);
            const completedSet = new Set(completed.map((s) => s.date));
            return (
              <button
                key={toDateKey(mDate)}
                onClick={() => {
                  setAnchor(mDate);
                  setView("month");
                }}
                className="panel-interactive p-4 text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold">{format(mDate, "MMMM")}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{xp} XP</span>
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1">
                  {monthGrid(mDate).map((d) => {
                    const key = toDateKey(d);
                    const inMonth = d.getMonth() === mDate.getMonth();
                    const done = completedSet.has(key);
                    return (
                      <span
                        key={key}
                        className={cn(
                          "h-2.5 w-2.5 rounded-[3px]",
                          !inMonth
                            ? "bg-transparent"
                            : done
                              ? "bg-white"
                              : "bg-white/12"
                        )}
                        title={key}
                      />
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {completed.length} workout{completed.length === 1 ? "" : "s"}
                </p>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Day detail dialog */}
      <DayDialog
        date={dayDate}
        sessions={dayDate ? sessionsOn(dayDate) : []}
        onClose={() => setDayDate(null)}
        onAdd={openNewSession}
        onEdit={openEditSession}
        onMove={(s) => {
          setDayDate(null);
          setMoveTarget(s);
          setMoveDate(s.date);
        }}
        onDelete={(s) => {
          setDayDate(null);
          setDeleteTarget(s);
        }}
      />

      {/* Move dialog */}
      <Dialog open={!!moveTarget} onOpenChange={(o) => !o && setMoveTarget(null)}>
        <DialogContent className="border-border bg-card sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display">Move workout</DialogTitle>
            <DialogDescription>Pick a new date for “{moveTarget?.title}”.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="move-date">New date</Label>
            <Input id="move-date" type="date" value={moveDate} onChange={(e) => setMoveDate(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setMoveTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (moveTarget) moveSessionAction(moveTarget.id, moveDate);
                setMoveTarget(null);
              }}
            >
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete workout?"
        description={`“${deleteTarget?.title}” and any XP earned from it will be removed.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTarget && removeSession(deleteTarget.id)}
      />

      <SessionEditor
        key={editorKey}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        date={editorDate}
        session={editorSession}
      />
      <TemplateDialog open={tplOpen} onOpenChange={setTplOpen} />
      {repeatOpen ? (
        <RepeatWeekDialog
          open={repeatOpen}
          onOpenChange={setRepeatOpen}
          sourceMondayKey={toDateKey(weekDays(anchor)[0])}
          sourceLabel={`${format(weekDays(anchor)[0], "MMM d")} – ${format(weekDays(anchor)[6], "MMM d, yyyy")}`}
        />
      ) : null}
    </div>
  );
}

function DayDialog({
  date,
  sessions,
  onClose,
  onAdd,
  onEdit,
  onMove,
  onDelete,
}: {
  date: string | null;
  sessions: WorkoutSession[];
  onClose: () => void;
  onAdd: (date: string) => void;
  onEdit: (s: WorkoutSession) => void;
  onMove: (s: WorkoutSession) => void;
  onDelete: (s: WorkoutSession) => void;
}) {
  return (
    <Dialog open={!!date} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] gap-4 overflow-y-auto border-border bg-card sm:max-w-lg scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-display">
            {date ? format(new Date(`${date}T00:00:00`), "EEEE, MMMM d") : ""}
          </DialogTitle>
          <DialogDescription>
            {sessions.length} session{sessions.length === 1 ? "" : "s"} scheduled.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {sessions.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Nothing planned"
              description="Add a workout to this day."
              action={
                <Button size="sm" onClick={() => date && onAdd(date)}>
                  <Plus className="mr-2 h-4 w-4" /> Add workout
                </Button>
              }
            />
          ) : (
            <>
              {sessions.map((s) => (
                <SessionCard
                  key={s.id}
                  session={s}
                  onEdit={onEdit}
                  onMove={onMove}
                  onDelete={onDelete}
                />
              ))}
              <Button
                variant="outline"
                className="w-full"
                onClick={() => date && onAdd(date)}
              >
                <Plus className="mr-2 h-4 w-4" /> Add another workout
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
