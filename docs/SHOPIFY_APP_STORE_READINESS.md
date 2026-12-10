# Shopify App Store frontend companion

Ahmed set Essentials at $34.99 USD and Pro at $49.99 USD every 30 days, with 14 trial days on both plans for Shopify-eligible stores, on 2026-12-10 (Africa/Cairo). Trial entitlements follow the selected plan. Essentials is the full product for one store with 3 team seats and 10 top recommendations; Pro adds 10 seats, 50 top recommendations, ad-level reads and cross-channel findings (the backend's `docs/BILLING_PLANS.md` is the source). Source catalogs already match. [The listing package](SHOPIFY_APP_STORE_LISTING.md) supplies the exact Partner form copy, pricing and plan features, the provider reviewer paths, public links, asset captions and an English screencast script. The listing names Meta Ads, TikTok Ads and Google Ads (Beta). Contacts remain pending the domain; these documents do not create hosted plans or account approvals.

## Merchant changes

`/app/billing` is available without an active subscription and shows the catalog, eligibility-qualified trial, renewal/cancellation state, owner/admin Shopify-hosted plan action, subscription refresh and public support/privacy links. There is no channel selection: every plan includes every connected ad channel. Legacy authentication entry pages continue to redirect to Shopify installation.

Production `/app` HTML documents are delivered through a fixed-origin document route that places the public API-key meta tag and current Shopify App Bridge CDN before every other script. Initialization waits for that SDK rather than injecting a duplicate after hydration. Embedded app responses have Shopify framing policy, private/no-store headers and noindex. RSC navigation and assets bypass the document route; local development retains its automatic local session. Public marketing/policy pages remain static.

Privacy, terms, refund, cookies and data deletion pages describe Shopify authentication/billing and removal. Privacy describes advertising purchase disclosure and separate buyer permissions. These are implementation drafts: verify legal entity, actual subprocessors, retention, operating practices and monitored contacts before publication.

## Production configuration

- `NEXT_PUBLIC_API_URL`: public HTTPS backend origin.
- `NEXT_PUBLIC_SITE_URL`: required canonical public HTTPS origin of this exact frontend deployment. The server must be able to fetch its own documents at this origin; configure preview deployments with their own reachable origin rather than pointing them at a different release.
- `NEXT_PUBLIC_SHOPIFY_API_KEY`: the public Shopify client ID, equal to backend `SHOPIFY_CLIENT_ID`; never a secret.
- `NEXT_PUBLIC_SUPPORT_EMAIL`: real monitored mailbox, matching the listing and backend support configuration.
- `NEXT_PUBLIC_SHOPIFY_APP_STORE_URL`: actual approved Shopify-owned listing/install URL when published.

Backend `SHOPIFY_APP_URL` must target this frontend `/app` route. The backend configuration generator includes the frontend callback and backend webhook URLs. Configure hosted Essentials $34.99 / Pro $49.99 USD every 30 days with eligible 14-day trials in Shopify's dashboard, then verify live billing. A test store subscribed at the old prices ($49.99 and $84.99) fails the backend's contract check until it approves its plan again. Nothing in this PR creates or approves a charge.

## Verification and limitations

Local lint, typecheck and production build pass. Focused production browser tests cover plan decline/recovery, external URL rejection, member restrictions, blocked browser storage, CSP, Shopify token bootstrap/retry, MCP authorization and conversion configuration.

The initial all-desktop run had 183 passing, 76 failing and 2 skipped. This companion repairs authenticated store recovery, restores merchant control hit areas and responsive drawer width, and aligns palette/text assertions with the merged editorial UI while retaining functional checks. A subsequent broad run reached 247 passing, 12 failing and 2 skipped; targeted repairs then passed 16 tests (1 feature-conditional skip). The configured production release-readiness run then passed 249 desktop tests (1 feature-conditional skip) and the mobile navigation test. Some older, non-release specs still expect retired overview charts and legacy advertising/Product Ads APIs; they require migration rather than pretending the old UI still ships. Review the overlap with current UI/session PRs before merging.

Production HTML regression tests check literal first-script ordering on static and dynamic app routes. A CDN script fixture establishes authentication from the script itself and checks that client navigation neither reinjects the SDK nor causes a browser hydration error. These tests do not prove real Shopify SDK initialization, incognito embedded behavior, provider credentials, Partner plan state or live runtime smoke. Validate those in a linked Shopify development/review installation. The backend audit keeps requirement 2.2.3 as needing live review. See its requirement-by-requirement report.

Document delivery adds one internal HTTP fetch for full app-page loads and buffers their HTML (5 MB limit, 15-second timeout). It forwards no cookies or access tokens, allows only same-origin app paths and redirects, and returns a recoverable 503 when configuration or source delivery fails. Verify deployment routing, cold starts and actual load performance. RSC navigation and public pages avoid this extra fetch.

## Live reviewer journey

Install and reopen from Shopify without a separate password. Decline then approve a hosted plan. Verify trial/renewal/Essentials/Pro changes, canceled access and reinstall. Exercise the website in Chrome incognito and inside Shopify. Enable the updated pixel and test permitted/denied/withdrawn marketing consent on a real storefront. Exercise the registered MCP OAuth approval and tools with a real OAuth token. Test all compliance webhooks, support/privacy links and data exports. Record English reviewer instructions and a screencast with safe accounts. Reviewers can test TikTok Ads with a test advertiser account; Meta Ads needs a Meta test account added as a Tester by Metrico, and Google Ads (Beta) needs a test account, otherwise they are reviewed from the screencast. The listing's "Provider reviewer paths" section has the wording.
