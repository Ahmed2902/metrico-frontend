# Northstar Frontend

Commerce-intelligence frontend for combining Shopify supply/commerce truth with Meta paid-demand signals.

The current application is Shopify-first: merchants can create an account, authorize a Shopify store, import catalog/inventory, backfill orders/refunds, and inspect the normalized operating data. Meta Ads and recommendation surfaces remain gated until their backend sync and mapping pipeline are live.

## Stack

- Next.js 15
- React 19
- TypeScript
- CSS modules by feature/design system (no runtime UI framework dependency)
- Backend API authentication with short-lived access tokens in memory + refresh cookie

## Local setup

Requirements:

- Node.js 22
- Shopify backend running locally on port `3001`
- A Shopify development store for OAuth and data testing

Create `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Install and run:

```bash
npm install
npm run dev
```

Frontend: `http://localhost:3000`

The backend must allow `http://localhost:3000` as its CORS origin.

### Shopify app URL and OAuth callback

Shopify requires the OAuth `redirect_uri` host to match the app's configured **App URL** host. Because the merchant application lives on the frontend host, Shopify should return to the frontend callback route, which immediately forwards the untouched callback query to the backend for HMAC/state verification and token exchange.

For local development, configure the Shopify app with:

```text
App URL:
http://localhost:3000

Allowed redirection URL / SHOPIFY_REDIRECT_URI:
http://localhost:3000/api/shopify/callback
```

The frontend callback forwards to:

```text
http://localhost:3001/v1/integrations/shopify/callback
```

For production, use the same rule with your stable frontend origin. Example:

```text
App URL:
https://app.example.com

Allowed redirection URL / SHOPIFY_REDIRECT_URI:
https://app.example.com/api/shopify/callback
```

`NEXT_PUBLIC_API_URL` can still point to a different backend host such as `https://api.example.com`; the frontend callback bridge is what satisfies Shopify's same-host OAuth requirement.

## Merchant flow

```text
Landing page
  → Create account
  → Authenticated session
  → Integrations
  → Enter *.myshopify.com domain
  → Shopify OAuth authorization
  → Frontend /api/shopify/callback
  → Backend OAuth verification + token exchange
  → Return to /app/integrations
  → Catalog + inventory sync
  → Orders + refunds bulk backfill
  → Operating workspace ready
```

### Shopify E2E test

For the strongest integration test, use a Shopify development store created with generated test data.

1. Open `/signup` and create the owner account.
2. On Integrations, enter the development store domain, for example `example-store.myshopify.com`.
3. Approve the Shopify OAuth installation.
4. Confirm Shopify first reaches `/api/shopify/callback` on the frontend host, then the backend callback, then returns to `/app/integrations?shopify=connected&...`.
5. Run **Finish Shopify setup**.
6. Confirm catalog/inventory sync completes.
7. Allow the order/refund Bulk Operation to finish; the UI polls its status.
8. Inspect:
   - `/app/overview`
   - `/app/products`
   - `/app/inventory`
   - `/app/orders`
   - `/app/locations`
   - individual product and order detail pages
9. Change inventory or create/refund a test order in Shopify and verify the backend webhook/reconciliation flow updates the frontend data.

## Application architecture

Next.js route files stay thin. Business features own their UI and behavior.

```text
src/
  app/                         # routing only
  modules/
    auth/                      # login/signup UI + auth client
    session/                   # authenticated user/store context
    shell/                     # navigation, top bar, workspace chrome
    shopify/                   # Shopify API contracts/client/hooks
    overview/
    inventory/
    products/
    orders/
    locations/
    integrations/
    activity/
    settings/
    ads/                       # intentionally gated until Meta sync
    recommendations/           # intentionally gated until intelligence layer
    landing/
  shared/
    components/ui/             # reusable product primitives
    lib/                       # transport + formatting helpers
```

Feature components should depend on the shared Shopify client/contracts rather than constructing provider URLs or authorization headers themselves.

## Data boundaries

The frontend does not invent provider data.

- Shopify pages show normalized Shopify facts from backend read models.
- Untracked inventory is not silently treated as zero stock.
- Meta pages do not pretend Meta is connected before provider sync exists.
- SCALE / HOLD / REDUCE / PAUSE recommendations will consume evidence-backed combined data after the Meta mapping and intelligence layers are implemented.

## Verification

Run the same checks as CI:

```bash
npm run lint
npm run typecheck
npm run build
```

Every pull request runs these checks on Node.js 22.
