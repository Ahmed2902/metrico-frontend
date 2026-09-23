# Provider-neutral frontend integration status

This phase extends frontend PR #75 without replacing its approved UI direction or its stabilization fixes.

## Frozen backend targets

Provider integration remains grounded in ShopifyBackend PR #129 at `b7e6597a37b8f91d3dc48da57f5bd8b28b4004c5`.

Provider-neutral intelligence is grounded in ShopifyBackend PR #130 at exact frozen SHA:

`1b577c40e865a1031473496e47a605d87f63b420`

Backend exact-head CI for that contract: `35840240294` — green.

The frontend consumes the documented `/v1/stores/:storeId/analytics` unified routes for Advertising overview and hierarchy, Product × Ads, Home, Decisions, and Data Quality. It does not reproduce backend allocation, blended-economics, confidence, or recommendation calculations in React.

## Provider integration

Google Ads management remains on the frozen #129 contract:

- separate Google Ads OAuth
- connection status and reauthorization state
- MCC/client customer discovery and hierarchy context
- explicit client-account selection
- historical and incremental sync
- last-successful-sync versus latest partial/failed state
- disconnect
- canonical Campaign / Group / Ad / Asset persistence
- `AD_GROUP` and `ASSET_GROUP` capability metadata
- Performance Max without fabricated Ad entities
- stable Google assets without invented asset-level delivery metrics
- deterministic normal-ad final-URL mapping
- shared/unmapped PMax and Shopping spend until truthful product-level evidence exists

The existing Integrations workspace keeps those states visible and preserves the backend callback compatibility route `/settings/integrations` → `/app/integrations`.

## Unified Advertising

`GET /analytics/advertising/unified` powers All / Meta / TikTok / Google overview reads with provider/account/currency/date scope. The UI displays spend, impressions, clicks, CTR, CPC, CPM, provider conversions, provider-attributed value, provider ROAS, comparison evidence, Shopify commerce truth, blended economics, capabilities, data quality, and methodology without relabelling provider attribution as Shopify revenue.

All four provider scopes now use the same frozen #130 overview contract. The earlier Meta-only overview remains available in the codebase for legacy/detail compatibility but is no longer the top-level provider=META data path.

Period reach remains unavailable where the backend capability says unavailable; null is never rendered as zero.

## Unified hierarchy

The provider-neutral paginated contracts are used for All / Meta / TikTok / Google:

- `/advertising/unified/campaigns`
- `/advertising/unified/groups`
- `/advertising/unified/ads`
- `/advertising/unified/creatives`

No client-side bulk pagination is used.

Merchant-facing group semantics remain provider-native:

- Meta: Ad Set
- TikTok: Ad Group
- Google standard: Ad Group
- Google Performance Max: Asset Group

Performance Max never receives synthetic Ad rows. Unsupported creative/asset evidence remains unavailable rather than being normalized into false parity. Existing Meta-specific detail routes can still serve richer drill-downs where those legacy detail contracts remain useful; the shared list workspaces themselves are #130-backed.

## Product × Ads

`/product-ads/unified` and `/product-ads/unified/:productId` drive the Product × Ads workspace.

The frontend consumes backend-owned truth for:

- Shopify economics
- exact mapped spend by provider
- compatible exact mapped spend
- shared spend
- ambiguous spend
- unmapped spend
- canonical mapping evidence
- Pixel evidence
- inventory evidence
- contribution after advertising
- deterministic confidence
- explicit limitations

Shared, ambiguous, PMax, and Shopping spend is never guessed onto products. Contribution-after-ads is not recalculated in React.

Provider/account/currency/date scope is preserved through quick views and full-detail links, including explicit custom `from` / `to` ranges.

## Home

`GET /analytics/unified/home` supersedes legacy Meta-only paid-media economics on Home.

Home continues to answer:

1. What happened?
2. What changed?
3. What needs attention?
4. Where should the merchant investigate?

