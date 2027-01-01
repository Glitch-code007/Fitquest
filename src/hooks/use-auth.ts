"use client";

import { useSyncExternalStore, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFitQuest } from "@/store/useFitQuest";

const emptySubscribe = () => () => {};

/** SSR-safe mount detection without setting state in an effect. */
export function useHydrated(): boolean {
  const hydrated = useFitQuest((s) => s.hydrated);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  return hydrated && mounted;
}

/**
 * Client-side route guard for the authenticated area.
 * Returns `{ ready }` — render children only when ready is true.
 */
export function useRequireAuth(): { ready: boolean; userId: string | null } {
  const router = useRouter();
  const hydrated = useHydrated();
  const currentUserId = useFitQuest((s) => s.currentUserId);

  useEffect(() => {
    if (hydrated && !currentUserId) {
      router.replace("/login");
    }
  }, [hydrated, currentUserId, router]);

  return { ready: hydrated && !!currentUserId, userId: currentUserId };
}
