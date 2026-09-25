import type { AnalyticsWindow } from "./analytics.types";

export type ProductInventoryHistory = {
  window: AnalyticsWindow;
  product: { id: string; title: string };
  methodology: "LATEST_DAILY_VARIANT_LOCATION_SNAPSHOT_SUM";
  points: Array<{
    date: string;
    available: number;
    onHand: number;
    incoming: number;
    committed: number;
  }>;
};
