# Provider-neutral frontend integration status

This phase extends frontend PR #75 without replacing its approved UI direction or its stabilization fixes.

## Frozen backend target

Frontend work in this slice targets ShopifyBackend PR #129 at `b7e6597a37b8f91d3dc48da57f5bd8b28b4004c5`.

The frozen Google Ads contract supports:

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

## Implemented in the frontend

- Google Ads integration management on the existing Integrations workspace.
- Compatibility redirect from the backend callback target `/settings/integrations` into `/app/integrations` while preserving OAuth query state.
- Client account selection excludes manager/MCC accounts while retaining hierarchy context.
- Historical and incremental sync use the frozen Google endpoint and do not treat partial work as a clean successful sync.
- Google status distinguishes disconnected, reauthentication required, active, partial, and failed states.
- Provider attribution is explicitly separated from Shopify commerce truth.
- Google Performance Max limitations are exposed as merchant-facing evidence limitations.
- Data Quality now surfaces Google disconnection, missing account selection, reauthorization, partial/failed sync, unavailable reach/asset metrics, and PMax allocation limitations.
- Advertising has one provider selector for All / Meta / TikTok / Google.
- Campaigns, Groups, Ads, and Creatives / Assets use one provider-aware route shell.
- The main sidebar and Advertising sub-navigation use the shared Groups / Creatives & Assets vocabulary while preserving the legacy `/app/ads/ad-sets` route.
- The existing Meta screens remain the stabilized PR #75 implementation when Meta is selected.
- Provider selection is preserved through Advertising navigation.
- Shared resource keys reuse Stride's request dedupe/cache for repeated provider status and billing reads; no bulk client-side provider scans were added.

## Deliberately not fabricated

PR #129 does **not** expose the internal provider-neutral paid-media registry as a frozen public HTTP overview/list/detail API. The public analytics HTTP routes are still Meta-shaped, and the current Product × Ads HTTP workspace still resolves selected Meta account IDs and Meta rows.

A follow-up backend PR #130 appeared during this frontend pass and began adding `/analytics/advertising/unified` and `/analytics/product-ads/unified`. At the point this frontend gate was finalized, #130 was still draft/in progress, had not published its promised frozen frontend contract documentation, and its first deliberate exact-head CI had failed. Later intermediate #130 heads had no exact-head check yet. This frontend therefore does not bind production UI behavior to that moving contract.

Therefore this frontend does not:

- invent `/advertising/providers/*` endpoints
- fetch entire TikTok or Google datasets and merge/filter them in the browser
- present Google/TikTok canonical rows through private schema assumptions
- show fake PMax Ads beneath Asset Groups
- invent Google asset-level delivery metrics
- sum provider-attributed conversion value and call it revenue
- convert unavailable reach to zero
- claim Product × Ads is multi-provider before the backend public contract is actually frozen and green
- independently calculate cross-provider MER or contribution economics in React

For All, TikTok, and Google hierarchy states, the UI currently exposes provider health/capability truth and explains the missing shared HTTP read boundary. Once #130 (or its successor) freezes and validates its public contracts, these shells can consume them without another navigation or visual-system rewrite.

## Test coverage added

`tests/e2e/google-ads-integration.spec.ts` is part of the mandatory `test:readiness` command and covers:

- backend callback compatibility routing
- successful OAuth return state
- manager/MCC accounts disabled for selection
- explicit client account selection/configuration
- incremental sync request mode
- partial sync as an attention state
- disconnect

The first full frontend gate after this implementation passed lint, TypeScript, optimized Next.js build, and 112 Playwright cases. One legacy permission assertion failed because the new Google panel added a second copy of an existing generic member-only permission sentence; the UI copy was de-duplicated rather than weakening that guardrail before the final exact-head rerun.

## Merge rule

Do not merge this PR. Ahmed performs merge ordering manually after backend contract reconciliation, exact-head frontend CI, visual acceptance, and independent review.
