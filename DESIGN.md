# Merchant workspace design contract

Approved concepts: 18 screens/states, consolidated into nine primary pages.

Navigation: Overview; Commerce (Products, Inventory, Orders, Reporting); Pixels
(Sessions, Attribution); Marketing (Campaigns, Ads & destinations). Connections,
Settings & billing and AI assistants are utilities. Product, order, session and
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
Inventory contains its stock table and locations only. Collection filters live
in Products; customer, discount and refund comparisons live in Reporting.
