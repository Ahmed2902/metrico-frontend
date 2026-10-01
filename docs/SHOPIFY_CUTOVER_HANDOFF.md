# Shopify app cutover — remaining integration work

Date: 2026-10-01. Backend implementation: Shopify cutover PR #140 plus MCP consent PR #144; main b03300a223018e278d157fe970a84b2cf188aa03.

## Implemented in this frontend consolidation

- Current App Bridge ID tokens on merchant API requests, one retry only when Shopify's response header requests it, and server-authorized shop/staff bootstrap.
- Shopify owns the current store; browser preferences and provider callback store IDs cannot select a different tenant.
- Standalone login/signup/recovery routes lead to Shopify entry. No merchant JWT refresh or token persistence in the new session client.
- Shopify hosted plan navigation exits the iframe; pricing is $49.99 Essentials / $84.99 Pro with a 14-day Pro-equivalent trial.
- Provider authorization opens a separate window and returns to a public completion page. Merchants refresh Connections to verify persisted provider status.
- Google incremental sync accepts QUEUED/RUNNING/COOLDOWN and does not claim completed ingestion or render invented totals.
- Attribution availability remains visible without recommendation confidence scores.

## Missing integrations completed — 2026-10-01

- **MCP consent:** `/auth/mcp/authorize?request_id=...` now provides a public Shopify handoff without calling merchant APIs or using browser shop parameters. Inside Shopify, open Developer → MCP access and paste the request ID (or use `/app/developer/mcp?request_id=...`). Review the client, registered callback, scopes, current shop and expiry; approve or deny, then follow the return link to the AI client. The frontend validates the callback against the preview. The backend filters consent stores to the verified Shopify store and rejects approval for another store. Pending requests are single-use; non-HTTPS callbacks are allowed only for HTTP loopback, including IPv6.
- **Server-side conversions:** Connections now configures Meta/TikTok pixel or dataset IDs and Events API tokens, optional test-event codes, and Google customer/manager/action IDs with explicit consent configuration. Google uses its existing OAuth connection and needs Data Manager scope. TikTok setup and manual sync honor the launch flag; existing destinations remain observable and disableable. Tokens are password inputs, cleared after a successful save, never read back or persisted by the UI. Owners/admins can configure and disable; selected-provider billing scope is enforced. Recent delivery status, errors, attempts and automatic retry times are visible with a provider filter and background refresh. There is no manual retry API; the UI does not invent one.
- **Shared reconciliation:** Connections shows schedules, queued/running work, backoff/retry, suspension reasons, last reporting/catalog success, and cooldown-aware manual sync for all configured providers. Visible pages poll; completion is read from server state. An accepted request is never presented as completed ingestion.
- **Shopify session UI/tests:** removed the inert in-app store selector and blank standalone email identity. Migrated login/recovery/callback, store-isolation, refresh-performance, shared-provider and Product × Ads scope/value/request-budget suites to Shopify entry/session behavior. Added MCP approval/denial/unsafe callback/expiry coverage, conversion configuration/role/plan/disable/retry coverage and queued-sync polling/cooldown coverage. `npm run test:shopify-integrations` runs the focused integration group; the broader `test:readiness` command also includes the new integration tests.

## Remaining code and release work

1. Migrate the remaining broad regression suites that still use obsolete workspace controls/classes, old provider fixtures or legacy refresh assumptions. The focused suite is not proof of full-system readiness.
2. Remove disabled standalone auth forms/services/callback bridge and backend compatibility code after real Shopify install/open/reinstall validation. Keep Google Ads OAuth and MCP OAuth.
3. Next product phase: redesign the landing page and repair its bugs, preserving Shopify installation entry and current pricing.

## Configuration and release validation

- Set `NEXT_PUBLIC_API_URL` to the backend origin and `NEXT_PUBLIC_SHOPIFY_API_KEY` to exactly the backend `SHOPIFY_CLIENT_ID`.
- Set `NEXT_PUBLIC_SHOPIFY_APP_STORE_URL` only to the actual published Shopify listing. Before listing approval, install through Shopify's development dashboard.
- Point Shopify's embedded application URL at the frontend `/app` route; enable Shopify-managed installation and configure required scopes/redirects/webhooks.
- Configure backend `SHOPIFY_APP_PRICING_ENABLED=true`, Partner API credentials and exact plan handles; ensure Dashboard prices and 14-day trial match. Leave `LEGACY_MERCHANT_AUTH_ENABLED=false`.
- Test install/open/refresh/deep links, owner/staff permissions, provider OAuth, billing trial/upgrade/downgrade/cancel and uninstall/reinstall on a real safe Shopify store.
- Validate Meta/TikTok/Google delivery against provider test assets. Real V1/MCP runtime release verification remains unexecuted. Backend #144 CI built the production container. Local browser mocks do not prove live Shopify/provider behavior.

## Evidence limits

Backend Node 22 validation passed build, migrations, zero drift, lint/typecheck/Prisma and 949 tests across 211 database-enabled files. Frontend Node 22 production build, lint/typecheck and focused browser checks passed. Production-server browser verification passed 68/68 selected Shopify/integration/operational/shared-provider/Product × Ads/request-budget tests, including narrow-screen coverage. See the implementation PR for its exact revision. Broader legacy suites remain ungreen. Backend #144 exact-head GitHub CI run 36844061277 passed all production gates, including the container build. Deployment and App Store submission remain HOLD.

## Frontend merge gate — PR #94

Implementation is published in PR #94 and remains unmerged. Final selected browser verification passed 68/68, plus a separate production build with `NEXT_PUBLIC_ENABLE_TIKTOK=false` passed the launch-flag regression. Production build, lint and typecheck passed.

The broader readiness audit remains ungreen: 53 passed and 20 failed before the configured stop limit; 3 tests were interrupted and 165 were not run (241 selected). Failures include obsolete standalone/manual-install assumptions, changed provider/quick-view/navigation/layout selectors and landing-page assertions. They require migration and bug triage; they are not all proven harmless. No full release-readiness pass is claimed.

Next: repair and rerun the remaining readiness suites, complete review and merge #94, then redesign the landing page and fix its bugs. Real Shopify lifecycle, billing, provider delivery and MCP runtime validation remain separate release gates. Backend #144 is already merged with green exact-head CI.
