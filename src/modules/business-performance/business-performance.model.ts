import type {
  BusinessPerformance,
  RevenueState,
  StateCell,
  SyncAlert,
  SyncHealth,
  SyncProvider,
  TimelineBucket,
} from "./business-performance.api";

/** Business Performance is Phase 1 (Shopify only): courier states exist in the contract but are not built yet. */
export const STATE_LABEL: Record<RevenueState, string> = {
  ASSUMED: "Assumed",
  PENDING_UNVERIFIED: "Pending verification",
  DELIVERED: "Courier-confirmed",
  EXCLUDED: "Excluded",
  UNKNOWN: "Unknown",
};

/** The server's label for a state when it sends one, otherwise ours. Delivered revenue always reads "Courier-confirmed". */
export function stateLabel(state: RevenueState, labels?: Partial<Record<RevenueState, string>> | null): string {
  return labels?.[state] ?? STATE_LABEL[state];
}

export const STATE_HELP: Record<RevenueState, string> = {
  ASSUMED: "Counted from the Shopify order date, because no courier is connected.",
  PENDING_UNVERIFIED: "Courier connected, outcome not confirmed yet.",
  DELIVERED: "Confirmed delivered by a courier.",
  EXCLUDED: "Test, cancelled or returned orders.",
  UNKNOWN: "Required order facts are missing, so this is not counted as revenue.",
};

const STATE_ORDER: RevenueState[] = ["ASSUMED", "PENDING_UNVERIFIED", "DELIVERED", "EXCLUDED", "UNKNOWN"];

export type MoneyReading = {
  /** Text for the main value. "Unknown" when nothing can be said. Never a silent 0. */
  text: string;
  /** Orders in this reading whose amount is missing; shown as a caveat, never added as 0. */
  unknownOrders: number;
  known: boolean;
};

export function readMoney(cell: StateCell | undefined, format: (amount: number) => string): MoneyReading {
  if (!cell) return { text: "No orders", unknownOrders: 0, known: true };
  // Every order in the cell has a missing amount: the sum is Unknown, not 0.
  if (cell.orders > 0 && cell.unknownAmountOrders === cell.orders) {
    return { text: "Unknown", unknownOrders: cell.unknownAmountOrders, known: false };
  }
  return { text: format(cell.amount), unknownOrders: cell.unknownAmountOrders, known: true };
}

export function readExpected(
  expected: { amount: number; unknownAmountOrders: number },
  format: (amount: number) => string,
): MoneyReading {
  // An expected amount of 0 with unknown-amount orders means nothing is known, not "zero revenue".
  if (expected.amount === 0 && expected.unknownAmountOrders > 0) {
    return { text: "Unknown", unknownOrders: expected.unknownAmountOrders, known: false };
  }
  return { text: format(expected.amount), unknownOrders: expected.unknownAmountOrders, known: true };
}

export function unknownCaveat(count: number): string | null {
  if (count <= 0) return null;
  return `${count} ${count === 1 ? "order has" : "orders have"} no amount and ${count === 1 ? "is" : "are"} not included.`;
}

export type StateRow = { state: RevenueState; label: string; help: string; orders: number; money: MoneyReading };

/** Only states that occurred are listed, in a fixed order. Absent states are not invented as zero rows. */
export function stateRows(data: BusinessPerformance, format: (amount: number) => string): StateRow[] {
  return STATE_ORDER.filter((state) => data.revenue.byState[state]).map((state) => {
    const cell = data.revenue.byState[state]!;
    return { state, label: STATE_LABEL[state], help: STATE_HELP[state], orders: cell.orders, money: readMoney(cell, format) };
  });
}

export type TrendPoint = { date: string; amount: number; unknownOrders: number; orders: number };

/** A day with only missing amounts is Unknown, not a currency zero. */
export function readDay(point: TrendPoint, format: (amount: number) => string): MoneyReading {
  if (point.amount === 0 && point.unknownOrders > 0) {
    return { text: "Unknown", unknownOrders: point.unknownOrders, known: false };
  }
  return { text: format(point.amount), unknownOrders: point.unknownOrders, known: true };
}

export function trendPoints(buckets: TimelineBucket[]): TrendPoint[] {
  return [...buckets]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((bucket) => ({
      date: bucket.date,
      amount: bucket.expectedAmount,
      unknownOrders: bucket.expectedUnknownAmountOrders,
      orders: Object.entries(bucket.byState).reduce(
        (sum, [state, cell]) => (state === "EXCLUDED" || state === "UNKNOWN" || !cell ? sum : sum + cell.orders),
        0,
      ),
    }));
}

export type DataQualityNote = { id: string; tone: "warn" | "info"; text: string };

export function dataQualityNotes(data: BusinessPerformance): DataQualityNote[] {
  const notes: DataQualityNote[] = [];
  if (data.orders.otherCurrency > 0) {
    notes.push({
      id: "other-currency",
      tone: "warn",
      text: `${data.orders.otherCurrency} ${data.orders.otherCurrency === 1 ? "order is" : "orders are"} in another currency and left out of the ${data.currency} totals. Currencies are never added together.`,
    });
  }
  if (data.orders.demandUnknown > 0) {
    notes.push({
      id: "demand-unknown",
      tone: "warn",
      text: `${data.orders.demandUnknown} ${data.orders.demandUnknown === 1 ? "order" : "orders"} could not be classified, so ${data.orders.demandUnknown === 1 ? "its" : "their"} demand is Unknown.`,
    });
  }
  if (data.orders.excludedTest > 0) {
    notes.push({
      id: "test-orders",
      tone: "info",
      text: `${data.orders.excludedTest} test ${data.orders.excludedTest === 1 ? "order is" : "orders are"} excluded.`,
    });
  }
  if (data.revenue.byState.ASSUMED && !data.revenue.byState.DELIVERED) {
    notes.push({
      id: "assumed-basis",
      tone: "info",
      text: "Revenue is Assumed from Shopify order dates. Connect a courier to confirm deliveries.",
    });
  }
  return notes;
}

export function isEmpty(data: BusinessPerformance) {
  return data.orders.total === 0;
}

// ---------- Sync health ----------

export const PROVIDER_LABEL: Record<SyncProvider, string> = {
  SHOPIFY: "Shopify",
  META: "Meta Ads",
  TIKTOK: "TikTok Ads",
  GOOGLE_ADS: "Google Ads",
};

export const ALERT_LABEL: Record<SyncAlert, string> = {
  NEVER_SYNCED: "Has not synced yet",
  STALE: "Data is more than 26 hours old",
  NOT_ACTIVE: "Connection needs attention",
  BUDGET_PAUSED: "Paused until the daily read budget resets",
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

export type SyncSummary = { tone: "good" | "warn"; headline: string };

export function syncSummary(health: SyncHealth): SyncSummary {
  if (health.integrations.length === 0) return { tone: "warn", headline: "No integrations are connected yet." };
  if (health.alertCount === 0) return { tone: "good", headline: "All connected integrations are up to date." };
  return {
    tone: "warn",
    headline: `${health.alertCount} ${health.alertCount === 1 ? "alert needs" : "alerts need"} attention.`,
  };
}

/** Supabase plan usage has no official telemetry yet, so it is always shown as Unknown, never zero. */
export function supabaseLine(health: SyncHealth): string {
  return health.supabase.status === "UNKNOWN" ? "Unknown. No official usage reading is available yet." : "Unknown";
}
