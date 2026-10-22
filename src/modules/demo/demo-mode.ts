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
export function requestDataMode(path: string): DataMode {
  return dataMode(/^\/v1\/stores\/([^/?]+)/.exec(path)?.[1]);
}
export function supportsDemoRead(path: string) {
  return /^\/v1\/stores\/[^/]+\/(?:analytics(?:\/|\?|$)|intelligence(?:\/|\?|$)|commerce(?:\/|\?|$)|pixel\/(?:analytics|attribution|sessions|journeys)(?:\/|\?|$)|integrations\/shopify\/(?:summary|products|inventory|orders|locations)(?:\/|\?|$))/.test(path);
}
