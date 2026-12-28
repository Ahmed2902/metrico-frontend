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
const sourceFallback = new Map<string, string>();
/** Which demo store the server should build: courier (Bosta) or no courier, from the same switch the screens use. */
export function demoScenario(storeId?: string | null): "courier" | "no-courier" {
  if (!storeId || typeof window === "undefined") return "no-courier";
  return read(`metrico:demo-scenario:${storeId}`, sourceFallback) === "bosta" ? "courier" : "no-courier";
}
/** What the screens show for a store when that is not simply the stored choice: a store with no Shopify store connected starts on demo data, and a real store never shows it. The
    screens note it here, so a request follows what is on screen. */
const shownSource = new Map<string, DataMode>();
export const noteShownSource = (storeId: string, source: DataMode) => { shownSource.set(storeId, source); };
/** Whether this store is on the demo data source right now. */
export function isDemoSource(storeId?: string | null): boolean {
  if (!storeId || typeof window === "undefined") return false;
  return (shownSource.get(storeId) ?? read(`metrico:data-source:${storeId}`, sourceFallback)) === "demo";
}
/* What belongs to the account and not to the store's figures: who may sign in, the plan, which features are on, connections, saved views and schedules. The same whichever data is on screen, so
   it is read as it is. Everything else under a store is asked for as demo data while demo data is on, so a new read can never show the real store in a demo: the server answers it from the demo
   store, or refuses it (DEMO_UNSUPPORTED_SURFACE). */
const ACCOUNT = /^(?:$|feature-flags|billing|members|team|audit|ai-connections|saved-views|demo|urgent-alerts\/settings|report-schedules(?!\/emails)|integrations(?!\/(?:bosta\/status|payment-gateways|shopify\/(?:summary|products|inventory|orders|locations))(?:\/|$)))(?:\/|$)/;
export function isAccountPath(path: string) {
  const m = /^\/v1\/stores\/[^/?]+\/?([^?]*)/.exec(path);
  return !m || ACCOUNT.test(m[1] ?? "");
}
export function requestDataMode(path: string): DataMode {
  const storeId = /^\/v1\/stores\/([^/?]+)/.exec(path)?.[1];
  if (!storeId || isAccountPath(path)) return "live";
  return isDemoSource(storeId) ? "demo" : dataMode(storeId);
}
