# Frontend launch contract

This document keeps the public landing page aligned with what merchants can actually use.

## Product positioning

Northstar is commerce intelligence for paid growth. The landing page should explain one mental model:

1. Shopify provides operating truth.
2. Meta/TikTok provide paid-demand context.
3. Northstar understands product, campaign, creative, forecast, and confidence context together.
4. The merchant receives an explainable investment decision rather than another isolated metric dashboard.

Inventory is a major constraint in the decision, not the entire product.

## Public provider status

- **Shopify — Available.** Catalog, variants, inventory, locations, orders, refunds, and operating history are production data surfaces.
- **Meta Ads — Beta.** Backend support exists for OAuth, account/campaign/ad-set/ad hierarchy, catalogs, insights, and product mapping. Public wording should only advance beyond Beta when the merchant-facing frontend flow and operational monitoring are ready.
- **TikTok Ads — Coming next.** The multi-platform foundation exists, but the landing page must not label TikTok live until OAuth, sync, insights, mapping, and merchant-facing workflows are complete.

## Recommendation truth

Illustrative recommendation examples may explain the product, but live merchant actions must not be presented unless the necessary provider data, mapping, forecast evidence, and confidence checks are available.

Recommendations are read-only by default. Any future autonomous write capability requires explicit merchant opt-in plus deterministic guardrails outside the model.

## Google OAuth

The frontend renders `Continue with Google` only when `NEXT_PUBLIC_GOOGLE_AUTH_URL` is configured. Do not configure it until the backend OAuth start/callback/account-linking/session flow is production-ready. A disabled or dead OAuth button must never appear in production.

## Pricing contract

The landing page currently publishes:

- Starter — $49/month
- Growth — $149/month

Before paid launch, billing, entitlements, store/account limits, refresh frequency, and support promises must match the public plan copy exactly.

## Conversion funnel

Track the meaningful funnel instead of vanity page events:

`landing_view → pricing_view → signup_started → shopify_connect_started → shopify_connected → meta_connect_started → meta_connected → first_insight_viewed → first_recommendation_viewed`

Section-view events remain useful for diagnosing landing-page comprehension.

## Release verification

Every release that materially changes the marketing or auth funnel should pass:

- ESLint
- TypeScript typecheck
- production Next.js build
- Playwright desktop smoke tests
- Playwright mobile smoke tests
- keyboard navigation check
- reduced-motion check
- 360 / 390 / 768 / 1024 / 1440 / 1920 responsive review
- Lighthouse performance/accessibility review on the deployed preview
- legal links and support contact verification
- provider-status copy review against backend reality
