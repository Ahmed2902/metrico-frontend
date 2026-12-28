/* Finance has three pages. An older link still names one of the nine it had: this says where each one lives now. */
export type FinanceTab = "money" | "expenses" | "profit-and-loss";
export type FinancePlace = { tab: FinanceTab; view?: "order" | "settings" | "cash"; part?: "costs" | "returns" | "vat" | "all"; open?: "owes" };

const OLD: Record<string, FinancePlace> = {
  inout: { tab: "money" }, performance: { tab: "money" }, economics: { tab: "money" },
  "who-owes-what": { tab: "money", open: "owes" }, cash: { tab: "money", view: "cash" },
  entries: { tab: "expenses" }, costs: { tab: "expenses", view: "settings", part: "costs" },
  returns: { tab: "expenses", view: "settings", part: "returns" }, vat: { tab: "expenses", view: "settings", part: "vat" },
};
const VIEWS: Record<FinanceTab, string[]> = { money: ["cash"], expenses: ["order", "settings"], "profit-and-loss": [] };

/** The page and the part of it an address means. An unknown name is the first page. */
export function financePlace(q: { get: (key: string) => string | null }): FinancePlace {
  const raw = q.get("tab") ?? "money";
  if (OLD[raw]) return OLD[raw]!;
  const tab: FinanceTab = raw === "expenses" || raw === "profit-and-loss" ? raw : "money", view = q.get("view"), part = q.get("part"), open = q.get("open");
  const known = view && VIEWS[tab].includes(view) ? (view as FinancePlace["view"]) : undefined;
  return { tab, ...(known ? { view: known } : {}), ...(known === "settings" ? { part: part === "returns" || part === "vat" || part === "all" ? part : "costs" } : {}), ...(tab === "money" && open === "owes" ? { open: "owes" as const } : {}) };
}
export const isOldFinanceTab = (tab: string | null) => tab !== null && tab in OLD;

/** The same address with another place in it. Everything else in it (the dates, the store) stays. */
export function financeHref(place: FinancePlace, now: string | URLSearchParams = ""): string {
  const next = new URLSearchParams(now.toString());
  for (const k of ["tab", "view", "part", "open"]) next.delete(k);
  // What a view keeps in the address stays with that view.
  if (place.view !== "cash") for (const k of ["suggested", "adSpend"]) next.delete(k);
  if (place.tab !== "expenses" || place.view === "order") next.delete("month");
  if (place.tab !== "money") next.set("tab", place.tab);
  if (place.view) next.set("view", place.view);
  if (place.view === "settings" && place.part && place.part !== "costs") next.set("part", place.part);
  if (place.open) next.set("open", place.open);
  return next.size ? `/app/finance?${next}` : "/app/finance";
}
