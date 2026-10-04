# Metrico UI/UX Redesign Plan

## Direction
Metrico should adopt the interaction quality and clarity of premium commerce analytics tools while keeping Metrico's own visual identity. The goal is a calm, operator-focused workspace that answers: what happened, why it matters, and what to do next.

## Global principles
- Merchant-first wording; remove internal engineering terminology from primary UI.
- Fewer competing cards and borders; stronger hierarchy and whitespace.
- Consistent page toolbar: search, filters, date range, columns, export/refresh where relevant.
- Consistent status pills: Healthy, Needs review, At risk, Unmapped, Connected, Syncing, Manual setup.
- Right-side detail drawers for product, variant, campaign/ad, mapping and tracking detail.
- Keep raw IDs and implementation evidence in detail views/tooltips, not primary table cells.
- Decisions should be visible on Home and connected to the pages where action happens.

## Correctness / UX fixes first
1. Shopify sync lifecycle: Accepted -> Queued -> Syncing -> Completed/Failed. Do not mark sync complete when the 202 response only means the background job was accepted.
2. Multi-currency advertising: retain multiple accounts/currencies; never blend spend/ROAS across currencies; add a currency selector and default to the Shopify store currency when available.
3. Replace "Currency isolation" with merchant wording such as "Separate currency reporting" / "Different-currency spend".
4. Product x Ads coverage: rename to "Product mapping coverage" and explicitly show mapped vs unmapped/shared spend.
5. Storefront/product surfaces: prefer product/variant names and SKUs; raw Shopify IDs only as fallback/detail evidence.
6. Rename "Referrer" to "Referring site" / "Traffic source" and display the hostname first.
7. Meta tracking audit: rename "Tracking" to "Metrico tracking" and statuses to Installed / Partially installed / Not installed. Distinguish existing UTM tags from missing Metrico IDs.
8. Unsupported creative shapes: explain "Automatic setup unavailable" and the concrete reason; group auto-fixable and manual-required rows.
9. Remove the chat/free-text input from Insights. Insights should present deterministic, evidence-backed analysis and navigation, not a chat surface in V1.

## Page redesigns

### Home
- Compact KPI row: Revenue, Orders, Meta Spend, Efficiency/MER when valid, Conversion rate, AOV.
- Prominent Decisions / Alerts panel with severity, explanation, and CTA.
- Storefront funnel.
- Advertising snapshot.
- Inventory risks.
- Top products/movers.

### Advertising
- Page toolbar: date range, account scope, currency selector, refresh.
- KPI cards: Spend, Meta ROAS, CPA, CTR, CPM, Purchases/value.
- Funnel + performance trend.
- Campaign table.
- Key warnings/decisions.
- All-currency table below; no blended currency totals.

### Product x Ads
- KPI row: Shopify revenue, Meta spend, exact mapped spend, unmapped/shared spend.
- Clear Product mapping coverage panel.
- Table: Product, Revenue, Spend, ROAS/contribution where valid, Mapping coverage, Status, Action.
- Product click -> right drawer with variants, sales, mapped ads, spend, inventory risk, trend, recommendations.

### Products
- Main table: Product, Status, Score, Sessions/views, Units sold, Revenue, Conversion, Inventory status.
- Product click -> right drawer with sales by variant, inventory by variant, add-to-cart rate, conversion rate, trend, mapped ad exposure, collections, decisions.

### Collections
- Clean table-first page with Search, Columns, Date range, Export.
- Columns: Collection, Views, Revenue share, Units sold, Returns/return rate, Product count, Sort state.
- Click -> drawer with top products, sales/conversion trend, inventory pressure, traffic sources.

### Inventory
- Top state cards: Sold out, Stockout risk, Healthy, Overstocked, Dead stock.
- Search/filter/columns/export toolbar.
- Table: Product, Inventory status, Stock, Available, Incoming, Estimated stockout, Reorder suggestion, Days cover/velocity, Action.
- Click -> drawer with variant inventory, velocity, demand source, mapped ads, stock trend, reorder explanation.

### Storefront
- KPI row: Sessions, Product view rate, Add-to-cart rate, Checkout reach, Purchase conversion, Cart abandonment, Checkout abandonment.
- Visual session funnel inspired by a flowing Sankey/funnel: Sessions -> Added to cart -> Reached checkout -> Shipping/payment where available -> Purchase.
- Traffic sources, landing pages, product journeys, largest leaks/friction points.
- Sessions and Attribution remain secondary detail views.

### Integrations
- Connection control center for Shopify, Meta, Pixel (TikTok later).
- Each provider: status, last successful sync, health, warning, next action.
- Meta tracking becomes a workflow: Audit -> Review -> Auto-fix supported -> Manual fix remaining -> Re-sync.

## Visual system
- Dark neutral background with softer surfaces and fewer glowing borders.
- Larger typography and more breathing room.
- Green = healthy/positive, amber = needs review, red = urgent/risk, blue = informational.
- Avoid decorative color where it has no semantic meaning.
- Tables are primary work surfaces; details belong in drawers rather than adding card clutter.

## Suggested implementation order
1. Correctness and wording fixes.
2. Shared toolbar/status/drawer/table design system.
3. Home.
4. Advertising.
5. Product x Ads.
6. Inventory.
7. Products.
8. Collections.
9. Storefront.
10. Integrations.
