/* Per-area data source. Flipping one entry from "demo" to "live" moves that area to the real
   API client and leaves every other area on demo data (AHM-154, criterion 4). */
import { createDemoClient } from "./client";
import { getMoneyStatement } from "@/modules/business-performance/money-statement.api";
import { moneyDataFromResponse, moneyRowsFromResponse } from "./live-money";
import type { AreaKey, DemoClient, Scenario } from "./types";

export type DataSource = "demo" | "live";

export const AREA_SOURCES: Record<AreaKey, DataSource> = {
  home: "demo", advisor: "demo", ads: "demo", tracking: "demo", products: "demo", customers: "demo",
  money: "demo", orders: "demo", reports: "demo", connections: "demo", settings: "demo",
};

/** The real API client implements the same interface. Each domain project replaces its methods. */
/** Areas that can show the store's real data when the merchant picks "Live store" in the switch. Everything else stays on demo data. */
export const LIVE_AREAS: ReadonlySet<AreaKey> = new Set<AreaKey>(["money"]);

export function createLiveClient(storeId?: string | null): DemoClient {
  const liveMeta = (range: { from: string; to: string }, currency: string, timezone: string) => ({ dataMode: "LIVE" as const, scenario: "no-courier" as const, currency, timezone, range });
  const needStore = () => { if (!storeId) throw new Error("Choose a store to see live data."); return storeId; };
  const notReady = (name: string) => () => Promise.reject(new Error(`Live data for ${name} is not connected yet.`));
  const base: DemoClient = {
    home: notReady("home"), advisor: notReady("advisor"), ads: notReady("ads"), regions: notReady("regions"), tracking: notReady("tracking"), trackingDetail: notReady("trackingDetail"), sessions: notReady("sessions"), sessionDetail: notReady("sessionDetail"), products: notReady("products"), productDetail: notReady("productDetail"),
    customers: notReady("customers"), money: notReady("money"), moneyTable: notReady("moneyTable"), orders: notReady("orders"), ordersList: notReady("ordersList"), orderDetail: notReady("orderDetail"), delivery: notReady("delivery"), reports: notReady("reports"), reportLibrary: notReady("reportLibrary"), savedViews: notReady("savedViews"), schedules: notReady("schedules"), dataQuality: notReady("dataQuality"),
    syncHealth: notReady("syncHealth"), connections: notReady("connections"), aiClients: notReady("aiClients"), setupChecklist: notReady("setupChecklist"), settings: notReady("settings"), settingsDetail: notReady("settingsDetail"),
  };
  return {
    ...base,
    async money(range) {
      const res = await getMoneyStatement(needStore(), { from: range.from, to: range.to, groupBy: "day", compare: false });
      return { data: moneyDataFromResponse(res), meta: liveMeta(range, res.currency, res.range.timezone) };
    },
    async moneyTable(range, granularity) {
      const res = await getMoneyStatement(needStore(), { from: range.from, to: range.to, groupBy: granularity, compare: false });
      return { data: moneyRowsFromResponse(res), meta: liveMeta(range, res.currency, res.range.timezone) };
    },
  };
}

export function isDemoArea(area: AreaKey, sources: Record<AreaKey, DataSource> = AREA_SOURCES) {
  return sources[area] === "demo";
}

export function clientForArea(area: AreaKey, scenario: Scenario, today: string, sources: Record<AreaKey, DataSource> = AREA_SOURCES, live?: { storeId: string | null }): DemoClient {
  if (live && LIVE_AREAS.has(area)) return createLiveClient(live.storeId);
  return sources[area] === "live" ? createLiveClient(live?.storeId) : createDemoClient(scenario, today);
}
