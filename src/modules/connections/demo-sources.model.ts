import type { SyncHealth, SyncProvider } from "@/modules/business-performance/business-performance.api";
import type { SourceBadge } from "./SourceCard";

/** What a demo source's card says, from the demo store's sync health. A source that is not listed there is not connected. */
export type DemoSourceState = { connected: boolean; badges: SourceBadge[]; lastSync: string | null; problem: string | null };

export function demoSourceState(health: Pick<SyncHealth, "integrations">, provider: SyncProvider): DemoSourceState {
  const row = health.integrations.find((i) => i.provider === provider);
  if (!row) return { connected: false, badges: [{ label: "Not connected", tone: "neutral" }], lastSync: null, problem: null };
  const stale = row.freshness === "STALE";
  const badge: SourceBadge = row.connectionStatus !== "ACTIVE" ? { label: "Reconnect needed", tone: "warning" } : stale ? { label: "Needs attention", tone: "warning" } : { label: "Connected", tone: "success" };
  return {
    connected: true,
    badges: [badge],
    lastSync: row.lastSuccessAt ?? null,
    problem: stale ? "The last sync is more than a day old, so recent figures can be missing." : null,
  };
}
