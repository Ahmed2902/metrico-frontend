# Stride UI/UX Redesign Plan

## Product direction

Stride should feel like a premium operator dashboard for small Shopify brands: calm, fast, merchant-facing, and action-oriented. The interface should answer four questions in order: what happened, why it matters, what should I do, and where can I inspect the evidence.

## Global principles

- Prefer merchant language over implementation language.
- Keep dark brand identity, but reduce neon/glow, heavy borders, and nested-card density.
- Use stronger type hierarchy and more whitespace.
- Standardize toolbars: search, filters, columns/date range, export/refresh.
- Standardize status pills across inventory, mapping, tracking, sync, and data quality.
- Use right-side drawers for product, variant, campaign/ad, mapping, tracking, and session details.
- Keep tables as primary working surfaces; move secondary explanation into drawers and tooltips.
- Never combine currencies into a synthetic spend/ROAS total without explicit FX conversion.

## Priority product fixes

1. Shopify sync: distinguish Accepted/Queued/Running/Succeeded/Failed; do not mark last sync successful on HTTP 202.
2. Multi-currency: add currency selector on Advertising and Product x Ads, defaulting to Shopify currency where available.
3. Replace internal copy such as Currency isolation, Provider evidence, Evidence coverage, and Unresolved identity with merchant-facing wording.
4. Product x Ads: rename coverage to Product mapping coverage and make mapped/unmapped spend explicit.
5. Storefront: prefer product/variant names and SKUs; raw provider IDs are secondary detail only.
6. Rename Referrer to Referring site/Traffic source and show domain first.
7. Meta tracking: label status as Stride tracking with Installed/Partially installed/Not installed; distinguish existing UTMs from Stride identifiers.
8. Explain unsupported automatic tracking setup in merchant language and group auto-fix vs manual-fix rows.
9. Remove the chat interface from Insights. Insights should be a deterministic evidence-and-recommendations workspace, not a chatbot surface.

## Page direction

### Home
- KPI strip: revenue, orders, ad spend, efficiency, conversion, AOV.
- High-priority Decisions panel near the top.
- Storefront funnel, Advertising snapshot, Inventory risks, and product movers below.

### Advertising
- Date range, account selector, currency selector, refresh in one toolbar.
- KPI strip, performance trend, compact provider funnel, campaigns table.
- Currency-specific reporting only; separate-currency context appears inline, not as an engineering warning.

### Product x Ads
- Revenue, Meta spend, mapped spend, unmapped/shared spend.
- Product mapping coverage visual.
- Product table with revenue, spend, efficiency, mapping status, inventory context.
- Product detail drawer with variants, mapped ads, spend, inventory, trend, and decisions.

### Products
- Dense merchant table with image, product, status, score, views/sessions, units sold, revenue, conversion, inventory.
- Right drawer with sales by variant, inventory by variant, rates, mapped ad exposure, trend, and decisions.

### Collections
- Clean table-first layout with search, date range, columns, export.
- Drawer with top products, sales/conversion trend, inventory pressure, and traffic sources.

### Inventory
- KPI cards: sold out, stockout risk, healthy, overstocked, dead stock.
- Main table: product, status, stock, available, incoming, stockout estimate, reorder suggestion, days cover/velocity.
- Drawer: variant inventory, velocity, paid demand, trend, and reorder explanation.

### Storefront
- Merchant funnel: Sessions -> Product view -> Add to cart -> Checkout -> Purchase.
- Cart and checkout abandonment visible as first-class metrics.
- Traffic sources, landing pages, top journeys, and major leaks below.
- Sessions and Attribution remain drill-down views.

### Integrations
- Connection-control-center layout for Shopify, Meta, Pixel (and later TikTok).
- Each integration shows health, last sync, warnings, and next action.
- Meta tracking setup becomes an audit -> review -> auto-fix -> manual-fix -> resync workflow.

## Visual system

- Dark neutral background and restrained accent use.
- Green: positive/healthy, amber: review/risk, red: urgent/error, blue: informational/flow.
- Fewer borders; use spacing and surface contrast for hierarchy.
- Larger primary metrics and section titles; reduce uppercase micro-labels.
- Keep helper copy short; technical methodology belongs in tooltips/drawers.
