"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Scenario } from "./types";

const EVENT = "metrico-demo-scenario";
const memory = new Map<string, Scenario>();
const key = (storeId: string | null | undefined) => `metrico:demo-scenario:${storeId ?? "none"}`;

export function readScenario(storeId?: string | null): Scenario {
  try {
    const raw = window.sessionStorage.getItem(key(storeId));
    if (raw === "bosta" || raw === "no-courier") return raw;
  } catch { /* storage blocked: use memory */ }
  return memory.get(key(storeId)) ?? "no-courier";
}
export function saveScenario(storeId: string | null | undefined, scenario: Scenario) {
  memory.set(key(storeId), scenario);
  try { window.sessionStorage.setItem(key(storeId), scenario); } catch { /* memory fallback */ }
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", listener); };
}

/** Demo scenario for the current store: Store A (no courier) or Store B (Bosta). */
export function useDemoScenario(storeId: string | null | undefined): [Scenario, (next: Scenario) => void] {
  const scenario = useSyncExternalStore(subscribe, () => readScenario(storeId), () => "no-courier" as Scenario);
  const set = useCallback((next: Scenario) => saveScenario(storeId, next), [storeId]);
  return [scenario, set];
}
