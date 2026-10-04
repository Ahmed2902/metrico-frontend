# Metrico Workspace V3

Metrico V3 is an explanation-first commerce intelligence workspace. The interface should let a merchant answer three questions quickly:

1. What changed?
2. Why does it matter?
3. What should I inspect or do next?

## Visual hierarchy

The default hierarchy for analytical screens is:

1. page context and freshness
2. current KPIs with previous-period deltas
3. visual trend / funnel / ranking
4. decisions or notable changes
5. detailed tables and evidence

Raw evidence is progressively disclosed instead of leading the experience.

## Semantic color contract

- commerce: teal
- paid media: purple
- profit / favorable movement: green
- neutral analytical context: blue
- warning: amber
- danger / unfavorable movement: red

Color describes meaning, not decoration. A positive raw delta is not always favorable: lower-is-better metrics such as CPA and CPM must use inverse comparison semantics.

## Comparison contract

Headline metrics show the current value and, when available, a semantic arrow against the immediately preceding comparison period. Fractional changes from backend analytical read models are rendered as percentages in the UI.

Examples:

- revenue `0.12` -> `↑ 12.0%`
- ROAS `-0.18` -> `↓ 18.0%`
- CPA `0.25` -> `↑ 25.0%`, styled as unfavorable

## Source-of-truth boundaries

V3 does not blend evidence models silently.

- Shopify remains commerce truth for orders, refunds and product economics.
- Meta provider ROAS / purchases remain provider attribution evidence.
- Metrico Pixel is first-party observed storefront evidence.
- Product x Ads uses explicit mapping evidence.
- Multi-currency advertising evidence remains isolated unless a defined conversion method exists.

## Shared primitives

New screens should prefer:

- `MetricCard`
- `Delta`
- `ChartCard`
- `SimpleLineChart`
- `RankedBars`
- `FunnelSteps`

Existing secondary/detail routes may continue using `AnalyticsKpi` and legacy table structures while the V3 compatibility layer provides consistent presentation.

## PR split

The V3 implementation is intentionally split into two large changes:

1. Refactor / redesign: shared visual system and existing workspace migration.
2. New capabilities: Insights / Ask Metrico and deterministic natural-language merchant explanations.
