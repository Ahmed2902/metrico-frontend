"use client";

import { noteShownSource } from "@/modules/demo/demo-mode";
import { useCallback, useSyncExternalStore } from "react";
import type { Scenario } from "./types";
import { useSession } from "@/modules/session/SessionProvider";
import { useDemoAllowed } from "./dev-store";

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

/* Which data a screen shows: the store's real data (default) or the demo stores, which are opt-in from Settings and only for demos. */
export type DataSourceChoice = "demo" | "live";
const sourceMemory = new Map<string, DataSourceChoice>();
const sourceKey = (storeId: string | null | undefined) => `metrico:data-source:${storeId ?? "none"}`;
export function readDataSource(storeId?: string | null, fallback: DataSourceChoice = "live"): DataSourceChoice {
  try { const raw = window.sessionStorage.getItem(sourceKey(storeId)); if (raw === "live" || raw === "demo") return raw; } catch { /* use memory */ }
  return sourceMemory.get(sourceKey(storeId)) ?? fallback;
}
export function saveDataSource(storeId: string | null | undefined, source: DataSourceChoice) {
  sourceMemory.set(sourceKey(storeId), source);
  try { window.sessionStorage.setItem(sourceKey(storeId), source); } catch { /* memory fallback */ }
  window.dispatchEvent(new Event(EVENT));
}
export function useDataSource(storeId: string | null | undefined): [DataSourceChoice, (next: DataSourceChoice) => void] {
  const { store } = useSession();
  // Real data is the default for a store with a connected Shopify store. Without one there is nothing real to show, so it starts on demo data. A choice the person made wins.
  const fallback: DataSourceChoice = store && store.id === storeId && store.shopifyConnection?.status !== "ACTIVE" ? "demo" : "live";
  const stored = useSyncExternalStore(subscribe, () => readDataSource(storeId, fallback), () => "live" as DataSourceChoice);
  const set = useCallback((next: DataSourceChoice) => saveDataSource(storeId, next), [storeId]);
  // Demo data is only for development stores. A real store always shows its real data, whatever was stored before.
  const allowed = useDemoAllowed(storeId);
  const shown: DataSourceChoice = allowed ? stored : store && store.id === storeId ? "live" : stored;
  if (storeId && store?.id === storeId && typeof window !== "undefined") noteShownSource(storeId, shown);
  return [shown, set];
}

/* The one switch the person sees: three choices. Demo data with no courier, demo data with a courier (Bosta), and real data. It is two stored values
   underneath (which data, and which demo store), so every screen keeps reading the same two. */
export type DataChoice = "demo-no-courier" | "demo-courier" | "real";
export const DATA_CHOICES: { id: DataChoice; label: string; demo: boolean }[] = [
  { id: "demo-no-courier", label: "Demo · no courier", demo: true },
  { id: "demo-courier", label: "Demo · courier (Bosta)", demo: true },
  { id: "real", label: "Real data", demo: false },
];
export const choiceOf = (source: DataSourceChoice, scenario: Scenario): DataChoice => (source === "live" ? "real" : scenario === "bosta" ? "demo-courier" : "demo-no-courier");
export function useDataChoice(storeId: string | null | undefined): [DataChoice, (next: DataChoice) => void] {
  const [source, setSource] = useDataSource(storeId);
  const [scenario, setScenario] = useDemoScenario(storeId);
  const set = useCallback((next: DataChoice) => {
    if (next === "real") { setSource("live"); return; }
    setScenario(next === "demo-courier" ? "bosta" : "no-courier");
    setSource("demo");
  }, [setSource, setScenario]);
  return [choiceOf(source, scenario), set];
}
