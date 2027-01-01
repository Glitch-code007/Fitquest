"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import { getWeekPattern, type RepeatRange } from "@/lib/plan";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function RepeatWeekDialog({
  open,
  onOpenChange,
  sourceMondayKey,
  sourceLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceMondayKey: string;
  sourceLabel: string;
}) {
  const repeatWeekToRange = useFitQuest((s) => s.repeatWeekToRange);
  const ws = useCurrentWorkspace();
  const [range, setRange] = React.useState<RepeatRange>("month");
  const [startDate, setStartDate] = React.useState(sourceMondayKey);
  const [replaceExisting, setReplaceExisting] = React.useState(false);

  const configuredDays = getWeekPattern(ws?.sessions ?? [], sourceMondayKey).filter(Boolean).length;

  function apply() {
    if (!startDate) {
      toast.error("Pick a start date");
      return;
    }
    const created = repeatWeekToRange(sourceMondayKey, range, startDate, replaceExisting);
    if (created === 0) {
      toast.info("Nothing to add — those days already have sessions");
    } else {
      toast.success(`Repeated your week on ${created} day${created === 1 ? "" : "s"}`);
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Repeat this week</DialogTitle>
          <DialogDescription>
            Copy the sessions from {sourceLabel} onto the same weekday across a whole month or year.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Repeat for</Label>
            <div className="inline-flex w-full rounded-lg border border-border bg-card/60 p-1">
              {(["month", "year"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRange(option)}
                  className={cn(
                    "flex-1 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors",
                    range === option
                      ? "bg-white/10 text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="repeat-start">Within</Label>
            <Input
              id="repeat-start"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
          <div className="space-y-1">
            <p className="text-sm font-medium">Replace existing sessions</p>
            <p className="text-xs text-muted-foreground">
              Leave off to keep days you already planned or edited.
            </p>
          </div>
          <Switch checked={replaceExisting} onCheckedChange={setReplaceExisting} />
        </div>

        <p className="text-xs text-muted-foreground">
          {configuredDays} day{configuredDays === 1 ? "" : "s"} configured in this week. After applying,
          open any day in Month view to change only that day.
        </p>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={apply} disabled={configuredDays === 0}>
            <Copy className="mr-2 h-4 w-4" /> Repeat week
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
