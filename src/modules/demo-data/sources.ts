/* Per-area data source. Flipping one entry from "demo" to "live" moves that area to the real
   API client and leaves every other area on demo data (AHM-154, criterion 4). */
import { createDemoClient } from "./client";
import type { AreaKey, DemoClient, Scenario } from "./types";

export type DataSource = "demo" | "live";

export const AREA_SOURCES: Record<AreaKey, DataSource> = {
  home: "demo", advisor: "demo", ads: "demo", tracking: "demo", products: "demo", customers: "demo",
  money: "demo", orders: "demo", reports: "demo", connections: "demo", settings: "demo",
};

/** The real API client implements the same interface. Each domain project replaces its methods. */
export function createLiveClient(): DemoClient {
  const notReady = (name: string) => () => Promise.reject(new Error(`Live data for ${name} is not connected yet.`));
  return {
    home: notReady("home"), advisor: notReady("advisor"), ads: notReady("ads"), regions: notReady("regions"), tracking: notReady("tracking"), trackingDetail: notReady("trackingDetail"), sessions: notReady("sessions"), sessionDetail: notReady("sessionDetail"), products: notReady("products"), productDetail: notReady("productDetail"),
    customers: notReady("customers"), money: notReady("money"), moneyTable: notReady("moneyTable"), orders: notReady("orders"), ordersList: notReady("ordersList"), orderDetail: notReady("orderDetail"), delivery: notReady("delivery"), reports: notReady("reports"), reportLibrary: notReady("reportLibrary"), savedViews: notReady("savedViews"), schedules: notReady("schedules"), dataQuality: notReady("dataQuality"),
    syncHealth: notReady("syncHealth"), connections: notReady("connections"), aiClients: notReady("aiClients"), setupChecklist: notReady("setupChecklist"), settings: notReady("settings"), settingsDetail: notReady("settingsDetail"),
  };
}

export function isDemoArea(area: AreaKey, sources: Record<AreaKey, DataSource> = AREA_SOURCES) {
  return sources[area] === "demo";
}

export function clientForArea(area: AreaKey, scenario: Scenario, today: string, sources: Record<AreaKey, DataSource> = AREA_SOURCES): DemoClient {
  return sources[area] === "live" ? createLiveClient() : createDemoClient(scenario, today);
}
