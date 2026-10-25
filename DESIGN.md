# Merchant workspace design contract

Approved concepts: 18 screens/states, consolidated into nine primary pages.

Navigation: Overview; Commerce (Products, Inventory, Orders, Reporting); Pixels
(Sessions, Attribution); Marketing (Campaigns, Ads & destinations). Connections,
Testing, Settings & billing and AI assistants are utilities. Product, order, session and
ad records retain complete detail pages. Quick view links to full product details.

Use shared WorkspacePage, MetricStrip, ReportPanel, chart and table primitives.
The semantic palette is in src/shared/styles/workspace-tokens.css; layout rules
are in workspace-template.css. Neutral chrome, graphite controls; chart series
have reusable roles. Light and dark palettes share the same component contract.
Keep actual provider logos and meaningful success/warning/error colors.

One report period and heading per page. No technical provenance footers, source
badges, data-quality panels, repeated report headers or expandable information.
Do not replace unavailable values with zero or generated example values. Provider
reported sales remain distinctly named; never add different currencies together.
Inventory uses compact coloured stock summaries, an inventory table with stockout/reorder estimates and sales velocity, and locations. Forecasts remain inline and unavailable values are not invented. Testing is a focused utility for Shopify development-store test orders and TikTok CAPI; it sends no tests on page load and remains disabled in Demo mode. Collection filters live
in Products; customer, discount and refund comparisons live in Reporting.
