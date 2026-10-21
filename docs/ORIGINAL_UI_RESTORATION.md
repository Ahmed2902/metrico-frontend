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
- Native Meta/TikTok reporting uses authenticated merchant connections and provider-scoped campaign, ad set, ad and creative views. Store commerce figures remain based on Shopify records.
- CAPI purchase sharing is configured from Connections with explicit destination and preview/live ownership controls. Event delivery status is visible under Events; isolated testing stays under Connections → Testing.

The obsolete intermediary reporting, A/B account-routing experiment and duplicate reporting pages were removed. Historical application migrations are retained, while forward cleanup drops retired data tables. Merchants authorize their own ad accounts; Meta is currently manually onboarded through app-role invitations.

The restored UI preserves current first-party UTM/click-ID capture, consent, deterministic CAPI event IDs, webhook verification, tenant boundaries and billing entitlements. Native Meta availability outside invited testers still requires platform approval.
