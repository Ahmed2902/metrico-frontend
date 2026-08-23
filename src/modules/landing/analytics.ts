import { trackProductEvent, type AnalyticsProperties } from "@/shared/lib/analytics";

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

export type LandingEventProperties = AnalyticsProperties;

export function trackLandingEvent(name: LandingEventName, properties: LandingEventProperties = {}) {
  trackProductEvent(name, { source: "landing", ...properties });
}
