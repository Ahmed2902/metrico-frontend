import type { ShopifyStatus } from "@/modules/shopify/shopify.types";

/* What a new merchant is told while Metrico reads their store for the first time, and when that goes wrong. Pure functions.
   It is only ever said about the Shopify import (the catalogue and the order history), from the status the backend already keeps. Nothing here is money. */

export const SLOW_AFTER_MS = 30 * 60 * 1000;

export type FirstSyncKind = "starting" | "importing" | "slow" | "failed" | "partial" | "history-missing" | "history-unrecorded";
export type FirstSyncNotice = {
  kind: FirstSyncKind;
  title: string;
  detail: string;
  /** What the retry button starts, if the person may press it. */
  retry: "catalog" | "history" | null;
  /** The import is still going, so the page keeps asking. */
  working: boolean;
};

const ms = (iso: string | null | undefined) => { const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : null; };
const orders = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "order" : "orders"}`;

/** Null when there is nothing to say: not connected, or the first import is done. */
export function firstSyncNotice(status: ShopifyStatus | null, now: number): FirstSyncNotice | null {
  const c = status?.connection;
  if (!status || !c || c.status !== "ACTIVE") return null;
  const h = status.orderHistory;
  const state = h?.status.toUpperCase() ?? null;

  if (state === "SUCCEEDED") return null;
  if (state === "FAILED") return { kind: "failed", title: "Your past orders did not finish importing", detail: "Metrico could not finish reading them. Totals on these screens are partial until it works. Retry the import, and contact support if it fails again.", retry: "history", working: false };
  if (state === "PARTIAL") return { kind: "partial", title: "Some of your past orders could not be imported", detail: "Totals on these screens leave those orders out. Retry the import, and contact support if it keeps happening.", retry: "history", working: false };

  if (state === "RUNNING") {
    const started = ms(h?.startedAt);
    if (started !== null && now - started > SLOW_AFTER_MS) return { kind: "slow", title: "Importing your past orders is taking longer than usual", detail: "It has been running for over half an hour. You can leave it running. If it does not finish, retry it or contact support.", retry: "history", working: true };
    const n = status.counts?.orders ?? 0;
    return { kind: "importing", title: "Importing your past orders", detail: `${n > 0 ? `${orders(n)} so far. ` : ""}Totals on these screens are partial until this finishes.`, retry: null, working: true };
  }

  if (!c.lastSyncedAt) {
    const installed = ms(c.installedAt);
    if (installed !== null && now - installed > SLOW_AFTER_MS) return { kind: "slow", title: "Reading your store is taking longer than usual", detail: "Metrico has not finished its first read of your products and orders. Retry it, or contact support if it stays like this.", retry: "catalog", working: true };
    return { kind: "starting", title: "Metrico is reading your Shopify store", detail: "This usually takes a few minutes. These screens stay empty or partial until it finishes.", retry: null, working: true };
  }

  // The catalogue is in. A null history means no history import was ever recorded for this connection. With no orders at all it was never started, so it can be started here.
  // With orders already in Metrico it may have come in another way, so it is only said, with no button.
  const n = status.counts?.orders ?? 0;
  if (n > 0) return { kind: "history-unrecorded", title: "No order history import is recorded", detail: `${orders(n)} ${n === 1 ? "is" : "are"} in Metrico already. Past orders that were never read may be missing from the totals.`, retry: null, working: false };
  return { kind: "history-missing", title: "Your past orders are not imported yet", detail: "Until they are, totals only include what Metrico has already read from Shopify.", retry: "history", working: false };
}
