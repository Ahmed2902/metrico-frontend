# Frontend launch contract

This document keeps the public landing page aligned with the product merchants can actually use.

## Product positioning

Stride V1 is historical decision intelligence for paid growth.

The landing page should preserve this mental model:

1. Shopify provides commerce/operating truth.
2. Meta provides provider-attributed paid-demand evidence.
3. Stride deterministically connects products, ads, economics, inventory trust, first-party behavior and data quality without erasing source boundaries.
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

Current-velocity days cover is observed runway evidence, **not a forecast**. Stride Pixel attribution is descriptive observed evidence, **not causal lift**.

## Public provider status

- **Shopify — available.** Catalog, variants, inventory, locations, orders, refunds and operating history are merchant-facing product surfaces.
- **Meta Ads — available/beta while real-store validation is ongoing.** OAuth, account selection, hierarchy, insights, catalogs, mappings, tracking setup and analytical surfaces exist. Wording should reflect operational maturity rather than pretend the provider is disconnected or unimplemented.
- **Stride Pixel — beta until production extension + real-store journey validation passes.** Installation/status, behavioral analytics, sessions, journeys, attribution and operational-health UI exist; public wording must not imply causal measurement.
- **TikTok Ads — integration foundation/beta where developer access is enabled.** OAuth/configuration/sync/monitor flows exist, but additional-provider identity/mapping expansion remains after the Shopify + Meta + Pixel V1 proof gate.
- **Google Ads — not a current V1 advertising integration.** Do not advertise it as live merely because Google account OAuth exists for authentication.

## Recommendation truth

V1 recommendations are deterministic and read-only. They may say what evidence suggests the merchant should inspect or test next, and must expose confidence/quality/limitations when they matter.

Do not convert illustrative landing-page examples into claims of prediction. Any future autonomous provider write capability requires explicit merchant opt-in and separate safety/guardrail work.

## Google account authentication

`Continue with Google` starts the backend-owned account OAuth flow at `/v1/auth/google/start`. The backend owns OAuth configuration, state, callback handling, account linking and session creation. The button is account authentication only; it must never be presented as Google Ads integration.

## Pricing contract

The launch pricing contract is:

- Essentials — $49/month
- Pro — $99/month
- every new store starts with a 14-day Pro trial
- Essentials supports one active advertising channel and up to 10 current recommendations
- Pro unlocks multiple advertising channels, Visitor Journeys, advanced attribution and up to 50 current recommendations

The landing page, structured metadata, frontend billing gates, backend billing catalog and Shopify hosted pricing configuration must use these same plan names, prices and entitlements before paid launch.

## Conversion funnel

Track the meaningful funnel instead of vanity page events:

`landing_view → pricing_view → signup_started → shopify_connect_started → shopify_connected → meta_connect_started → meta_connected → first_insight_viewed → first_recommendation_viewed`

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
