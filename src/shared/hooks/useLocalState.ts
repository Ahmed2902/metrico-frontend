"use client";

import { useCallback, useEffect, useState } from "react";

/** State kept in this browser tab only, for demo-data screens (status changes, drafts, links). Falls back to memory when storage is blocked. */
export function useLocalState<T>(key: string, initial: T): [T, (updater: (current: T) => T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try { const raw = window.sessionStorage.getItem(key); if (raw) setValue(JSON.parse(raw) as T); else setValue(initial); } catch { setValue(initial); }
    // initial is a literal default per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const update = useCallback((updater: (current: T) => T) => {
    setValue((current) => {
      const next = updater(current);
      try { window.sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* memory only */ }
      return next;
    });
  }, [key]);
  return [value, update];
}
