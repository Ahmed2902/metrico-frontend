import type { SavedView, SavedViewArea, ViewParams, Visibility } from "./saved-views.api";

/* Which screen a page is, what a saved view keeps of its URL, and the words around it. Pure functions. */

type ParamsLike = { get(name: string): string | null };

/** The saved-view area for a page, or null when the page has no saved views. */
export function savedViewArea(pathname: string, params: ParamsLike): SavedViewArea | null {
  const tab = params.get("tab");
  const p = pathname.replace(/\/+$/, "");
  if (p === "/app" || p.startsWith("/app/overview")) return "BUSINESS_PERFORMANCE";
  if (p.startsWith("/app/money")) return "MONEY";
  if (p.startsWith("/app/ads")) return tab === "creatives" ? "CREATIVES" : "ADS";
  if (p.startsWith("/app/products")) return tab === "inventory" ? "INVENTORY" : "PRODUCTS";
  if (p.startsWith("/app/business") && tab === "products") return params.get("view") === "inventory" ? "INVENTORY" : "PRODUCTS";
  if (p.startsWith("/app/orders")) return tab === "delivery" ? "DELIVERY" : "ORDERS";
  if (p.startsWith("/app/customers")) return "CUSTOMERS";
  if (p.startsWith("/app/reports")) return tab === "quality" ? "DATA_QUALITY" : "REPORTS";
  if (p.startsWith("/app/advisor")) return "ADVISOR";
  if (p.startsWith("/app/tracking")) return "TRACKING";
  return null;
}

/** Keys that open a side panel on one record. A saved view keeps the filters, not which record was open. */
export const PANEL_KEYS = ["orderId", "shipmentId", "sessionId", "productId", "variantId", "forecast", "findingId"] as const;
const MAX_KEYS = 40, MAX_LIST = 25, MAX_VALUE = 200;

/** The page's URL query as the flat object a saved view stores: repeated keys become a list, panel keys are left out, nothing is nested. */
export function paramsFromSearch(search: string | URLSearchParams): ViewParams {
  const sp = typeof search === "string" ? new URLSearchParams(search) : search;
  const out: Record<string, string | string[]> = {};
  for (const key of new Set([...sp.keys()])) {
    if ((PANEL_KEYS as readonly string[]).includes(key)) continue;
    const values = sp.getAll(key).map((v) => v.slice(0, MAX_VALUE)).slice(0, MAX_LIST);
    if (values.length === 0) continue;
    out[key] = values.length === 1 ? values[0]! : values;
    if (Object.keys(out).length >= MAX_KEYS) break;
  }
  return out;
}

/** The link that reopens a view on its page. */
export const viewHref = (pathname: string, view: Pick<SavedView, "query">) => (view.query ? `${pathname}?${view.query}` : pathname);
/** Whether the page is showing exactly this view's filters. */
export function isCurrent(view: Pick<SavedView, "params">, search: string | URLSearchParams): boolean {
  const a = paramsFromSearch(search), b = view.params;
  const norm = (o: ViewParams) => JSON.stringify(Object.keys(o).sort().map((k) => [k, Array.isArray(o[k]) ? (o[k] as unknown[]).map(String) : String(o[k])]));
  return norm(a) === norm(b);
}

export function validateName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.trim();
  if (name.length === 0) return { ok: false, error: "Give the view a name." };
  if (name.length > 80) return { ok: false, error: "A name can be 80 characters or fewer." };
  return { ok: true, name };
}
export const VISIBILITY_LABEL: Record<Visibility, string> = { PERSONAL: "Only me", TEAM: "Everyone on the team" };
export const AREA_LABEL: Record<SavedViewArea, string> = { BUSINESS_PERFORMANCE: "Home", MONEY: "Money", ADS: "Ads", CREATIVES: "Creatives", PRODUCTS: "Products", INVENTORY: "Inventory", ORDERS: "Orders", CUSTOMERS: "Customers", DELIVERY: "Delivery", REPORTS: "Reports", DATA_QUALITY: "Data quality", ADVISOR: "Advisor", TRACKING: "Tracking" };

export const NAME_TAKEN = "You already have a view with this name here. Choose another name.";
export const TEAM_NAME_TAKEN = "A team view with this name already exists here. Choose another name.";
export const LIMIT_TEXT = "You have reached the limit of 100 saved views here. Delete one to save another.";