Compatible paid spend, blended MER, contribution after advertising, provider distribution, and relevant limitations come directly from the unified backend contract. Missing or incompatible evidence renders as unavailable rather than zero. Legacy dashboard reads remain only for commerce/storefront/inventory presentation that the unified paid-media contract does not replace.

## Decisions

`GET /analytics/unified/decisions` powers the main Decision Feed and the Opportunities/Risks views.

Unified recommendation cards render:

- conclusion
- category
- severity
- suggested action
- current evidence
- comparison evidence
- deterministic confidence
- evidence quality
- limitations
- affected provider/entity
- lifecycle state

The existing merchant lifecycle workflow remains available on the unified feed: Open, Reviewed, Resolved and Dismissed filtering plus Mark reviewed, Resolve, Dismiss and Reopen mutations continue to use the persisted store-scoped lifecycle endpoint. Optimistic state remains guarded against stale snapshots and store switches.

`LOW`, `MEDIUM`, and `HIGH` are displayed as deterministic evidence-rubric values, never as probability percentages. Provider-reported evidence is labelled as provider attribution instead of being forced through legacy Meta-specific fields.

## Data Quality

`GET /analytics/unified/data-quality` is the single Data Quality audit surface and powers explicit provider/account/sync/currency/Pixel/Shopify-history/mapping/PMax/sample/bounded-audit limitations.

The pre-#130 standalone Google Data Quality panel is no longer rendered beneath the unified audit, avoiding duplicate provider-health requests and duplicate warnings. Where a repair surface exists, the UI links directly to Integrations, Advertising, Product × Ads, Storefront, or the relevant settings surface. Missing evidence is not collapsed into generic zero-data states.

## Performance and accessibility

- Unified list reads remain backend-paginated.
- Provider/account/currency/date scope participates in cache keys.
- Repeated unified scope-catalog reads use the same `unified-advertising` request key so in-flight/cache reuse works across hierarchy, Product × Ads, Decisions, and Data Quality.
- The Data Quality route renders one unified audit rather than a second provider-specific audit.
- Google integration does not add a duplicate polling loop because the frozen backend sync contract returns terminal sync results.
- Stabilized drawer focus trapping, Escape handling, body-scroll lock, and opener focus restoration remain intact.
- The shared Advertising navigation keeps one provider selector across all provider scopes.
- Account-health and account-select accessible labels are distinct so form controls have unique accessible names.
- Missing provider delivery evidence such as impressions remains unavailable; Home no longer substitutes zero into provider-distribution copy when the backend returns null.

## Test coverage

The mandatory `test:readiness` suite includes:

- Google Ads integration and account selection
- unified Advertising All / Meta / TikTok / Google provider/account/currency/range and unavailable reach states
- provider-native hierarchy semantics including Meta Ad Sets, TikTok/Google Ad Groups, PMax Asset Groups and no fake PMax Ads
- Product × Ads exact/shared/ambiguous/unmapped/multi-provider/date-scope behavior
- unified Home same-currency and unavailable-evidence economics
- unified Decisions evidence/confidence/lifecycle behavior
- unified Data Quality limitation and repair states
- custom-range Product × Ads detail-scope regression coverage
- preserved Meta fractional attributed conversions and video-retention behavior on detail surfaces
- keyboard/mobile/theme and existing #75 readiness coverage

## Validation rule

Every merge candidate must be validated on its exact frontend head with lint, TypeScript, optimized Next.js build, full release-readiness Playwright, and the dedicated mobile navigation test. Vercel deployment-rate-limit failures are tracked separately from application build correctness.

A previous concurrent gate exposed stale Meta-only top-level assertions plus a real lifecycle-workflow regression. The lifecycle workflow and missing-evidence semantics have been restored on the unified feed, and legacy regression tests are being reconciled to exercise the same guarantees through the frozen #130 endpoints. This commit intentionally runs an intermediate exact-head gate before the final review gate.

## Merge rule

Do not merge this PR. Ahmed controls merge ordering after exact-head frontend CI, independent review, and authenticated visual acceptance. A Vercel deployment-rate-limit status is tracked separately from code/build correctness and must not be reported as an application build failure.