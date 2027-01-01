"use client";

import * as React from "react";
import { toast } from "sonner";
import { CalendarPlus } from "lucide-react";
import { WORKOUT_TEMPLATES } from "@/data/templates";
import { useFitQuest } from "@/store/useFitQuest";
import { todayKey } from "@/lib/date";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const WHOLE = "__whole__";

export function TemplateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const applyTemplateToDate = useFitQuest((s) => s.applyTemplateToDate);
  const [templateId, setTemplateId] = React.useState(WORKOUT_TEMPLATES[0].id);
  const [start, setStart] = React.useState(todayKey());
  const [day, setDay] = React.useState(WHOLE);

  const template = WORKOUT_TEMPLATES.find((t) => t.id === templateId) ?? WORKOUT_TEMPLATES[0];

  function apply() {
    const offset = day === WHOLE ? null : Number(day);
    applyTemplateToDate(start, templateId, offset);
    toast.success(
      day === WHOLE ? `Applied “${template.name}” from ${start}` : `Applied ${template.days[Number(day)].title}`
    );
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] gap-4 overflow-y-auto border-border bg-card sm:max-w-lg scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="font-display">Apply a workout template</DialogTitle>
          <DialogDescription>
            Drop a ready-made split onto your calendar. Existing sessions on those dates are replaced.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {WORKOUT_TEMPLATES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTemplateId(t.id)}
              className={cn(
                "w-full rounded-lg border p-3 text-left transition-colors",
                templateId === t.id
                  ? "border-white/40 bg-white/10"
                  : "border-border bg-white/[0.02] hover:border-white/20"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-semibold">{t.name}</span>
                <span className="text-xs text-muted-foreground">{t.daysPerWeek}× / week</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="tpl-start">Start date</Label>
            <Input id="tpl-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Which days</Label>
            <Select value={day} onValueChange={setDay}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover">
                <SelectItem value={WHOLE}>Entire template (in order)</SelectItem>
                {template.days.map((d, i) => (
                  <SelectItem key={i} value={String(i)}>
                    {d.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={apply}>
            <CalendarPlus className="mr-2 h-4 w-4" /> Apply template
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
