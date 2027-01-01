"use client";

import * as React from "react";
import {
  User,
  Database,
  Download,
  Upload,
  RotateCcw,
  Eraser,
  LogOut,
  Sparkles,
  Cloud,
} from "lucide-react";
import { useCurrentWorkspace, useFitQuest } from "@/store/useFitQuest";
import { PageHeader, ConfirmDialog } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { THEMES } from "@/lib/themes";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function SettingsPage() {
  const ws = useCurrentWorkspace();
  const router = useRouter();
  const updateProfile = useFitQuest((s) => s.updateProfile);
  const updateSettings = useFitQuest((s) => s.updateSettings);
  const resetAllData = useFitQuest((s) => s.resetAllData);
  const clearSampleData = useFitQuest((s) => s.clearSampleData);
  const importData = useFitQuest((s) => s.importData);
  const logout = useFitQuest((s) => s.logout);

  const [confirmReset, setConfirmReset] = React.useState(false);
  const [confirmSample, setConfirmSample] = React.useState(false);

  // Local form state for profile �?" initialised lazily from the workspace.
  const [profile, setProfile] = React.useState(() => ({
    name: ws?.profile.name ?? "Athlete",
    email: ws?.profile.email ?? "",
    avatar: ws?.profile.avatar ?? "A",
    heightCm: ws?.profile.heightCm ?? 178,
    weightKg: ws?.profile.weightKg ?? 80,
    age: ws?.profile.age ?? 28,
    goalWeightKg: ws?.profile.goalWeightKg ?? 75,
    units: (ws?.profile.units ?? "metric") as "metric" | "imperial",
  }));

  if (!ws) return null;
  const cloudMode = isSupabaseConfigured() && (useFitQuest.getState().currentUserId ?? "").startsWith("sb_");

  function saveProfile() {
    updateProfile({
      name: profile.name.trim() || "Athlete",
      email: profile.email.trim(),
      avatar: profile.avatar.startsWith("http")
        ? profile.avatar
        : (profile.avatar || profile.name || "A").slice(0, 2).toUpperCase(),
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      age: profile.age,
      goalWeightKg: profile.goalWeightKg,
      units: profile.units,
    });
    toast.success("Profile saved");
  }

  function exportData() {
    const json = useFitQuest.getState().exportData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fitquest-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Export downloaded");
  }

  function importFromText(text: string) {
    const res = importData(text);
    if (res.ok) toast.success("Data imported");
    else toast.error(res.error ?? "Import failed");
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") importFromText(reader.result);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your profile, appearance and account data."
      />

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="profile">
            <User className="mr-2 h-4 w-4" /> Profile
          </TabsTrigger>
          <TabsTrigger value="data">
            <Database className="mr-2 h-4 w-4" /> Data
          </TabsTrigger>
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile" className="panel mt-4 space-y-6 p-6">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl border border-border bg-white/5 font-display text-lg font-bold">
              {profile.avatar.startsWith("http") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar} alt={profile.name} className="h-full w-full object-cover" />
              ) : (
                profile.avatar || profile.name?.slice(0, 2).toUpperCase() || "A"
              )}
            </div>
            <div className="flex-1 space-y-2">
              <Label htmlFor="p-avatar">
                {profile.avatar.startsWith("http") ? "Google avatar" : "Avatar initials"}
              </Label>
              {profile.avatar.startsWith("http") ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setProfile((p) => ({ ...p, avatar: (p.name || "A").slice(0, 2).toUpperCase() }))
                  }
                >
                  Use initials instead
                </Button>
              ) : (
                <Input
                  id="p-avatar"
                  maxLength={2}
                  value={profile.avatar}
                  onChange={(e) => setProfile((p) => ({ ...p, avatar: e.target.value.toUpperCase() }))}
                  placeholder="AC"
                  className="max-w-24"
                />
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="p-name">Name</Label>
              <Input id="p-name" value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-email">Email</Label>
              <Input id="p-email" type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-height">Height (cm)</Label>
              <Input id="p-height" type="number" min={0} value={profile.heightCm} onChange={(e) => setProfile((p) => ({ ...p, heightCm: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-weight">Current weight (kg)</Label>
              <Input id="p-weight" type="number" min={0} step="0.1" value={profile.weightKg} onChange={(e) => setProfile((p) => ({ ...p, weightKg: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-goal">Goal weight (kg)</Label>
              <Input id="p-goal" type="number" min={0} step="0.1" value={profile.goalWeightKg} onChange={(e) => setProfile((p) => ({ ...p, goalWeightKg: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-age">Age</Label>
              <Input id="p-age" type="number" min={0} value={profile.age} onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label>Units</Label>
              <Select value={profile.units} onValueChange={(v) => setProfile((p) => ({ ...p, units: v as "metric" | "imperial" }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover">
                  <SelectItem value="metric">Metric (kg, cm)</SelectItem>
                  <SelectItem value="imperial">Imperial (lb, ft)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div>
              <h3 className="font-display font-semibold">Appearance</h3>
              <p className="text-sm text-muted-foreground">
                Change the background and accent colors across the app. Saved automatically.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {THEMES.map((theme) => {
                const active = ws.settings.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => updateSettings({ theme: theme.id })}
                    aria-pressed={active}
                    title={theme.description}
                    className={cn(
                      "edge-transition rounded-lg border border-border bg-card/60 p-3 text-left transition-colors hover:bg-foreground/5",
                      active && "border-foreground/60 bg-foreground/10"
                    )}
                  >
                    <span
                      className="mb-2 block h-8 w-full rounded-md border border-border"
                      style={{ background: theme.swatch }}
                    />
                    <span className="block text-sm font-medium">{theme.name}</span>
                    <span className="block text-xs text-muted-foreground">{theme.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={saveProfile}>Save profile</Button>
          </div>
        </TabsContent>

        {/* Data */}
        <TabsContent value="data" className="panel mt-4 space-y-6 p-6">
          <div>
            <h3 className="font-display font-semibold">Your data</h3>
            <p className="text-sm text-muted-foreground">
              {cloudMode
                ? "Signed in with Google. Your progress syncs to Supabase and is also cached locally for resilience."
                : "FITQUEST stores everything locally in this browser. Export a backup or reset your account."}
            </p>
            {cloudMode ? (
              <p className="mt-2 inline-flex items-center gap-2 rounded-md border border-border bg-white/5 px-2.5 py-1.5 text-xs text-muted-foreground">
                <Cloud className="h-3.5 w-3.5" /> Cloud sync active ({ws.profile.email || "Google account"})
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
              <div>
                <p className="text-sm font-medium">Export data</p>
                <p className="text-xs text-muted-foreground">Download a JSON backup</p>
              </div>
              <Button variant="outline" size="sm" onClick={exportData}>
                <Download className="mr-2 h-4 w-4" /> Export
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
              <div>
                <p className="text-sm font-medium">Import data</p>
                <p className="text-xs text-muted-foreground">Restore from a JSON file</p>
              </div>
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-white/5">
                  <Upload className="h-4 w-4" /> Import
                </span>
                <input type="file" accept="application/json" className="sr-only" onChange={onFileChange} />
              </label>
            </div>
          </div>

          {ws.isDemo ? (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-white/25 bg-white/5 p-4">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="h-4 w-4" /> Remove demo sample data
                </p>
                <p className="text-xs text-muted-foreground">Clears the bundled demonstration sessions and activity.</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setConfirmSample(true)}>
                <Eraser className="mr-2 h-4 w-4" /> Clear
              </Button>
            </div>
          ) : null}

          <Separator />

          <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
            <p className="text-sm font-medium text-destructive">Danger zone</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Resetting wipes your sessions, goals, progress and rewards for this account.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="mr-2 h-4 w-4" /> Reset all data
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  if (isSupabaseConfigured()) {
                    const supabase = createClient();
                    if (supabase) await supabase.auth.signOut();
                  }
                  logout();
                  router.replace("/login");
                }}
              >
                <LogOut className="mr-2 h-4 w-4" /> Log out
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset all data?"
        description="This permanently deletes your sessions, goals, progress, points and rewards. This cannot be undone."
        confirmLabel="Reset everything"
        destructive
        onConfirm={() => {
          resetAllData();
          toast.success("All data reset");
        }}
      />
      <ConfirmDialog
        open={confirmSample}
        onOpenChange={setConfirmSample}
        title="Clear demo sample data?"
        description="Removes the bundled demonstration sessions and related activity."
        confirmLabel="Clear sample data"
        destructive
        onConfirm={() => {
          clearSampleData();
          toast.success("Sample data cleared");
        }}
      />
    </div>
  );
}
