# Metrico frontend post-merge backend contract

Authoritative backend `main`: `b83c585647cb0ba678772db3ffa81160f0f96a5f` (merged PR #131).

Frontend PR #75 preserves its approved UI while honoring these post-merge rules:

- Shopify Product × Ads commerce candidates/details remain available with no selected advertising account.
- Missing paid-media evidence remains unavailable, never fabricated as zero.
- Factual Shopify zero remains distinguishable from incomplete Shopify history.
- Product-level checkout abandonment remains unavailable when checkout→purchase overlap evidence is unavailable.
- Unified Decision result count is capped by backend entitlement; frontend does not send a recommendation-limit override.
- Unified Decision `occurrenceKey` is an opaque backend-issued mutation handle and is submitted unchanged for relative and exact date scopes.
- Successful lifecycle mutations invalidate frontend read caches and refetch the active Decisions scope; Home previews only active lifecycle states.
- Provider/account/currency/date scoping, provider-native group semantics, and PMax no-fake-Ad behavior remain unchanged.
- Product × Ads list ranking/pagination, advertising hierarchy pagination, decision generation and economic interpretation remain backend-owned.

Focused post-merge Playwright coverage lives in `post-merge-contract.spec.ts` and `post-merge-edge-cases.spec.ts` and is part of the normal release-readiness command.

The final release gate must run on the exact frontend head after all post-merge regression-test corrections; passing an earlier parent is not sufficient.
