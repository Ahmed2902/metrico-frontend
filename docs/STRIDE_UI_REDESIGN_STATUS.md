# Metrico UI overhaul readiness status

This document tracks the implementation status of `STRIDE_UI_REDESIGN_PLAN.md` for the current overhaul branch.

## Implemented

- Shopify manual sync treats the initial `202 Accepted` response as queued work, polls the sync run to a terminal state, keeps `PARTIAL` as an attention state, and updates merchant-facing last-successful-sync state only after a clean success.
- Advertising has merchant-facing date controls, true Meta ad-account scope, per-currency KPI views, campaign scope, a performance funnel, campaign table, warnings/decisions, account health, and all-currency reporting. Currencies are never blended without FX conversion.
- Campaign, ad-set, and ad tables keep raw provider IDs out of primary cells and support accessible right-side quick-view drawers with daily performance and provider evidence. Full detail pages remain available.
- Product × Ads uses merchant-facing mapping coverage language, keeps shared/unmapped spend separate, supports date controls, and opens a product drawer with Shopify revenue, mapped Meta spend, variants, inventory, mapped ads, trend, and current decisions.
- Meta tracking distinguishes Installed, Partially installed, and Not installed states, preserves existing merchant URL parameters, explains automatic versus manual setup paths, and presents the workflow as Audit → Review → Auto-fix supported → Manual remaining → Re-sync Meta.
- Insights is a deterministic business brief; the V1 free-text chat surface is removed.
- Home prioritizes business performance, Decisions, storefront conversion, inventory pressure, customer context, top products, paid-platform sessions, and data health while keeping evidence sources distinct.
- Home supports Today, Yesterday, 7/14/30/90 days, This month, Last month, and explicit custom ranges.
- Home paid acquisition uses first-party paid-platform sessions. Meta is split into Facebook and Instagram only when first-touch UTM/referrer evidence identifies the surface; unresolved Meta stays `Meta (surface unknown)` instead of being guessed.
- Storefront has a flowing observed-session funnel plus backend-owned cart/checkout abandonment interpretation, traffic/landing/product breakdowns, and clear evidence-quality language.
- Session and journey surfaces prefer Shopify names/SKUs and no longer expose raw Shopify IDs as primary labels. Session source presentation also splits Facebook/Instagram conservatively when exact evidence exists.
- Products combine Shopify commerce with exact product-scoped Metrico Pixel behavior and provide a reusable product quick-view drawer with exact variant-ID sales, variant inventory, storefront conversion, sales/stock trends, traffic sources, mapped ads, collections, and current decisions.
- Collections are table-first with Search, Columns, Date, Export, and an accessible drawer for revenue, return rate, storefront views, sales trend, top products, first-touch traffic, inventory pressure, and decisions.
- Inventory includes Sold out / Stockout risk / Healthy / Overstocked / Dead stock state cards, search/filter/location/state/tracking controls, columns, export, planning signals, and product quick view.
- Integrations is a connection control center for Shopify, Metrico Pixel, Meta, and feature-gated TikTok, with sync health, warnings, next actions, OAuth/reconnect states, and plan limits.
- Navigation is grouped and collapsible into Workspace, Commerce, Advertising, and System so secondary/detail jobs do not compete with primary operator workflows.
- Workspace CSS now enters through one ordered compatibility/design-system entry point, with calmer tables, fewer competing borders/cards, semantic status treatment, responsive drawers, and both light/dark support.
- Regression coverage includes async Shopify sync, multi-currency and account-scoped Advertising, Storefront funnel semantics, product quick view, Insights guardrails, Home ranges, and paid-platform source splitting.

## Deliberately not fabricated

Metrico does not manufacture metrics merely to fill a visual slot:

- The original Products mockup included a generic `Score`. There is no canonical product score contract today, so the production table uses source-backed commerce, storefront, contribution, inventory, and change metrics instead of an arbitrary composite score. A score should only be added with an explicit backend methodology and tests.
- Inventory state totals currently describe the loaded analytics page and are labelled accordingly. Metrico does not present them as store-wide counts until a dedicated aggregate read exists.
- Location-level inventory views do not pretend store-wide sales velocity is location-attributed demand. The UI explicitly keeps that limitation visible.
- Cross-channel daily trend is store-scoped. When one Meta account is selected, account-scoped KPIs/campaigns remain available but the store-level daily cross-channel chart is hidden rather than mislabeled as account-specific.
- Provider-attributed purchases/value remain Meta evidence; Shopify orders/refunds remain commerce truth. Product-level economics only include spend when mapping evidence ties it to one product.
- The campaign list contract currently supports date range, account scope, and pagination, but not a server-side currency filter. The multi-currency Advertising overview therefore does not download multiple campaign pages and filter them in the browser. It asks the merchant to narrow to a single-currency account scope or open the complete paginated Campaigns workspace. A currency-scoped preview should only return when the backend exposes and freezes that filter contract.

## Final gate

Before the PR is ready to merge, GitHub CI must pass lint, TypeScript typecheck, optimized production build, and the release-readiness Playwright suite on the final head. The companion backend analytics PR must also pass its full CI. Provider-dashboard smoke checks remain separate from mocked application regression coverage, and Vercel preview availability can be independently affected by account deployment quotas.
