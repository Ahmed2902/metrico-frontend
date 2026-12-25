/* Why a product figure is not known, in one sentence. The server sends the code; a code this screen does not know gives no reason, never the raw code. */
export type UnknownReason = "MISSING_COST" | "UNREADABLE_LINES" | "RECALCULATING" | "TAX_NOT_READ";

/** What the server sends beside the values of a row: the reason of each null field, and nothing else. Absent on an older server. */
export type WithReasons = { unknownReasons?: Record<string, string>; /** Order lines whose sales could not be read. */ unknownRevenueLines?: number };

const unread = (lines?: number | null) => `${lines ? lines.toLocaleString("en-US") : "Some"} order ${lines === 1 ? "line" : "lines"} could not be read`;
/** Beside a total that shows only the part that could be read. */
export const knownPartText = (lines?: number | null) => `${unread(lines)}, so this is only the known part.`;
/** `lines`: how many order lines could not be read, when the server says so. */
export function reasonText(reason: string | null | undefined, lines?: number | null): string | null {
  if (reason === "RECALCULATING") return "Being recalculated. It fills in by itself.";
  if (reason === "UNREADABLE_LINES") return `${unread(lines)}, so this is not known.`;
  if (reason === "TAX_NOT_READ") return "The VAT of some orders is not read from Shopify yet, so this is not known.";
  return reason === "MISSING_COST" ? "Some units sold have no cost." : null;
}
/** Only a missing cost can be fixed by adding one. */
export const fixedByCost = (reason: string | null | undefined) => reason === "MISSING_COST";

const BREAK_EVEN_WHY: Record<string, string> = { COST_OR_REVENUE_UNKNOWN: "Needs a known cost and known sales for every unit sold", NO_POSITIVE_CONTRIBUTION: "This product does not cover its costs", NOT_AVAILABLE: "Not available yet" };
export const breakEvenWhy = (reason: string | null | undefined) => reasonText(reason) ?? BREAK_EVEN_WHY[reason ?? ""];
