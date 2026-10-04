# Metrico Insights / Analyst validation contract

The Insights experience is explanation-first, but it must remain grounded in existing verified Metrico read models.

## Non-negotiable rules

1. Shopify commerce remains the source of truth for orders, refunds, revenue and product economics.
2. Meta purchases / ROAS remain provider-attributed evidence and are never presented as Shopify order truth.
3. Storefront behavior comes from Metrico Pixel and is observational first-party evidence.
4. Inventory advice is only actionable when inventory intelligence is trusted.
5. Multi-currency paid evidence stays isolated unless a defined conversion method exists.
6. V1 explanations are deterministic. An LLM is not required to calculate or infer facts.
7. Ask Metrico may explain verified facts, but it must explicitly say when the requested fact cannot be established from current evidence.
8. Cached Pixel evidence cannot produce current merchant conclusions after a failed refresh; the error state wins until fresh evidence is ready again.
9. An unavailable decision engine can never be interpreted as an empty recommendation set or an all-clear.
10. A material decline in contribution after ads must remain visible in the headline even when revenue itself is flat.
11. Provider/API errors may be normalized into merchant-safe wording, but the affected source must stay visibly degraded and stale evidence must not be reused as a current conclusion.

## Merchant UX contract

A merchant should be able to answer these questions without reading raw JSON or analyst-oriented metric dumps:

- What changed?
- What needs attention?
- What is going well?
- What should I do next?
- What evidence is this based on?

The default brief therefore follows this order:

1. concise headline and business summary
2. verified period-over-period changes
3. prioritized problems
4. positive signals
5. ordered next actions
6. evidence / trust state
7. Ask Metrico follow-up questions

## Ask Metrico V1

Ask Metrico V1 intentionally uses deterministic intent routing rather than a generative model. Supported question families include:

- priority / what should I fix first
- general business performance
- advertising efficiency
- profitability / post-ad economics
- inventory / stock risk
- storefront conversion / abandonment
- revenue / orders
- data quality / trust

Unknown questions receive a transparent fallback explaining the business areas Metrico can currently answer instead of inventing an answer. Data-quality questions explain Shopify readiness, Meta connection scope, Pixel state, and inventory trust separately rather than compressing them into a single confidence claim.

## Regression expectations

Release-readiness tests cover:

- Insights navigation and page hierarchy
- headline and summary generation
- positive and negative period comparisons
- priority decision translation
- trusted inventory risk translation
- Pixel funnel explanation when available
- Pixel unavailable / error wording
- cached Pixel conclusions/actions removed after a refresh failure
- normalized Pixel error state remains visible to the merchant
- same-currency advertising isolation
- deterministic Ask Metrico answers
- decision-engine outage never becoming an all-clear
- standalone negative contribution-after-ads headline
- deterministic data-quality / trust answers
- unknown-question fallback behavior
- decision title scoping where the same title appears more than once on the page

The final PR gate runs these trust regressions inside the normal release-readiness suite alongside lint, typecheck, and the production build. Because this PR is stacked on the V3 refactor, the final validation is rerun whenever the refactor base changes so the combined merchant experience is verified together.
