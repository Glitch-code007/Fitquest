"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useFitQuest } from "@/store/useFitQuest";
import { ACHIEVEMENTS } from "@/data/achievements";
import { getLevelProgress } from "@/lib/gamification";
import { ThemeApplier } from "@/components/theme-applier";
import { SupabaseSync } from "@/components/supabase-sync";

/** Triggers store rehydration on the client, after SSR. */
function StoreHydrator() {
  useEffect(() => {
    Promise.resolve(useFitQuest.persist.rehydrate()).finally(() => {
      useFitQuest.getState().setHydrated(true);
    });
  }, []);
  return null;
}

/**
 * Re-evaluates achievements whenever the workspace changes and surfaces
 * level-up / achievement-unlock notifications. Safe against loops: the store
 * action is a no-op (no state write) when nothing new is unlocked.
 */
function ProgressWatcher() {
  const currentUserId = useFitQuest((s) => s.currentUserId);
  const prevLevel = useRef<number | null>(null);
  const prevUnlocked = useRef<Set<string>>(new Set());
  const initialized = useRef(false);

  useEffect(() => {
    initialized.current = false;
    prevLevel.current = null;
    prevUnlocked.current = new Set();

    const evaluate = () => {
      const state = useFitQuest.getState();
      if (!state.currentUserId) return;
      const ws = state.workspaces[state.currentUserId];
      if (!ws) return;

      state.processProgress();

      const next = useFitQuest.getState();
      const nws = next.workspaces[next.currentUserId!];
      if (!nws) return;

      const unlocked = new Set(nws.achievements.map((a) => a.id));
      const totalXp = nws.activity.reduce((s, a) => s + a.xp, 0);
      const level = getLevelProgress(totalXp).level;

      // Seed silently on first pass (or after switching accounts) so we don't
      // spam notifications for everything already earned.
      if (!initialized.current) {
        prevUnlocked.current = unlocked;
        prevLevel.current = level;
        initialized.current = true;
        return;
      }

      for (const id of unlocked) {
        if (!prevUnlocked.current.has(id)) {
          const def = ACHIEVEMENTS.find((a) => a.id === id);
          if (def) {
            toast.success(`Achievement unlocked — ${def.name}`, {
              description: `${def.description} (+${def.xpReward} XP)`,
            });
          }
        }
      }
      prevUnlocked.current = unlocked;

      if (prevLevel.current !== null && level > prevLevel.current) {
        toast(`Level Up! You reached level ${level}`, {
          description: "Keep pushing — new challenges await.",
        });
      }
      prevLevel.current = level;
    };

    evaluate();
    const unsub = useFitQuest.subscribe((state, prev) => {
      if (state.workspaces !== prev.workspaces || state.currentUserId !== prev.currentUserId) {
        evaluate();
      }
    });
    return unsub;
  }, [currentUserId]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" forcedTheme="dark" defaultTheme="dark" enableColorScheme={false}>
      <StoreHydrator />
      <SupabaseSync />
      <ThemeApplier />
      <ProgressWatcher />
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          classNames: {
            toast: "!bg-card !text-card-foreground !border-border",
            description: "!text-muted-foreground",
            actionButton: "!bg-primary !text-primary-foreground",
            cancelButton: "!bg-muted !text-muted-foreground",
          },
        }}
      />
    </ThemeProvider>
  );
}
