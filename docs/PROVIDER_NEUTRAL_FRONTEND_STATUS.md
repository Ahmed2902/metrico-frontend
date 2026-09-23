# Provider-neutral frontend integration status

This phase extends frontend PR #75 without replacing its approved UI direction or its stabilization fixes.

## Frozen backend target

Frontend work in this slice targets ShopifyBackend PR #129 at `b7e6597a37b8f91d3dc48da57f5bd8b28b4004c5`.

The frozen Google Ads contract supports:

- separate Google Ads OAuth
- connection status and reauthorization state
- MCC/client customer discovery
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
- The existing Meta screens remain the exact stabilized PR #75 implementation when Meta is selected.
- The old `/app/ads/ad-sets` route remains compatible while the primary merchant label is now Groups.
- Provider selection is preserved through Advertising navigation.

## Deliberately not fabricated

PR #129 does **not** expose the internal provider-neutral paid-media registry as a frozen public HTTP overview/list/detail API. The public analytics HTTP routes are still Meta-shaped, and the current Product × Ads HTTP workspace still resolves selected Meta account IDs and Meta rows.

Therefore this frontend does not:

- invent `/advertising/providers/*` endpoints
- fetch entire TikTok or Google datasets and merge/filter them in the browser
- present Google/TikTok canonical rows through private schema assumptions
- show fake PMax Ads beneath Asset Groups
- invent Google asset-level delivery metrics
- sum provider-attributed conversion value and call it revenue
- convert unavailable reach to zero
- claim Product × Ads is multi-provider before the backend public contract is actually multi-provider
- independently calculate cross-provider MER or contribution economics in React

For All, TikTok, and Google hierarchy states, the UI currently exposes provider health/capability truth and explains the missing shared HTTP read boundary. Once the backend unified intelligence/provider-read branch freezes its public contract, these shells can consume it without another navigation or visual-system rewrite.

## Test coverage added

`tests/e2e/google-ads-integration.spec.ts` is part of the mandatory `test:readiness` command and covers:

- backend callback compatibility routing
- successful OAuth return state
- manager/MCC accounts disabled for selection
- explicit client account selection/configuration
- incremental sync request mode
- partial sync as an attention state
- disconnect

## Merge rule

Do not merge this PR. Ahmed performs merge ordering manually after backend contract reconciliation, exact-head frontend CI, visual acceptance, and independent review.
