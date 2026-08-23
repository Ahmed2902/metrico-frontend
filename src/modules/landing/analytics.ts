export type LandingEventName =
  | "landing_view"
  | "hero_install_click"
  | "hero_demo_click"
  | "hero_story_change"
  | "decision_runway_view"
  | "forecast_interaction"
  | "product_demo_review_click"
  | "integration_cta_click"
  | "footer_install_click"
  | "signup_started"
  | "shopify_connect_started"
  | "shopify_connected";

export type LandingEventProperties = Record<string, string | number | boolean | null | undefined>;

type AnalyticsWindow = Window & {
  dataLayer?: Array<Record<string, unknown>>;
};

function getSessionId() {
  try {
    const key = "northstar_landing_session";
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const id = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return "unavailable";
  }
}

export function trackLandingEvent(name: LandingEventName, properties: LandingEventProperties = {}) {
  if (typeof window === "undefined") return;

  const payload = {
    event: name,
    source: "landing",
    sessionId: getSessionId(),
    path: window.location.pathname,
    timestamp: new Date().toISOString(),
    ...properties,
  };

  const analyticsWindow = window as AnalyticsWindow;
  analyticsWindow.dataLayer ??= [];
  analyticsWindow.dataLayer.push(payload);
  window.dispatchEvent(new CustomEvent("northstar:analytics", { detail: payload }));

  const endpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;
  if (!endpoint) return;

  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {
    // Fall through to fetch below.
  }

  void fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
