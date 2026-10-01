# Overview V2

Phase 2.1 migrates only the authenticated Home / Overview screen on top of the Phase 1 shared foundation.

## Product hierarchy

1. Compact greeting + store / period context
2. Four operating KPIs: net revenue, compatible paid spend, contribution after ads, blended MER
3. Primary 65/35 split: business performance + deterministic findings that need attention
4. Product performance table + inventory pressure
5. Provider-neutral paid-media snapshot

## Truthfulness rules

- Missing paid evidence remains unavailable; it is never coerced to zero.
- Provider-reported ROAS remains labeled as provider ROAS and is not presented as Shopify revenue.
- Paid-media period totals are not fabricated into a daily trend.
- Merchant UI does not expose confidence or evidence-quality scores.
- Product and inventory rows open the existing shared product quick-view drawer instead of duplicating detail UI.

## UX rules

- Initial load preserves final dashboard geometry through a module-local skeleton.
- Data-quality limitations stay contextual to affected paid-media surfaces instead of taking over the page.
- Findings are presented as an analyst inbox with severity rails and direct review actions, not confidence cards.
- Light/dark tokens, controls, badges, drawers and chart primitives remain owned by the Phase 1 shared foundation.
