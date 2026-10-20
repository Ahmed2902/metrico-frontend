# Original Metrico UI restoration

The primary UI follows frontend commit `7076a4f38b6310be312f1675f3172dd012cfd208`. Original routes render OverviewScreen, ProductsScreen, InventoryScreen, ProviderNeutralAnalyticsScreen, IntelligenceScreen, ReportsScreen and the original marketing components. Current backend APIs, authentication, native connection controls and billing entitlements remain in use.

The disabled frontend archive has been consumed and removed. The replacement commerce landing page, connection page and dashboard implementation are removed. New analysis uses the original PageHeader, MetricCard, card, table and theme system, inside the existing feature modules.

## Current capabilities

- Sales movement and product health: `/app/analytics/sales`, `/app/analytics/merchandising`.
- Refund cohorts and allocated discounts: `/app/analytics/refunds`, `/app/analytics/discounts`.
- Variant availability and runway: `/app/inventory/availability`.
- Commerce findings with review state and basket associations: `/app/intelligence/commerce`, `/app/intelligence/baskets`.
- Stored weekly briefs: `/app/reports/briefs`.
- Commerce synchronization/history coverage: `/app/settings/data-quality/commerce`.
- Product-specific automatic analysis is included in the original product detail screen; margins still use the existing product economics and cost coverage contracts.
- Make saved reports use the canonical Marketing routes with `source=make`; native reporting remains the default. Daily/entity/account scope remains explicit. Viewing stored reports never executes a Make scenario.
- Make delivery history uses `/app/events?source=make`. CAPI verification and settings are in Connections and Testing. The allowlisted A/B HTTP and separate-merchant experiments remain in Connections, using the unchanged backend endpoints.

Old `/app/make-meta/*`, duplicate analytics and product-economics URLs redirect to the maintained canonical UI. Redirects preserve reporting scope where applicable. There is no second sidebar workspace for Make. Merchants are never shown a Make team-ID/API-token form.

This is a frontend change. It does not modify storefront UTM/click-ID capture, CAPI event IDs, webhook signatures, tenant ownership checks, consent, backend environment variables, Meta access requirements or Make onboarding availability.
