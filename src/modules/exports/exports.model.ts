/* Words for exports. Pure functions. */

/** "Exported 1,230 orders" (the count is the server's X-Export-Total), or without a count when the server did not send one. */
export function doneText(total: number | null, noun: string, format: "csv" | "xlsx"): string {
  const kind = format === "xlsx" ? "Excel" : "CSV";
  if (total === null) return `Your ${noun} ${kind} file is downloading.`;
  return `Exported ${total.toLocaleString("en-US")} ${total === 1 ? noun.replace(/s$/, "") : noun}. Missing values are written as “Unknown”, not 0.`;
}
export const RATE_LIMIT_TEXT = "You can export 30 times an hour. Please try again a little later.";
export const FALLBACK_NAME = { orders: "orders", products: "products" } as const;
/** A file name when the server sends none. */
export const fileName = (base: string, format: "csv" | "xlsx") => `${base}.${format}`;
