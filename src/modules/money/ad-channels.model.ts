import type { AdProviderKey, ChannelConnection, MoneyDataQualityItem, MoneyLine, MoneyStatement } from "@/modules/business-performance/money-statement.api";
import { itemText } from "@/modules/business-performance/ad-freshness.model";
import type { SyncHealth } from "@/modules/business-performance/business-performance.api";

/* Ad spend by channel with an honest status for each platform. Spend comes from the Money statement; whether the platform is connected, stale
   (26-hour rule) or paused comes from sync health. Nothing is calculated here. A channel that is not connected is never shown as 0. */

export type PlatformState = "CONNECTED" | "NOT_CONNECTED" | "STALE" | "PARTIAL" | "UNSUPPORTED" | "UNKNOWN";
export const CHANNELS: AdProviderKey[] = ["META", "TIKTOK", "GOOGLE_ADS"];
export const CHANNEL_NAME: Record<AdProviderKey, string> = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" };
export const STATE_LABEL: Record<PlatformState, string> = { CONNECTED: "Connected", NOT_CONNECTED: "Not connected", STALE: "Stale", PARTIAL: "Partial", UNSUPPORTED: "Unsupported", UNKNOWN: "Unknown" };
/** Limits the merchant should know about, per platform. */
export const CHANNEL_LIMIT: Partial<Record<AdProviderKey, string>> = {
  META: "Meta data can be limited until Meta approves production access.",
};

export type Integration = SyncHealth["integrations"][number];
export type PlatformStatus = { state: PlatformState; detail: string };

/** One platform's status. `health` is null when sync health could not be read: the status is then Unknown, never Connected. */
export function platformStatus(provider: AdProviderKey, health: SyncHealth | null, line: MoneyLine & { connection?: ChannelConnection }, quality: MoneyDataQualityItem[]): PlatformStatus {
  // The statement knows more than sync health: which day was read last, and that a removed channel keeps the spend it had.
  const said = quality.find((q) => q.provider === provider && (q.code === "AD_CHANNEL_DISCONNECTED" || q.code === "AD_SPEND_STOPPED"));
  if (said) return { state: said.code === "AD_CHANNEL_DISCONNECTED" ? "NOT_CONNECTED" : "STALE", detail: itemText(said, said.date ?? "") };
  // The statement says whether the channel has an account. That decides "Not connected" even when sync health could not be read.
  if (line.connection === "NOT_CONNECTED") {
    const renew = health?.integrations.find((i) => i.provider === provider);
    return { state: "NOT_CONNECTED", detail: renew && renew.connectionStatus === "REAUTH_REQUIRED" ? "The connection needs to be renewed in Integrations." : "Connect it in Integrations to see its spend here." };
  }
  if (!health) return { state: "UNKNOWN", detail: "Sync health could not be read, so this platform's state is not known." };
  const integration = health.integrations.find((i) => i.provider === provider);
  // A channel the statement calls connected but sync health does not list is not shown as Not connected: its state is not known.
  if (!integration && line.connection === "CONNECTED") return { state: "UNKNOWN", detail: "The statement says it is connected, but sync health does not list it." };
  if (!integration) return { state: "NOT_CONNECTED", detail: "Connect it in Integrations to see its spend here." };
  if (integration.connectionStatus === "REAUTH_REQUIRED") return { state: "NOT_CONNECTED", detail: "The connection needs to be renewed in Integrations." };
  if (integration.connectionStatus !== "ACTIVE") return { state: "NOT_CONNECTED", detail: "The connection was removed. Connect it again in Integrations." };
  if (quality.some((q) => q.code === "AD_SPEND_UNAVAILABLE") && line.state === "UNKNOWN") return { state: "UNSUPPORTED", detail: "Your plan reads one ad channel until you choose it, so this channel's spend is Unknown." };
  if (integration.freshness === "NEVER_SYNCED") return { state: "UNKNOWN", detail: "Connected but it has not synced yet, so its spend is Unknown." };
  if (integration.freshness === "STALE") return { state: "STALE", detail: "The last sync is more than 26 hours old, so recent spend may be missing." };
  if (integration.alerts.includes("BUDGET_PAUSED")) return { state: "PARTIAL", detail: "Syncing is paused for today's data budget, so the latest spend may be missing." };
  if (line.state === "PARTIAL") return { state: "PARTIAL", detail: line.notes[0] ?? "Some of this channel's spend could not be counted." };
  if (line.state === "UNKNOWN") return { state: "UNKNOWN", detail: line.notes[0] ?? "The spend for this channel could not be worked out." };
  return { state: "CONNECTED", detail: "Syncing normally." };
}

export type ChannelAmount = { kind: "number"; value: number; atLeast: boolean } | { kind: "unknown" } | { kind: "not-connected" };
/** Spend to show: Not connected for a platform that is not connected and spent nothing (never 0), "at least" for a known part, Unknown otherwise. */
export function channelAmount(state: PlatformState, line: MoneyLine): ChannelAmount {
  // A removed channel can still have spend in the period: that is money that was spent.
  if (state === "NOT_CONNECTED") return line.state === "KNOWN" && (line.amount ?? 0) > 0 ? { kind: "number", value: line.amount!, atLeast: false } : { kind: "not-connected" };
  if (state === "UNSUPPORTED") return { kind: "unknown" };
  if (line.state === "KNOWN" && line.amount !== null) return { kind: "number", value: line.amount, atLeast: false };
  return line.knownAmount > 0 ? { kind: "number", value: line.knownAmount, atLeast: true } : { kind: "unknown" };
}

export type ChannelRow = { provider: AdProviderKey; name: string; status: PlatformStatus; amount: ChannelAmount; limit?: string; notes: string[] };
export function channelRows(statement: MoneyStatement, health: SyncHealth | null, quality: MoneyDataQualityItem[]): ChannelRow[] {
  return CHANNELS.map((provider) => {
    const line = statement.adSpend.byChannel[provider];
    const status = platformStatus(provider, health, line, quality);
    return { provider, name: CHANNEL_NAME[provider], status, amount: channelAmount(status.state, line), limit: CHANNEL_LIMIT[provider], notes: line.notes.filter((n) => n !== "NO_AD_CHANNEL_CONNECTED") };
  });
}

/** The total across channels: the statement's own ad-spend line. Known only if the statement says so; otherwise "at least". */
export function totalAmount(statement: MoneyStatement): ChannelAmount {
  const l = statement.adSpend;
  if (l.state === "KNOWN" && l.amount !== null) return { kind: "number", value: l.amount, atLeast: false };
  return l.knownAmount > 0 ? { kind: "number", value: l.knownAmount, atLeast: true } : { kind: "unknown" };
}

export function amountText(a: ChannelAmount, currency: string): string {
  if (a.kind === "not-connected") return "Not connected";
  if (a.kind === "unknown") return "Unknown";
  const text = `${currency} ${a.value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return a.atLeast ? `At least ${text}` : text;
}
