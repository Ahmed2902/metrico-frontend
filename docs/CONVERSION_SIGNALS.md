# Conversion signals companion

Depends on backend Enhanced Conversion Signals PR and backend #150/#148 contracts. Based on frontend App Store readiness #99, with managed sharing UX from #98 included. Do not merge before the backend API/migration is deployed.

Integrations shows factual identifier coverage, delivery acknowledgements, reasons and last success for Meta/TikTok/Google. Coverage is measured queue rows, not unique customers or official provider match quality. No raw customer values, hashes, secrets, IP or browser IDs are shown. Owner/admin settings are server-gated by protected data approval and billing; members can read status.

Analytics adds observed channel/source touch counts and exact resolved Meta ad evidence drilldown. Reports disclose the 10,000-touch limit and preserve descriptive first-party journey semantics. Counts are not provider-attributed revenue or causal lift.

Customer matching remains off until Shopify protected customer data approval and the backend operator readiness gate are enabled. Meta/TikTok funnel sharing is separate opt-in; Google uses configured purchase actions. Native integrations/other tracking apps do not share Stride event IDs. See backend docs/ENHANCED_CONVERSION_SIGNALS.md for consent, retention, source contracts and live-provider rollout requirements.
