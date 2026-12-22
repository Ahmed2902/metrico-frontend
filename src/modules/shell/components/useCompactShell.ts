"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 960px)";

/** True where the sidebar is a drawer (the same width the shell CSS uses). */
export function useCompactShell() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(QUERY);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
