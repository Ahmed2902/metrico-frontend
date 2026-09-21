# Stride UI overhaul readiness status

This document tracks the implementation status of `STRIDE_UI_REDESIGN_PLAN.md` for the current overhaul branch.

## Implemented

- Shopify manual sync now treats the initial `202 Accepted` response as queued work and polls the sync run until a terminal state before showing completion.
- Advertising keeps Meta currencies separate, defaults the KPI view to the Shopify store currency when available, and provides an explicit currency switcher.
- Product × Ads uses merchant-facing mapping coverage language and keeps shared/unmapped spend separate.
- Meta tracking distinguishes Installed, Partially installed, and Not installed states, preserves merchant UTM terminology, and explains automatic versus manual setup paths.
- Insights is a deterministic business brief; the V1 free-text chat surface is removed.
- Home gives Decisions higher visibility and keeps commerce, paid-media, storefront, supply, and data-health evidence distinct.
- Storefront has an observed-session funnel plus cart/checkout abandonment interpretation from backend-owned deterministic metrics.
- Storefront session and journey surfaces prefer Shopify names/SKUs and no longer expose raw Shopify IDs as primary labels.
- Products and Inventory support a reusable product quick-view drawer with variant-level sales and inventory context.
- Product detail shows variant sales/inventory context with clearer merchant-facing labels.
- Collections, Products, Inventory, Advertising, Storefront, and shared tables use the calmer table-first visual treatment and final polish layer.
- Regression coverage was added for async Shopify sync, multi-currency Advertising, Storefront funnel semantics, product quick view, and Insights guardrails, and these tests are part of the release-readiness command.

## Deliberately not fabricated

Some ideas in the original visual plan require read models that do not currently exist. The UI does not invent those values. Examples include collection-level traffic conversion where no exact joined endpoint exists, product-scoped Pixel conversion inside the quick-view drawer, and location-attributed demand velocity where Shopify commerce evidence is store-wide. The UI links to the authoritative existing surface instead and explains the limitation.

## Final gate

Before the PR is ready to merge, GitHub CI must pass lint, typecheck, production build, and the release-readiness Playwright suite. Provider-dashboard smoke checks remain separate from mocked application regression coverage.
