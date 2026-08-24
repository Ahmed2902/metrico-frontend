export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

type AnalyticsWindow = Window & {
  dataLayer?: Array<Record<string, unknown>>;
};

function getSessionId() {
  try {
    const key = "stride_session_id";
    const legacyKey = "northstar_session_id";
    const existing = window.sessionStorage.getItem(key) ?? window.sessionStorage.getItem(legacyKey);
    if (existing) {
      window.sessionStorage.setItem(key, existing);
      window.sessionStorage.removeItem(legacyKey);
      return existing;
    }
    const id = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return "unavailable";
  }
}

export function trackProductEvent(name: string, properties: AnalyticsProperties = {}) {
  if (typeof window === "undefined") return;

  const payload = {
    event: name,
    sessionId: getSessionId(),
    path: window.location.pathname,
    timestamp: new Date().toISOString(),
    ...properties,
  };

  const analyticsWindow = window as AnalyticsWindow;
  analyticsWindow.dataLayer ??= [];
  analyticsWindow.dataLayer.push(payload);
  window.dispatchEvent(new CustomEvent("stride:analytics", { detail: payload }));

  const endpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;
  if (!endpoint) return;

  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {
    // Fall through to keepalive fetch.
  }

  void fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
