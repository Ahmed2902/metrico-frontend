# Metrico Frontend

Merchant-facing frontend for Metrico V1 historical decision intelligence.

Metrico keeps four evidence layers explicit instead of collapsing them into one metric:

1. Shopify commerce truth
2. Meta/TikTok provider-attributed advertising evidence
3. deterministic Product × Ads / shared-exposure evidence
4. privacy-minimized Metrico Pixel behavior, journeys, and descriptive attribution

V1 explains what happened, why the observed evidence matters, what to inspect next, and how trustworthy the conclusion is. It does **not** claim causal incrementality, forecasting, MMM optimization, or autonomous budget allocation.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind/PostCSS plus feature-owned CSS
- short-lived access tokens in memory + refresh-session cookie
- backend APIs from `Ahmed2902/ShopifyBackend`

## Local setup

Requirements:

- Node.js 22
- Metrico backend on port `3001`
- Shopify development store for provider E2E testing

Create `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPPORT_EMAIL=
# Optional provider-agnostic landing analytics receiver.
NEXT_PUBLIC_ANALYTICS_ENDPOINT=
```

Then:

```bash
npm install
npm run dev
```

Frontend: `http://localhost:3000`

The backend must allow the exact frontend origin through CORS.

## Shopify OAuth callback bridge

Shopify requires the OAuth `redirect_uri` host to match the configured app host. The frontend therefore owns the public callback bridge and forwards the untouched query to the backend for HMAC/state verification and token exchange.

Local development:

```text
App URL:
http://localhost:3000

Allowed redirection URL:
http://localhost:3000/api/shopify/callback
```

The frontend bridge forwards to:

```text
http://localhost:3001/v1/integrations/shopify/callback
```

Production uses the same pattern with the stable HTTPS frontend origin. `NEXT_PUBLIC_API_URL` may still point to a separate backend host.

## Current merchant surfaces

### Shopify

- connect / reconnect
- catalog, variants, inventory, locations
- orders, refunds, historical order backfill
- sync/reconciliation status
- Owner/Admin privacy data-request export review

### Advertising

- Meta OAuth, account/catalog configuration, sync and tracking setup
- Meta campaign, ad-set, ad, creative, Product × Ads and mapping-review surfaces
- TikTok OAuth/configuration/sync and bounded monitor where provider access is enabled
- provider-attributed evidence remains labelled as provider evidence

### Metrico Pixel

- install / repair and provider status
- operational ingestion/worker health for Owner/Admin
- behavioral overview, products, collections and privacy-normalized landing pages
- session explorer and pseudonymous visitor journeys
- first/last/assist/path descriptive attribution
- exact Meta-ad touch and mapping evidence

### Intelligence

- historical overview and performance
- deterministic opportunities, risks and recommendations
- evidence quality / limitations
- inventory trust settings
- data-quality and freshness surfaces

## Application architecture

Route files remain thin; feature modules own UI, contracts, and business-facing behavior.

```text
src/
  app/                    # routing / route boundaries
  modules/
    auth/
    session/
    shell/
    shopify/
    advertising/
    ads/
    analytics/
    intelligence/
    pixel/
    integrations/
    products/
    inventory/
    orders/
    locations/
    reports/
    recommendations/
    landing/
  shared/
    components/ui/
    hooks/
    lib/
```

Frontend modules consume stable backend business APIs rather than re-implementing provider logic in the browser.

## Data boundaries

The frontend must preserve backend truth boundaries:

- Shopify orders/revenue/refunds/inventory are commerce truth.
- Meta/TikTok conversions and ROAS remain provider-attributed claims.
- shared/multi-product exposure never invents per-product spend allocation.
- Metrico Pixel behavior/attribution is observed first-party evidence, not commerce truth and not causal lift.
- current-velocity inventory cover is not a forecast.
- recommendations are deterministic/read-only in V1 and expose evidence, limitations and confidence.

## Landing analytics

The current conversion vocabulary includes events such as:

- `landing_view`
- `hero_install_click`
- `hero_demo_click`
- `product_understanding_view`
- `campaign_intelligence_view`
- `creative_intelligence_view`
- `pricing_view`
- `pricing_cta_click`
- `signup_started`
- `shopify_connect_started`
- `shopify_connected`
- `meta_connect_started`
- `meta_connected`
- `first_insight_viewed`
- `first_recommendation_viewed`

No network analytics call is made unless `NEXT_PUBLIC_ANALYTICS_ENDPOINT` is configured.

## Verification

Before external-provider testing:

```bash
npm run lint
npm run typecheck
npm run build
npm run test:readiness
```

For the full browser suite:

```bash
npm run test:e2e
```

Then follow `docs/INTENSIVE_TESTING_CHECKLIST.md` against the real backend/test-store environment. The backend production rollout order lives in `ShopifyBackend/docs/V1_PRODUCTION_ROLLOUT_RUNBOOK.md`.
