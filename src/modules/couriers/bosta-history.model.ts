import type { BostaHistoryImport } from "./bosta.api";

/* What the Bosta history import says to the merchant. Pure functions. An import that Bosta did not allow is never shown as complete,
   and nothing here claims the connection is verified: that is the connection's own badge. */

export type ImportView = {
  tone: "info" | "success" | "warning" | "neutral";
  title: string;
  detail: string | null;
  /** The merchant can start or continue the import. */
  canContinue: boolean;
  /** The page should keep asking the server for progress. */
  live: boolean;
};

export const MONTH_CHOICES = [1, 3, 6, 12, 24, 36] as const;
export const DEFAULT_MONTHS = 12;

const count = (n: number) => n.toLocaleString("en-US");
const shipments = (n: number) => `${count(n)} ${n === 1 ? "shipment" : "shipments"}`;

/** `when` formats an ISO instant or a date in the store's timezone. */
export function describeImport(h: BostaHistoryImport | null | undefined, when: (iso: string, withTime?: boolean) => string): ImportView | null {
  if (!h) return null;
  const gap = h.kind === "GAP";
  const range = `${when(h.from)} to ${when(h.to)}`;
  const skipped = h.skipped > 0 ? ` ${shipments(h.skipped)} had no readable status and ${h.skipped === 1 ? "was" : "were"} left out, not guessed.` : "";
  switch (h.status) {
    case "RUNNING":
      return { tone: "info", title: `${gap ? "Catching up on shipments since you reconnected" : "Importing past shipments"}… ${count(h.imported)} so far`, detail: `Reading ${range}.${skipped}`, canContinue: false, live: true };
    case "PAUSED":
      return h.pauseReason === "BUDGET"
        ? { tone: "warning", title: "Waiting for today's Bosta limit to reset", detail: `${h.pausedUntil ? `It continues after ${when(h.pausedUntil, true)}. ` : ""}${shipments(h.imported)} imported so far.`, canContinue: false, live: true }
        : { tone: "warning", title: "Bosta is busy, retrying shortly", detail: `${h.pausedUntil ? `Next try after ${when(h.pausedUntil, true)}. ` : ""}${shipments(h.imported)} imported so far.`, canContinue: false, live: true };
    case "COMPLETED":
      return { tone: "success", title: `${gap ? "Caught up" : "Past shipments imported"}: ${shipments(h.imported)}`, detail: `${range}.${skipped}`, canContinue: false, live: false };
    case "UNSUPPORTED":
      return { tone: "warning", title: "Past shipments could not be imported", detail: "Bosta did not allow listing past shipments with this key. New shipments still arrive by webhook.", canContinue: false, live: false };
    case "FAILED":
    case "STOPPED":
      return { tone: "warning", title: h.status === "FAILED" ? `The import stopped after ${shipments(h.imported)}` : `The import was stopped after ${shipments(h.imported)}`, detail: `Continue it to read the rest of ${range}. What was already imported is kept.`, canContinue: true, live: false };
  }
}
