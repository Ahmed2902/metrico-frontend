# Shopify app cutover — remaining integration work

Date: 2026-10-01. Backend implementation: merged PR #140, main c27e0cadd8d98fb904a6abb6abf426d9cc49bd1d.

## Implemented in this frontend consolidation

- Current App Bridge ID tokens on merchant API requests, one retry only when Shopify's response header requests it, and server-authorized shop/staff bootstrap.
- Shopify owns the current store; browser preferences and provider callback store IDs cannot select a different tenant.
- Standalone login/signup/recovery routes lead to Shopify entry. No merchant JWT refresh or token persistence in the new session client.
- Shopify hosted plan navigation exits the iframe; pricing is $49.99 Essentials / $84.99 Pro with a 14-day Pro-equivalent trial.
- Provider authorization opens a separate window and returns to a public completion page. Merchants refresh Connections to verify persisted provider status.
- Google incremental sync accepts QUEUED/RUNNING/COOLDOWN and does not claim completed ingestion or render invented totals.
- Attribution availability remains visible without recommendation confidence scores.

## Next code work, in order

1. **MCP OAuth consent:** backend authorization redirects to `/auth/mcp/authorize?request_id=...`, but a consent/approval frontend is missing. Build a secure handoff from external clients into the authenticated Shopify app, load the pending authorization request, choose only the authenticated shop, show scopes/client, and approve or deny through the existing backend. Preserve PKCE and validated client redirect URLs. The Developer page currently documents the endpoint only.
2. **Server-side conversions configuration:** expose backend destination configuration and delivery status for Meta CAPI, TikTok Events API and Google Data Manager. Provide the required provider destination IDs, secret-token inputs, Google customer/action/consent configuration, disable controls, and delivery errors/retry state. Respect Shopify role and selected-provider plan scope. Backend delivery exists; public CAPI pages do not constitute merchant configuration.
3. **Reconciliation status UX:** integrate `/v1/stores/:storeId/advertising/reconciliation` and its provider statuses, retry/cooldown times and errors. Google queued handling is present, but a complete shared scheduler panel and automatic status refresh across all three channels are absent.
4. **Regression-suite migration:** existing tests still assume standalone login/refresh, in-app store switching, older headings, controls, CSS classes and legacy provider fixtures. Shopify sessions intentionally prohibit arbitrary store switching. Update those assertions/fixtures to the current workspace and add real Shopify lifecycle coverage. Do not treat the focused passing suite as full readiness.
5. **Legacy auth deletion after cutover validation:** legacy forms/services/callback bridge and backend password/Google merchant-auth compatibility code are disabled or no longer routed, but remain in source for rollback. Delete them in a separate cleanup after real installs are verified. Keep Google Ads OAuth and MCP OAuth.

## Configuration and release validation

- Set `NEXT_PUBLIC_API_URL` to the backend origin and `NEXT_PUBLIC_SHOPIFY_API_KEY` to exactly the backend `SHOPIFY_CLIENT_ID`.
- Set `NEXT_PUBLIC_SHOPIFY_APP_STORE_URL` only to the actual published Shopify listing. Before listing approval, install through Shopify's development dashboard.
- Point Shopify's embedded application URL at the frontend `/app` route; enable Shopify-managed installation and configure required scopes/redirects/webhooks.
- Configure backend `SHOPIFY_APP_PRICING_ENABLED=true`, Partner API credentials and exact plan handles; ensure Dashboard prices and 14-day trial match. Leave `LEGACY_MERCHANT_AUTH_ENABLED=false`.
- Test install/open/refresh/deep links, owner/staff permissions, provider OAuth, billing trial/upgrade/downgrade/cancel and uninstall/reinstall on a real safe Shopify store.
- Validate Meta/TikTok/Google delivery against provider test assets. Real V1/MCP release smoke and a fresh production image build remain unexecuted. Local browser mocks do not prove live Shopify/provider behavior.

## Evidence limits

Backend Node 22 validation passed build, migrations, zero drift, lint/typecheck/Prisma and 941 tests across 210 database-enabled files. Frontend Node 22 production build, lint/typecheck and focused browser checks passed. Broader legacy suites remain ungreen. GitHub Actions account quota failures do not provide new exact-head CI evidence. Deployment and App Store submission remain HOLD.
