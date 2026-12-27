export type DataMode = "live" | "demo";
const eventName = "metrico-data-mode";
const fallback = new Map<string, DataMode>();
export function dataMode(storeId?: string | null): DataMode {
  if (!storeId || typeof window === "undefined") return "live";
  try { return window.sessionStorage.getItem(`metrico:data-mode:${storeId}`) === "demo" ? "demo" : "live"; }
  catch { return fallback.get(storeId) ?? "live"; }
}
export function saveDataMode(storeId: string, mode: DataMode) {
  fallback.set(storeId, mode);
  try { window.sessionStorage.setItem(`metrico:data-mode:${storeId}`, mode); } catch { /* Memory fallback for restricted storage. */ }
  window.dispatchEvent(new Event(eventName));
}
export function subscribeDataMode(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(eventName, listener); window.removeEventListener("storage", listener); };
}
const read = (key: string, fallbackValue: Map<string, string>): string | null => {
  try { return window.sessionStorage.getItem(key); } catch { return fallbackValue.get(key) ?? null; }
};
/** Findings and ads are the reads the server's demo runs its real rules for. The screens choose the demo data source (demo or real) and the courier switch; these follow it. */
export const isServerDemoRoute = (path: string) => /^\/v1\/stores\/[^/]+\/(?:findings|ads)(?:\/|\?|$)/.test(path);
const sourceFallback = new Map<string, string>();
/** Which demo store the server should build: courier (Bosta) or no courier, from the same switch the screens use. */
export function demoScenario(storeId?: string | null): "courier" | "no-courier" {
  if (!storeId || typeof window === "undefined") return "no-courier";
  return read(`metrico:demo-scenario:${storeId}`, sourceFallback) === "bosta" ? "courier" : "no-courier";
}
/** Whether this store is on the demo data source right now (a person's explicit choice). */
export function isDemoSource(storeId?: string | null): boolean {
  if (!storeId || typeof window === "undefined") return false;
  return read(`metrico:data-source:${storeId}`, sourceFallback) === "demo";
}
export function requestDataMode(path: string): DataMode {
  const storeId = /^\/v1\/stores\/([^/?]+)/.exec(path)?.[1];
  // Findings and ads follow the demo data source too: the server answers them from simulated data.
  if (storeId && typeof window !== "undefined" && isServerDemoRoute(path) && read(`metrico:data-source:${storeId}`, sourceFallback) === "demo") return "demo";
  return dataMode(storeId);
}
export function supportsDemoRead(path: string) {
  return isServerDemoRoute(path) || /^\/v1\/stores\/[^/]+\/(?:analytics(?:\/|\?|$)|advisor(?:\/|\?|$)|business-performance\/(?:vat(?:\/months)?|who-owes-what(?:\/orders)?|month-pace|price-changes|cash-forecast|cash-settings|cash-balances|profit-and-loss(?:\/lines\/[^/?]+|\/months|\/orders|\/closing)?)(?:\?|$)|customers(?:\/|\?|$)|intelligence(?:\/|\?|$)|commerce(?:\/|\?|$)|costs\/(?:expenses|expense-groups|expense-departments|salaries)(?:\/|\?|$)|inventory(?:\/|\?|$)|report-schedules\/emails(?:\/preview)?(?:\?|$)|pixel\/(?:analytics|attribution|sessions|journeys)(?:\/|\?|$)|integrations\/(?:bosta\/status|payment-gateways)(?:\?|$)|integrations\/shopify\/(?:summary|products|inventory|orders|locations)(?:\/|\?|$))/.test(path);
}
