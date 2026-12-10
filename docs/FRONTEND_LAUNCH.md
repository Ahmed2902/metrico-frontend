# Frontend launch contract

This document keeps the public landing page aligned with the product merchants can actually use.

## Product positioning

Metrico V1 is historical decision intelligence for paid growth.

The landing page should preserve this mental model:

1. Shopify provides commerce/operating truth.
2. Meta provides provider-attributed paid-demand evidence.
3. Metrico deterministically connects products, ads, economics, inventory trust, first-party behavior and data quality without erasing source boundaries.
4. The merchant receives explainable risks, opportunities, recommendations and investigation ideas backed by the evidence that exists today.

Inventory is an important constraint, not the entire product.

## V1 truth boundary

Public copy must not present these as shipped V1 capabilities:

- causal incrementality
- learned spend-response curves
- forecasting
- MMM runtime optimization
- autonomous budget allocation
- guaranteed future outcomes

Current-velocity days cover is observed runway evidence, **not a forecast**. Metrico Pixel attribution is descriptive observed evidence, **not causal lift**.

## Public provider status

- **Shopify — available.** Catalog, variants, inventory, locations, orders, refunds and operating history are merchant-facing product surfaces.
- **Meta Ads — tester beta (invitation only).** OAuth, account selection, hierarchy, insights, catalogs, mappings, tracking setup and analytical surfaces exist. Access is a manual Tester beta: a merchant sends their Facebook ID from Connections, Metrico adds them by hand, and Meta sends its own invitation. Metrico makes no role-invitation writes in Meta. Name it in the App Store listing as Meta Ads and say it is by invitation during the beta.
- **Metrico Pixel — beta until production extension + real-store journey validation passes.** Installation/status, behavioral analytics, sessions, journeys, attribution and operational-health UI exist; public wording must not imply causal measurement.
- **TikTok Ads — available.** OAuth, account selection, sync, monitor and purchase-event sharing flows exist, and it is the channel that works end to end with a test advertiser account and with demo data. Name it in the App Store listing as TikTok Ads.
- **Google Ads (Beta) — reporting beta.** Merchant Google Ads OAuth is separate from merchant authentication. In the app and in the listing it is always written **Google Ads (Beta)**. Verify real account permissions and reporting sync before claiming operational validation.

## Recommendation truth

V1 recommendations are deterministic and read-only. They use calculated thresholds and source-labelled facts. Do not present internal evidence-quality/confidence scores to merchants or invent missing totals.

Do not convert illustrative landing-page examples into claims of prediction. Any future autonomous provider write capability requires explicit merchant opt-in and separate safety/guardrail work.

## Shopify merchant authentication

Merchant authentication starts in Shopify Admin using App Bridge ID tokens and backend token exchange. Do not offer a separate password or Google account sign-in flow. Google OAuth is used only to connect Google Ads. Local development has an explicit backend development auto-session and must not ship as production authentication.

## Pricing contract

The launch pricing contract is:

- Essentials — $34.99 USD per 30 days
- Pro — $49.99 USD per 30 days
- eligible stores receive a Shopify-approved 14-day trial that keeps the features of the plan the merchant picked; returning-store eligibility is confirmed by Shopify
- Essentials is the full product for one store: every connected ad channel with campaign-level reads, Visitor Journeys, advanced attribution, read-only MCP, 3 team seats and up to 10 top recommendations
- Pro adds 10 team seats, up to 50 top recommendations, ad-level reads (ads, creatives, ad exposure, Product × Ads) and cross-channel findings

Source: the backend's `docs/BILLING_PLANS.md`, updated 2026-12-10. There is no ad-channel selection step on either plan.

The landing page, structured metadata, frontend billing gates, backend billing catalog and Shopify hosted pricing configuration must use these same plan names, prices and entitlements before paid launch.

## Conversion funnel

Track the meaningful funnel instead of vanity page events:

`landing_view → pricing_view → Shopify install → authenticated app open → hosted plan approval → provider connected → first finding viewed`

Section-view events remain useful for diagnosing landing-page comprehension.

## Release verification

Every release that materially changes marketing, auth or provider setup should pass:

- ESLint
- TypeScript typecheck
- production Next.js build
- Playwright readiness/E2E smoke tests
- desktop + mobile route walk
- keyboard navigation check
- reduced-motion check
- 360 / 390 / 768 / 1024 / 1440 / 1920 responsive review
- Lighthouse performance/accessibility review on the deployed preview when Vercel allows a build
- legal links and support contact verification
- provider-status copy review against backend reality
- source/truth-boundary copy review against ShopifyBackend issue #41

