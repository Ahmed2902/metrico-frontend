import type { MoneyDataQualityItem, MoneyResponse } from "./money-statement.api";

/* Up to which day ad spend is known (backend docs/MONEY_IN_OUT.md, `ad-spend-freshness`). A day an ad account was not read for is not a day without spend.
   The server decides what is known; here it is put in words. A store without it gets `adChannels: null`, and nothing changes. */
export const AD_CODES = ["AD_SPEND_NOT_READ_YET", "AD_SPEND_STOPPED", "AD_CHANNEL_DISCONNECTED"] as const;
const NAME = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" } as const;
export type AdFreshness = {
  /** Beside net profit: the last days are still to come in. */ note: string | null;
  /** A channel that stopped or was disconnected, in the server's words. */ warnings: string[];
  /** A channel stopped, so its days since are Unknown. */ stopped: boolean;
  /** The last day every channel that is still read is known for. Null when nothing in this period is waiting. */ knownThrough: string | null;
};

/** "Dec 23", with the year when it is not `near`'s. */
export function dayText(date: string, near: string): string {
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) ? "an unknown day" : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC", ...(date.slice(0, 4) === near.slice(0, 4) ? {} : { year: "numeric" as const }) });
}
/** The server's sentence, with its dates written as on the rest of the page. */
export const itemText = (i: Pick<MoneyDataQualityItem, "message">, near: string) => i.message.replace(/, so (?:it is|they are|that value is) Unknown(?:, not zero)?\.$/, ".").replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => dayText(d, near));

export function adFreshness(res: Pick<MoneyResponse, "adChannels" | "dataQuality" | "range">): AdFreshness | undefined {
  if (!res.adChannels) return undefined;
  const near = res.range.to, of = (code: (typeof AD_CODES)[number]) => res.dataQuality.filter((i) => i.code === code);
  const waiting = of("AD_SPEND_NOT_READ_YET").filter((i): i is MoneyDataQualityItem & { provider: keyof typeof NAME; date: string } => Boolean(i.provider && i.date));
  const dates = [...new Set(waiting.map((i) => i.date))].sort(), stopped = of("AD_SPEND_STOPPED").length > 0;
  return {
    note: dates.length === 0 ? null : dates.length === 1 && !stopped ? `Ad spend known up to ${dayText(dates[0]!, near)}` : `Ad spend known up to ${waiting.map((i) => `${dayText(i.date, near)} for ${NAME[i.provider]}`).join(", ")}`,
    warnings: [...of("AD_SPEND_STOPPED"), ...of("AD_CHANNEL_DISCONNECTED")].map((i) => itemText(i, near)),
    stopped,
    knownThrough: dates[0] ?? null,
  };
}
