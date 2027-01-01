"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFitQuest } from "@/store/useFitQuest";
import { useHydrated } from "@/hooks/use-auth";
import { FullScreenLoader } from "@/components/full-screen-loader";

export default function RootPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const currentUserId = useFitQuest((s) => s.currentUserId);

  useEffect(() => {
    if (!hydrated) return;
    router.replace(currentUserId ? "/dashboard" : "/login");
  }, [hydrated, currentUserId, router]);

  return <FullScreenLoader label="Starting FITQUEST…" />;
}
