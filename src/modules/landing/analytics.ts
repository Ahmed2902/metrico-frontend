import { trackProductEvent, type AnalyticsProperties } from "@/shared/lib/analytics";

export type LandingEventName =
  | "landing_view"
  | "hero_install_click"
  | "hero_demo_click"
  | "hero_story_change"
  | "product_understanding_view"
  | "decision_system_view"
  | "campaign_intelligence_view"
  | "creative_intelligence_view"
  | "forecast_view"
  | "forecast_interaction"
  | "product_workspace_view"
  | "product_demo_review_click"
  | "decision_outcomes_view"
  | "integrations_view"
  | "use_cases_view"
  | "pricing_view"
  | "pricing_cta_click"
  | "trust_view"
  | "faq_view"
  | "integration_cta_click"
  | "footer_install_click"
  | "signup_started"
  | "shopify_connect_started"
  | "shopify_connected"
  | "meta_connect_started"
  | "meta_connected"
  | "first_insight_viewed"
  | "first_recommendation_viewed";

export type LandingEventProperties = AnalyticsProperties;

export function trackLandingEvent(name: LandingEventName, properties: LandingEventProperties = {}) {
  trackProductEvent(name, { source: "landing", ...properties });
}
