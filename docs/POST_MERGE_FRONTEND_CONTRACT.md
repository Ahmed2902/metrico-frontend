# Stride frontend post-merge backend contract

Authoritative backend `main`: `b83c585647cb0ba678772db3ffa81160f0f96a5f` (merged PR #131).

Frontend PR #75 must preserve its approved UI while honoring these post-merge rules:

- Shopify Product × Ads commerce candidates/details remain available with no selected advertising account.
- Missing paid-media evidence remains unavailable, never fabricated as zero.
- Product-level checkout abandonment remains unavailable when checkout→purchase overlap evidence is unavailable.
- Unified Decision result count is capped by backend entitlement; frontend does not send a recommendation-limit override.
- Unified Decision `occurrenceKey` is an opaque backend-issued mutation handle and must be submitted unchanged.
- Successful lifecycle mutations must invalidate/refetch frontend decision reads so Home and Decisions do not rely on stale cached workflow state.
- Provider/account/currency/date scoping, provider-native group semantics, and PMax no-fake-Ad behavior remain unchanged.
