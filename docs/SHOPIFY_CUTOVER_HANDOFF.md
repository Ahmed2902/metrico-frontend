# Shopify app cutover — remaining integration work

Date: 2026-10-01. Backend implementation: Shopify cutover PR #140, MCP consent PR #144, and canonical creative-retention PR #145. Main: d36d1742153aaf58b014cda0b1194d5bbc44e4bd; tree: 9880508c40643b20b0822dcc2ab2e13b8cda53c9.

## Implemented in this frontend consolidation

- Current App Bridge ID tokens on merchant API requests, one retry only when Shopify's response header requests it, and server-authorized shop/staff bootstrap.
- Shopify owns the current store; browser preferences and provider callback store IDs cannot select a different tenant.
- Standalone login/signup/recovery routes lead to Shopify entry. No merchant JWT refresh or token persistence in the new session client.
- Shopify hosted plan navigation exits the iframe; pricing is $34.99 Essentials / $49.99 Pro (updated 2026-12-10) with a 14-day trial that keeps the features of the plan the merchant picked.
- Provider authorization opens a separate window and returns to a public completion page. Merchants refresh Connections to verify persisted provider status.
- Google incremental sync accepts QUEUED/RUNNING/COOLDOWN and does not claim completed ingestion or render invented totals.
- Attribution availability remains visible without recommendation confidence scores.

## Missing integrations completed — 2026-10-01

- **MCP consent:** `/auth/mcp/authorize?request_id=...` now provides a public Shopify handoff without calling merchant APIs or using browser shop parameters. Inside Shopify, open Developer → MCP access and paste the request ID (or use `/app/developer/mcp?request_id=...`). Review the client, registered callback, scopes, current shop and expiry; approve or deny, then follow the return link to the AI client. The frontend validates the callback against the preview. The backend filters consent stores to the verified Shopify store and rejects approval for another store. Pending requests are single-use; non-HTTPS callbacks are allowed only for HTTP loopback, including IPv6.
- **Server-side conversions:** Connections now configures Meta/TikTok pixel or dataset IDs and Events API tokens, optional test-event codes, and Google customer/manager/action IDs with explicit consent configuration. Google uses its existing OAuth connection and needs Data Manager scope. TikTok setup and manual sync honor the launch flag; existing destinations remain observable and disableable. Tokens are password inputs, cleared after a successful save, never read back or persisted by the UI. Owners/admins can configure and disable; the plan is checked by the server. Recent delivery status, errors, attempts and automatic retry times are visible with a provider filter and background refresh. There is no manual retry API; the UI does not invent one.
- **Shared reconciliation:** Connections shows schedules, queued/running work, backoff/retry, suspension reasons, last reporting/catalog success, and cooldown-aware manual sync for all configured providers. Visible pages poll; completion is read from server state. An accepted request is never presented as completed ingestion.
- **Shopify session UI/tests:** removed the inert in-app store selector and blank standalone email identity. Migrated login/recovery/callback, store-isolation, refresh-performance, shared-provider and Product × Ads scope/value/request-budget suites to Shopify entry/session behavior. Added MCP approval/denial/unsafe callback/expiry coverage, conversion configuration/role/plan/disable/retry coverage and queued-sync polling/cooldown coverage. `npm run test:shopify-integrations` runs the focused integration group; the broader `test:readiness` command also includes the new integration tests.

## Marketing and regression completion

- Restored scoped Marketing findings alongside paid metrics, with independent loading/retry and no confidence scores. Overview, findings, hierarchy and repair links preserve the selected provider, canonical account, currency and period.
- Restored Meta campaign/ad-set/ad quick views on canonical provider-neutral tables. The selected native Meta account is used for legacy detail reads, while full-detail and return links retain canonical account identity. Other providers keep their native hierarchy and do not receive fabricated Meta diagnostics.
- Canonical creative lists now carry observed Meta video-retention checkpoints from the existing canonical retention service in one batched read. The shared summary preserves completion and loss-stage semantics, and non-video/unsupported data remains unavailable.
- Completed the configured readiness suite migration to trusted Shopify bootstrap and the current workspace controls. Tenant isolation, scope propagation, null/zero behavior, provider restrictions, request budgets, recommendation lifecycle and responsive recovery checks remain covered.
- Fixed mobile Orders filters overflowing into a second column, undersized Settings/status text, and Connections panels using a forced dark background in light mode.

## Remaining code and release work

1. Remove disabled standalone auth forms/services/callback bridge and backend compatibility code after real Shopify install/open/reinstall validation. Keep Google Ads OAuth and MCP OAuth.
2. Next product phase: redesign the landing page and repair its bugs, preserving Shopify installation entry and current pricing.

## Configuration and release validation

- Set `NEXT_PUBLIC_API_URL` to the backend origin and `NEXT_PUBLIC_SHOPIFY_API_KEY` to exactly the backend `SHOPIFY_CLIENT_ID`.
- Set `NEXT_PUBLIC_SHOPIFY_APP_STORE_URL` only to the actual published Shopify listing. Before listing approval, install through Shopify's development dashboard.
- Point Shopify's embedded application URL at the frontend `/app` route; enable Shopify-managed installation and configure required scopes/redirects/webhooks.
- Configure backend `SHOPIFY_APP_PRICING_ENABLED=true`, Partner API credentials and exact plan handles; ensure Dashboard prices and 14-day trial match. Leave `LEGACY_MERCHANT_AUTH_ENABLED=false`.
- Test install/open/refresh/deep links, owner/staff permissions, provider OAuth, billing trial/upgrade/downgrade/cancel and uninstall/reinstall on a real safe Shopify store.
- Validate Meta/TikTok/Google delivery against provider test assets. The listing names Meta Ads (tester beta), TikTok Ads and Google Ads (Beta); see the listing's "Provider reviewer paths". Real V1/MCP runtime release verification remains unexecuted. Backend #145 CI built the production container. Local browser mocks do not prove live Shopify/provider behavior.

## Evidence and release limits

Backend Node 22 validation passed production build, all 49 migrations, zero drift, Prisma validation, lint/typecheck, pool-budget checks and 952 tests across 212 database-enabled files. PR #145 exact-head GitHub CI run 36853465571 succeeded, including the production Docker build. Its tested tree exactly matches the merged main tree listed above.

Frontend production build, lint and typecheck passed. Final configured readiness results and exact-head CI are recorded in PR #94. The readiness command includes the desktop suite and mobile landing-navigation check; the earlier focused integration checks and separate TikTok-disabled production-build regression also passed. Readiness fixtures exercise the production server with mocked API/Shopify responses and do not prove live integrations.

PR #94 must merge only after its final exact-head CI succeeds and all review threads are resolved. A successful code merge is separate from deployment and App Store readiness. Real Shopify install/open/reinstall, hosted billing, staff permissions, provider conversion delivery and authenticated V1/MCP runtime verification remain unexecuted release gates. No deployment or live account configuration was performed in this consolidation.

Next product phase: redesign the landing page and repair its bugs, preserving Shopify installation entry, actual product capabilities, current prices and the trial terms.
