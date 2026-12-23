import { guardMoney } from "@/shared/lib/money-access";
import type { AdFundsAccount } from "./ad-funds.api";

/* Words for the days of ad spend left. Pure functions. */
const amount = guardMoney((n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 2 : 0 })}`);

export function daysText(a: Pick<AdFundsAccount, "status" | "daysLeft">): string {
  if (a.status === "REACHED") return "Used up";
  if (a.status === "NO_RECENT_SPEND") return "Not spending";
  if (a.status === "UNKNOWN" || a.daysLeft === null) return "Unknown";
  if (a.daysLeft < 1) return "Less than a day";
  return `${a.daysLeft.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${a.daysLeft === 1 ? "day" : "days"}`;
}

/** What is left and how fast it goes, or why that is not known. */
export function fundsDetail(a: AdFundsAccount): string {
  if (a.status === "UNKNOWN") return a.reason ?? "The platform did not say how much is left.";
  const cur = a.currency ?? "";
  if (a.status === "REACHED") return a.limitedBy === "SPEND_CAP" ? `The spending limit${a.spendCap === null ? "" : ` of ${amount(a.spendCap, cur)}`} is used up, so these ads stop until it is raised or reset.` : "The account balance is used up, so these ads stop until it is topped up.";
  const left = a.remaining === null ? "" : `${amount(a.remaining, cur)} left ${a.limitedBy === "SPEND_CAP" ? "under the spending limit" : "in the balance"}`;
  if (a.status === "NO_RECENT_SPEND") return [left, "no spend in the last 7 days"].filter(Boolean).join(", ");
  return [left, a.averageDailySpend === null ? "" : `about ${amount(a.averageDailySpend, cur)} spent a day`].filter(Boolean).join(", ");
}

const PLACE = { META: "Meta Ads Manager", TIKTOK: "TikTok Ads Manager", GOOGLE_ADS: "Google Ads" } as const;
export const fundsFix = (a: Pick<AdFundsAccount, "limitedBy" | "provider">) => (a.limitedBy === "SPEND_CAP" ? `Raise or reset the limit in ${PLACE[a.provider]}` : `Top up in ${PLACE[a.provider]}`);
export const needsFunds = (a: Pick<AdFundsAccount, "status">) => a.status === "LOW" || a.status === "REACHED";
