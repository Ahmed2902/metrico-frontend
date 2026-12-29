import type { AdsChannel } from "./ads-read.api";

/** How many campaigns each platform has, whatever they spent. Null while it is not read, or could not be. */
export type CampaignCounts = Partial<Record<AdsChannel["provider"], number>> | null;
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** Connected ad channels that hold no campaign, in one sentence: "Meta is connected. It has no campaigns yet." Null when each has one, or it is not known. */
export function noCampaigns(channels: Pick<AdsChannel, "provider" | "connected" | "displayLabel">[], counts: CampaignCounts): { text: string; all: boolean } | null {
  if (!counts) return null;
  const connected = channels.filter((c) => c.connected), empty = connected.filter((c) => !counts[c.provider]);
  if (empty.length === 0) return null;
  const one = empty.length === 1;
  return { text: `${list(empty.map((c) => c.displayLabel))} ${one ? "is" : "are"} connected. ${one ? "It has" : "They have"} no campaigns yet.`, all: empty.length === connected.length };
}
