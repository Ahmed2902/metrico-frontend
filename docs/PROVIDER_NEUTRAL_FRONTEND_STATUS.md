# Provider-neutral frontend integration status

Frontend PR #75 extends the approved Metrico workspace direction without replacing its stabilization fixes.

## Frozen backend targets

Provider integration remains grounded in ShopifyBackend PR #129 at `b7e6597a37b8f91d3dc48da57f5bd8b28b4004c5`.

Provider-neutral intelligence is grounded in ShopifyBackend PR #130 at exact frozen SHA:

`1b577c40e865a1031473496e47a605d87f63b420`

Backend exact-head CI for that contract: `35840240294` — green.

The frontend consumes the documented `/v1/stores/:storeId/analytics` unified routes for Advertising overview and hierarchy, Product × Ads, Home, Decisions, and Data Quality. It does not reproduce backend allocation, blended-economics, confidence, or recommendation calculations in React.

## Provider integration

Google Ads management remains on the frozen #129 contract: separate Google Ads OAuth, reauthorization state, MCC/client customer discovery, explicit client-account selection, historical/incremental sync, last-successful-sync versus partial/failed state, disconnect, canonical hierarchy persistence, and the documented Performance Max capability limits.

The existing Integrations workspace preserves the backend callback compatibility route `/settings/integrations` → `/app/integrations`. Performance Max never receives fabricated Ad rows or invented asset-level delivery metrics.

## Unified Advertising

`GET /analytics/advertising/unified` powers All / Meta / TikTok / Google overview reads with provider/account/currency/date scope. The UI displays spend, impressions, clicks, CTR, CPC, CPM, provider conversions, provider-attributed value, provider ROAS, comparison evidence, Shopify commerce truth, blended economics, capabilities, data quality, and methodology without relabelling provider attribution as Shopify revenue.

Period reach remains unavailable where the backend capability says unavailable; null is never rendered as zero. Mixed/incomplete currency evidence follows backend availability semantics.

The shared Advertising navigation preserves provider/account/currency scope when moving between overview, hierarchy, and Product × Ads. Provider changes still clear incompatible account scope through the provider selector.

## Unified hierarchy

The backend-paginated contracts are used for All / Meta / TikTok / Google:

- `/advertising/unified/campaigns`
- `/advertising/unified/groups`
- `/advertising/unified/ads`
- `/advertising/unified/creatives`

No client-side bulk pagination is used. Merchant-facing group semantics remain provider-native: Meta Ad Set, TikTok Ad Group, Google Ad Group, and Google Performance Max Asset Group. Performance Max never receives synthetic Ad rows. Unsupported creative/asset evidence remains unavailable rather than being normalized into false parity.

## Product × Ads

`/product-ads/unified` and `/product-ads/unified/:productId` drive the Product × Ads workspace. The frontend consumes backend-owned Shopify economics, exact mapped spend by provider, compatible exact mapped spend, shared/ambiguous/unmapped spend, mapping evidence, Pixel evidence, inventory evidence, contribution after advertising, deterministic confidence, and limitations.

Shared, ambiguous, PMax, and Shopping spend is never guessed onto products. Contribution-after-ads is not recalculated in React. Provider/account/currency/date scope is preserved through quick views and full-detail links, including explicit custom `from` / `to` ranges.

## Home

`GET /analytics/unified/home` supersedes legacy Meta-only paid-media economics on Home. Shopify dashboard reads remain the commerce source for the existing business-performance presentation; the unified contract owns compatible paid spend, blended MER, contribution after advertising, provider distribution, and paid-media limitations. Pixel remains the first-party storefront observation source.

Missing or incompatible paid evidence renders unavailable rather than zero, and provider-attributed conversion value is never presented as Shopify revenue.

## Decisions

`GET /analytics/unified/decisions` powers Decisions, Opportunities, and Risks. Unified recommendation cards render conclusion, category, severity, suggested action, current/comparison evidence, deterministic confidence, evidence quality, limitations, affected entity/provider, and persisted lifecycle state.

The existing merchant workflow remains Open / Reviewed / Resolved / Dismissed with store-scoped persistence. `LOW`, `MEDIUM`, and `HIGH` are deterministic evidence-rubric values, never probability percentages.

## Data Quality

`GET /analytics/unified/data-quality` is the primary cross-provider audit surface for provider/account/sync/currency/Pixel/Shopify-history/mapping/PMax/sample/bounded-audit limitations. Repair actions link to Integrations, Advertising, Product × Ads, Storefront, or the relevant settings surface where possible. The separate Pixel operational-health panel remains available to owner/admin users because it exposes worker/backlog operational metrics that the unified quality response intentionally summarizes rather than returning in full.

## Performance and accessibility

- Unified list reads remain backend-paginated.
- Provider/account/currency/date scope participates in resource cache keys.
- Scope-catalog reads use the shared `unified-advertising` resource key for request cache/in-flight reuse.
- There is no client-side all-page provider hierarchy download/filter workaround.
- Google integration adds no duplicate sync polling loop.
- Stabilized drawer focus trapping, Escape handling, body-scroll lock, and opener focus restoration remain intact.
- Advertising navigation exposes `aria-current` on the active view and keeps one provider selector across providers.
- Missing delivery evidence remains unavailable instead of becoming zero.

## Test coverage

The mandatory `test:readiness` suite includes Google Ads integration; unified Advertising All/Meta/TikTok/Google filtering and unavailable reach; provider-native hierarchy semantics and no fake PMax Ads; Product × Ads exact/shared/ambiguous/unmapped/multi-provider/date-scope behavior; unified Home same-currency and unavailable-evidence economics; unified Decisions confidence/lifecycle behavior; unified Data Quality limitation/repair states; and the existing #75 keyboard/mobile/theme/regression coverage.

## Validation rule

Every merge candidate must pass lint, TypeScript, optimized Next.js build, full release-readiness Playwright, and the dedicated mobile-navigation test on its exact frontend head. Vercel deployment-rate-limit failures are tracked separately from application build correctness.

The final reconciliation found and corrected two real frontend issues: shared Advertising navigation was dropping account/currency scope when moving between views, and the concurrent Home cutover referenced non-existent frontend abstractions instead of preserving the proven Shopify dashboard/Pixel contracts around the unified paid-media economics endpoint.

## Merge rule

Do not merge this PR. Ahmed controls merge ordering after exact-head frontend CI, independent review, and authenticated visual acceptance. A Vercel deployment-rate-limit status is tracked separately from code/build correctness and must not be reported as an application build failure.
