"use client";

import * as React from "react";
import { useCurrentWorkspace } from "@/store/useFitQuest";
import { THEME_VARIABLES, type ThemeId } from "@/lib/themes";

const VARIABLE_KEYS = Object.keys(THEME_VARIABLES.midnight);

export function ThemeApplier() {
  const theme = useCurrentWorkspace()?.settings.theme ?? "midnight";

  React.useEffect(() => {
    const variables = THEME_VARIABLES[theme as ThemeId] ?? THEME_VARIABLES.midnight;
    const root = document.documentElement;
    for (const key of VARIABLE_KEYS) {
      root.style.setProperty(`--${key}`, variables[key]);
    }
  }, [theme]);

  return null;
}
