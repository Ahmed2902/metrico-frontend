import type { AttributionState, AttributionTouch, AttributionVersion, VersionReason } from "./order-attribution.api";

/* Words for order attribution evidence. Pure functions. */

export const CHANNEL_LABEL: Record<string, string> = {
  PAID_SOCIAL: "Paid social", PAID_SEARCH: "Paid search", PAID_VIDEO: "Paid video", ORGANIC_SOCIAL: "Organic social", ORGANIC_SEARCH: "Organic search",
  EMAIL: "Email", REFERRAL: "Referral", AFFILIATE: "Affiliate", DIRECT: "Direct", UNKNOWN: "Unknown", OTHER: "Other",
};
export const PROVIDER_LABEL: Record<string, string> = { META: "Meta", GOOGLE: "Google", TIKTOK: "TikTok" };
const title = (v: string) => v.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** Evidence recorded before a field existed comes without it: that reads Unknown, and never stops the panel from opening. */
export const channelLabel = (c: string | null | undefined) => (!c ? "Unknown" : CHANNEL_LABEL[c] ?? title(c));
export const providerLabel = (p: string | null | undefined) => (!p ? null : PROVIDER_LABEL[p] ?? title(p));

export const STATE_HEADLINE: Record<AttributionState, string> = {
  ATTRIBUTED: "Attributed to a visit before the order",
  DIRECT_ONLY: "Direct only",
  NO_TOUCHES: "No visits seen by the Metrico Pixel",
};
export const STATE_EXPLAIN: Record<AttributionState, string> = {
  ATTRIBUTED: "Of the visits in the window before the order, the latest one that was not direct or unknown wins.",
  DIRECT_ONLY: "Every visit in the window was direct, so no earlier source could be credited.",
  NO_TOUCHES: "The Metrico Pixel saw nothing for this visitor in the window. This is not a guess that the order was direct.",
};

export const REASON_LABEL: Record<VersionReason, string> = {
  INITIAL: "First evidence for this order",
  LATE_TOUCH: "Updated because a later touch arrived",
  CHANGED_INPUT: "Updated because the evidence changed",
};

/** What the order was credited to, in one line. */
export function creditLine(v: Pick<AttributionVersion, "state" | "channel" | "provider" | "paid">): string {
  if (v.state !== "ATTRIBUTED") return STATE_HEADLINE[v.state];
  const provider = providerLabel(v.provider);
  return `${channelLabel(v.channel)}${provider ? ` · ${provider}` : ""}${v.paid === true ? " · paid" : v.paid === false ? " · not paid" : ""}`;
}

/** One touch as a short line: channel, source and campaign, plus which click-id kinds were present (never the ids). */
export function touchLine(t: AttributionTouch): string {
  const parts = [channelLabel(t.channel)];
  if (t.utmSource) parts.push(t.utmSource);
  if (t.utmCampaign) parts.push(`campaign “${t.utmCampaign}”`);
  if (t.clickIdKinds?.length) parts.push(`${t.clickIdKinds.map((k) => providerLabel(k)).join(" and ")} click id present`);
  return parts.join(" · ");
}

export const isWinner = (v: Pick<AttributionVersion, "winningIndex">, index: number) => v.winningIndex === index;
export const isSuperseded = (v: Pick<AttributionVersion, "supersededAt">) => v.supersededAt !== null;
