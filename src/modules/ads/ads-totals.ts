import type { AdsChannel } from "./ads-read.api";

type Channel = Pick<AdsChannel, "connected" | "spend" | "providerReported">;
/** A connected account that ran nothing in the period: its spend is a known 0. */
const idle = (c: Channel) => c.spend.state === "KNOWN" && c.spend.amount === 0;

/** The top numbers of the Ads page. Platform-reported, so apart from Shopify. A total is only worked out when every channel that ran reported what it needs; otherwise it is Unknown, never 0.
    An account that ran nothing does not count, so connecting a second platform does not blank the first one's numbers. */
export function adsTotals(channels: Channel[], spend: number | null) {
  const on = channels.filter((c) => c.connected && !idle(c));
  const all = (pick: (c: Channel) => number | null) => (on.length > 0 && on.every((c) => pick(c) !== null) ? on.reduce((t, c) => t + (pick(c) as number), 0) : null);
  const value = all((c) => c.providerReported.purchaseValue), purchases = all((c) => c.providerReported.purchases);
  return { value, roas: spend !== null && spend > 0 && value !== null ? value / spend : null, purchases, costPerPurchase: spend !== null && purchases !== null && purchases > 0 ? spend / purchases : null };
}
