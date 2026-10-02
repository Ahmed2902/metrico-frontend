# Shopify App Store frontend companion

## Merchant changes

`/app/billing` is available without an active subscription and shows the catalog, eligibility-qualified trial, renewal/cancellation state, owner/admin Shopify-hosted plan action, subscription refresh, Essentials channel selection and public support/privacy links. Legacy authentication entry pages continue to redirect to Shopify installation.

Current Shopify App Bridge CDN is declared with Next `beforeInteractive`, with a server-rendered public API-key meta tag. Initialization waits for that SDK rather than injecting a duplicate after hydration. Embedded app and MCP authorization responses have Shopify framing policy, private/no-store headers and noindex. Public marketing/policy pages remain static.

Privacy, terms, refund, cookies and data deletion pages describe Shopify authentication/billing and removal. Privacy describes advertising purchase disclosure and separate buyer permissions. These are implementation drafts: verify legal entity, actual subprocessors, retention, operating practices and monitored contacts before publication.

## Production configuration

- `NEXT_PUBLIC_API_URL`: public HTTPS backend origin.
- `NEXT_PUBLIC_SITE_URL`: public HTTPS frontend origin.
- `NEXT_PUBLIC_SHOPIFY_API_KEY`: the public Shopify client ID, equal to backend `SHOPIFY_CLIENT_ID`; never a secret.
- `NEXT_PUBLIC_SUPPORT_EMAIL`: real monitored mailbox, matching the listing and backend support configuration.
- `NEXT_PUBLIC_SHOPIFY_APP_STORE_URL`: actual approved Shopify-owned listing/install URL when published.

Backend `SHOPIFY_APP_URL` must target this frontend `/app` route. The backend configuration generator includes the frontend callback and backend webhook URLs. Configure hosted Essentials $49.99 / Pro $84.99 USD every 30 days with eligible 14-day trials in Shopify's dashboard, then verify live billing. Nothing in this PR creates or approves a charge.

## Verification and limitations

Local lint, typecheck and production build pass. Focused production browser tests cover plan decline/recovery, external URL rejection, member restrictions, blocked browser storage, CSP, Shopify token bootstrap/retry, MCP authorization and conversion configuration.

The broader current frontend suite remains red: local all-desktop run had 183 passing, 76 failing and 2 skipped. Many failures assert the previous green palette, prior headings/labels and former shell sizes after merged main's redesign. Others concern store-recovery UI and performance/chart/read contracts. This companion does not disable or weaken those gates. Exact PR CI remains the merge gate, and these failures need resolution together with the overlapping open UI/session PRs. Review current diff before merging overlapping public-page changes.

Mocked Shopify bridge and API tests do not prove actual App Bridge CDN execution/document ordering, incognito embedded behavior, provider credentials, Partner plan state or live runtime smoke. Validate those in a linked Shopify development/review installation. Strict first-script ordering is still an explicit deployment review item because Next streaming emits framework scripts ahead of its `beforeInteractive` queue. See the backend requirement-by-requirement report.

## Live reviewer journey

Install and reopen from Shopify without a separate password. Decline then approve a hosted plan. Verify trial/renewal/Essentials/Pro changes, canceled access and reinstall. Exercise the website in Chrome incognito and inside Shopify. Enable the updated pixel and test permitted/denied/withdrawn marketing consent on a real storefront. Exercise the registered MCP OAuth approval and tools with a real OAuth token. Test all compliance webhooks, support/privacy links and data exports. Record English reviewer instructions and a screencast with safe accounts.
