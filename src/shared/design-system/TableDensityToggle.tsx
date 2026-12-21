"use client";

import { useEffect, useSyncExternalStore } from "react";

/* Row density is one choice for every table, kept on this device. It is an attribute on the page (data-table-density), so a table does not need to be a client component to follow it. */
const KEY = "metrico:table-density";
type Density = "comfortable" | "compact";
const listeners = new Set<() => void>();
const read = (): Density => { try { return window.localStorage.getItem(KEY) === "compact" ? "compact" : "comfortable"; } catch { return "comfortable"; } };
const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; };
const apply = (d: Density) => { document.documentElement.setAttribute("data-table-density", d); };
const set = (d: Density) => { try { window.localStorage.setItem(KEY, d); } catch { /* the choice just is not remembered */ } apply(d); listeners.forEach((f) => f()); };

export function TableDensityToggle() {
  const density = useSyncExternalStore(subscribe, read, () => "comfortable" as Density);
  useEffect(() => { apply(density); }, [density]);
  return (
    <div className="mx-table-tools">
      <button type="button" className="mx-table-density" aria-pressed={density === "compact"} onClick={() => set(density === "compact" ? "comfortable" : "compact")}>{density === "compact" ? "Compact rows" : "Comfortable rows"}</button>
    </div>
  );
}
