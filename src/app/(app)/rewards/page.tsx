"use client";

import * as React from "react";
import { Gift, Coins, Plus, Lock, PartyPopper, History } from "lucide-react";
import type { Reward } from "@/types";
import { REWARD_SHOP } from "@/data/rewards";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import { computeStats } from "@/lib/gamification";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { PageHeader, EmptyState, Chip } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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

const CATEGORIES = ["all", "rest", "food", "gear", "experience", "custom"] as const;
type CategoryFilter = (typeof CATEGORIES)[number];

const CATEGORY_LABEL: Record<string, string> = {
  all: "All rewards",
  rest: "Rest",
  food: "Food",
  gear: "Gear",
  experience: "Experience",
  custom: "Custom",
};

export default function RewardsPage() {
  const ws = useCurrentWorkspace();
  const redeemReward = useFitQuest((s) => s.redeemReward);
  const [filter, setFilter] = React.useState<CategoryFilter>("all");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);

  if (!ws) return null;
  const stats = computeStats(ws);

  const shop: Reward[] = [...REWARD_SHOP, ...ws.customRewards];
  const visible = filter === "all" ? shop : shop.filter((r) => r.category === filter);
  const history = [...ws.redemptions].sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt));

  function onRedeem(r: Reward) {
    setBusy(r.id);
    const res = redeemReward(r.id);
    setBusy(null);
    if (res.ok) toast.success(`Redeemed ${r.name}!`, { description: "Enjoy it — you've earned it." });
    else toast.error(res.error ?? "Could not redeem.");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rewards Shop"
        description="Convert points earned through training into real rewards you enjoy."
        actions={
          <>
            <Chip>
              <Coins className="h-3.5 w-3.5" /> {stats.pointsBalance.toLocaleString()} points
            </Chip>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Create reward
            </Button>
          </>
        }
      />

      {/* Balance */}
      <div className="panel grid gap-4 p-6 sm:grid-cols-3">
        <div>
          <p className="label-caps">Points balance</p>
          <p className="font-display text-3xl font-extrabold tabular-nums">{stats.pointsBalance.toLocaleString()}</p>
        </div>
        <div>
          <p className="label-caps">Points earned</p>
          <p className="font-display text-3xl font-bold tabular-nums">{stats.pointsEarned.toLocaleString()}</p>
        </div>
        <div>
          <p className="label-caps">Rewards redeemed</p>
          <p className="font-display text-3xl font-bold tabular-nums">{stats.redemptionCount}</p>
        </div>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setFilter(c)}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors",
              filter === c
                ? "border-white/40 bg-white/10 text-foreground"
                : "border-border text-muted-foreground hover:border-white/20 hover:text-foreground"
            )}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      {/* Shop grid */}
      {visible.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="No rewards in this category"
          description="Create your own reward or switch categories."
          action={
            <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
              Create reward
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((r) => {
            const affordable = stats.pointsBalance >= r.cost;
            return (
              <div key={r.id} className="panel flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-white/5">
                    <Gift className="h-4 w-4" />
                  </span>
                  <Badge variant="outline" className="border-border text-[0.65rem]">
                    {CATEGORY_LABEL[r.category] ?? r.category}
                  </Badge>
                </div>
                <div className="mt-4 flex-1">
                  <p className="font-display font-semibold">{r.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 font-display text-lg font-bold tabular-nums">
                    <Coins className="h-4 w-4 text-muted-foreground" />
                    {r.cost.toLocaleString()}
                  </span>
                  <Button
                    size="sm"
                    disabled={!affordable || busy === r.id}
                    onClick={() => onRedeem(r)}
                    className={cn("gap-1", affordable && "bg-white text-black hover:bg-white/90")}
                  >
                    {affordable ? (
                      <>
                        <PartyPopper className="h-4 w-4" /> Redeem
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" /> {r.cost - stats.pointsBalance} short
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* History */}
      {history.length > 0 ? (
        <div className="space-y-3">
          <h2 className="label-caps flex items-center gap-2">
            <History className="h-4 w-4" /> Redemption history
          </h2>
          <div className="panel divide-y divide-border">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{h.rewardName}</p>
                  <p className="text-xs text-muted-foreground">{h.redeemedAt.slice(0, 10)}</p>
                </div>
                <span className="shrink-0 tabular-nums text-muted-foreground">-{h.cost} pts</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <CreateRewardDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function CreateRewardDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addCustomReward = useFitQuest((s) => s.addCustomReward);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [cost, setCost] = React.useState(200);
  const [category, setCategory] = React.useState<Reward["category"]>("custom");

  function save() {
    if (!name.trim()) {
      toast.error("Give your reward a name.");
      return;
    }
    addCustomReward({
      name: name.trim(),
      description: description.trim() || "Custom reward",
      cost,
      category,
      icon: "Gift",
    });
    toast.success("Reward created");
    setName("");
    setDescription("");
    setCost(200);
    setCategory("custom");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Create a custom reward</DialogTitle>
          <DialogDescription>Define something worth training for.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rw-name">Name</Label>
            <Input id="rw-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. New running shoes" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rw-desc">Description</Label>
            <Textarea id="rw-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What makes this worth it…" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="rw-cost">Point cost</Label>
              <Input id="rw-cost" type="number" min={0} value={cost} onChange={(e) => setCost(Math.max(0, Number(e.target.value)))} />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as Reward["category"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  {(["rest", "food", "gear", "experience", "custom"] as const).map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>Create reward</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
