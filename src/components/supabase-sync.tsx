"use client";

import { useEffect, useRef } from "react";
import { useFitQuest } from "@/store/useFitQuest";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchWorkspace, pushWorkspace, mergeWorkspaces, isRemoteWorkspaceEmpty, stableStringify } from "@/lib/supabase/sync";
import type { UserWorkspace } from "@/types";

type SupabaseUserLike = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
};

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Bridges Supabase Auth session to the local Zustand store and syncs the
 * active workspace to Supabase Postgres. Local-first: the UI always reads the
 * Zustand store; this component mirrors it to the cloud when configured.
 */
export function SupabaseSync() {
  const hydrated = useFitQuest((s) => s.hydrated);
  const syncingRef = useRef(false);
  const lastPushedRef = useRef<string>("");
  const lastSyncedRef = useRef<UserWorkspace | null>(null);
  const userIdRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured()) return;
    const supabase = createClient();
    if (!supabase) return;

    let cancelled = false;

    async function applySession(sessionUser: SupabaseUserLike | null) {
      if (cancelled) return;
      if (!sessionUser) {
        const cur = useFitQuest.getState().currentUserId;
        if (cur && cur.startsWith("sb_")) {
          userIdRef.current = null;
          lastSyncedRef.current = null;
          lastPushedRef.current = "";
          useFitQuest.getState().logout();
        }
        return;
      }
      const mappedId = `sb_${sessionUser.id}`;
      const email = sessionUser.email ?? "";
      const meta = sessionUser.user_metadata ?? {};
      const metaStr = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : "");
      const name =
        metaStr("full_name") || metaStr("name") || metaStr("user_name") || email.split("@")[0] || "Athlete";
      const avatar =
        metaStr("avatar_url") || metaStr("picture") || name.slice(0, 2).toUpperCase();

      const state = useFitQuest.getState();
      useFitQuest.getState().ensureCloudUser({ id: mappedId, email, name, avatar });

      try {
        const remote = await fetchWorkspace(supabase!, sessionUser.id);
        const currentLocal = useFitQuest.getState().workspaces[mappedId];
        let finalWs: UserWorkspace | undefined = currentLocal;

        const guestId = state.currentUserId;
        const guestWs = guestId && !guestId.startsWith("sb_") ? state.workspaces[guestId] : null;
        const guestHasData =
          guestWs &&
          (guestWs.sessions.length > 0 ||
            guestWs.activity.length > 0 ||
            guestWs.goals.length > 0 ||
            guestWs.weightLog.length > 0 ||
            guestWs.achievements.length > 0 ||
            guestWs.customRewards.length > 0 ||
            guestWs.customExercises.length > 0);

        if (remote && !isRemoteWorkspaceEmpty(remote)) {
          let merged = mergeWorkspaces(remote, currentLocal);
          if (guestHasData && guestId !== mappedId) {
            merged = mergeWorkspaces(merged, guestWs);
          }
          finalWs = merged;
          useFitQuest.getState().replaceWorkspace(mappedId, merged);
        } else if (guestHasData && guestId !== mappedId) {
          const migrated: UserWorkspace = {
            ...guestWs,
            profile: {
              ...guestWs.profile,
              email: email || guestWs.profile.email,
              name: name || guestWs.profile.name,
              avatar:
                avatar.length <= 2
                  ? avatar
                  : guestWs.profile.avatar || name.slice(0, 2).toUpperCase(),
            },
            isDemo: false,
          };
          finalWs = migrated;
          useFitQuest.getState().replaceWorkspace(mappedId, migrated);
        } else if (remote) {
          finalWs = currentLocal;
        }

        if (finalWs) {
          try {
            const synced = await pushWorkspace(supabase!, sessionUser.id, finalWs, remote ?? undefined);
            lastPushedRef.current = stableStringify(synced);
            lastSyncedRef.current = synced;
            if (!cancelled) {
              useFitQuest.getState().replaceWorkspace(mappedId, synced);
            }
          } catch (e) {
            console.warn("Initial cloud sync failed:", errorMessage(e));
          }
        }
      } catch (e) {
        console.warn("Cloud fetch failed:", errorMessage(e));
      }

      if (useFitQuest.getState().currentUserId !== mappedId) {
        useFitQuest.setState({ currentUserId: mappedId });
      }
      userIdRef.current = sessionUser.id;
      useFitQuest.getState().markUserProvider(mappedId, "google");
    }

    supabase.auth.getSession().then(({ data }) => {
      void applySession(data.session?.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session?.user ?? null);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured()) return;
    const supabase = createClient();
    if (!supabase) return;

    const flush = async (uid: string): Promise<void> => {
      if (syncingRef.current) {
        timerRef.current = setTimeout(() => void flush(uid), 1200);
        return;
      }
      if (!userIdRef.current) {
        const { data } = await supabase.auth.getSession();
        const su = data.session?.user;
        if (!su) return;
        userIdRef.current = su.id;
      }
      const real = userIdRef.current;
      if (!real) return;
      const current = useFitQuest.getState().workspaces[uid];
      if (!current) return;
      const serialized = stableStringify(current);
      if (serialized === lastPushedRef.current) return;
      syncingRef.current = true;
      try {
        const synced = await pushWorkspace(supabase!, real, current, lastSyncedRef.current ?? undefined);
        lastPushedRef.current = stableStringify(synced);
        lastSyncedRef.current = synced;
        const after = useFitQuest.getState().workspaces[uid];
        if (after && stableStringify(after) === serialized && useFitQuest.getState().currentUserId === uid) {
          useFitQuest.getState().replaceWorkspace(uid, synced);
        }
      } catch (e) {
        console.warn("Cloud sync push failed:", errorMessage(e));
        lastPushedRef.current = serialized;
      } finally {
        syncingRef.current = false;
      }
    };

    const unsub = useFitQuest.subscribe((state, prev) => {
      const uid = state.currentUserId;
      if (!uid || !uid.startsWith("sb_")) return;
      const ws = state.workspaces[uid];
      const prevWs = prev.workspaces[uid];
      if (!ws || ws === prevWs) return;
      if (stableStringify(ws) === lastPushedRef.current) return;

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flush(uid), 1200);
    });

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [hydrated]);

  return null;
}
