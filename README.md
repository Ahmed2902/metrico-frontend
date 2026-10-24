# Metrico — Merchant Intelligence Frontend

**Shopify commerce analytics and TikTok advertising intelligence in a multi-tenant Next.js console.**

[Product website](https://metrico.live) · [Backend](https://github.com/Ahmed2902/Metrico-backend) · [Demo data specification](https://github.com/Ahmed2902/Metrico-backend/blob/main/docs/DEMO_DATA_MODE.md)

> This source repository is **private**. Portfolio visitors without access should use the product website and project description, not a private GitHub link.

## Product experience

- **Commerce:** sales, customers, products, inventory, locations, refunds and discounts.
- **Marketing:** campaigns, ad groups, ads and Product × Ads evidence where supported.
- **Intelligence:** product-level insights, performance context, data-quality limitations and next-step recommendations.
- **Demo Data Mode:** read-only, clearly labeled TikTok campaign data linked to the signed-in store's real Shopify catalog. Simulated metrics are kept separate from real merchant revenue.
- **Connections & settings:** authorized store/integration workflows, role-aware presentation and diagnostics.

Data from Shopify and advertising providers is deliberately distinguished. The interface does not claim to calculate causal incrementality or autonomous budget optimizations from descriptive data.

## Application architecture

```mermaid
flowchart LR
    Merchant["Merchant browser"] --> Next["Next.js App Router"]
    Next --> UI["Commerce / Marketing / Intelligence modules"]
    UI --> API["Metrico Express API"]
    API --> Shopify["Shopify commerce data"]
    API --> Ads["TikTok advertising data"]
    API --> Pg[("PostgreSQL / Prisma")]
    UI -. Demo selected .-> Demo["Demo read contracts"]
    Demo --> Isolated[("Isolated PGlite dataset (backend)")]
```

The frontend is responsible for presentation, routes, authentication state, query caching and live/demo-mode distinctions. The backend enforces store membership, subscription and safe read-only demo semantics.

## Technology

Next.js 15, React 19, TypeScript, CSS/Tailwind, Sentry, Playwright, Jest-compatible Node-based scripts, GitHub Actions and containerized deployment. See `package.json` for precise versions.

## Local development

Requirements: **Node.js 22**, a running Metrico backend and a Shopify development store for provider integration testing.

Create `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# The Shopify client key is public, never expose Shopify client secrets:
NEXT_PUBLIC_SHOPIFY_API_KEY=your-public-development-key
```

Then:

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. The backend must allow the exact frontend origin via CORS.

```bash
npm run lint
npm run typecheck
npm run build
```

The Shopify OAuth callback bridge lives in the frontend and forwards the untouched Shopify callback query to the backend for signature/state verification and token exchange. Set the authorized redirect URL consistently in the Shopify app.

## Code map

- `src/app/` — Next.js route boundaries, layouts and callback handlers.
- `src/modules/` — merchant-facing domain features.
- `src/shared/` — reusable UI, client utilities and shared contracts.
- `tests/` — unit and end-to-end suites.
- `docs/` — implementation and operational notes.
- `.github/workflows/` — CI and image publication.

## Portfolio engineering story

The interesting problem is not simply drawing charts. It is handling **multiple sources of evidence** without overstating certainty: Shopify represents commerce truth, advertising providers report their own attribution, and demo data remains explicitly simulated and isolated. The user experience makes those distinctions understandable to merchants.

**Developer:** [Ahmed Abdelrahman](https://github.com/Ahmed2902)
