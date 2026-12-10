# Metrico — App Store listing package

Prepared for the current product. Ahmed set the current plans and prices on 2026-12-10 (Africa/Cairo). They match the backend's `docs/BILLING_PLANS.md`, which is the source if the two ever differ. Publish after live validation of the linked Shopify installation and advertised providers. This document is not a submitted listing.

## Listing fields

**App name:** Metrico

**App card subtitle:** Connect product sales and ad spend to guide your next decision

**App introduction:** See product sales, ad spend and stock together to decide what needs attention.

**App details:** Metrico connects Shopify commerce with your advertising activity so you can investigate products, campaigns and stock in one workspace. Review product-to-ad relationships, storefront behavior and calculated recommendations before deciding what to change. The public release supports TikTok Ads. Both plans include campaign-level ad reporting for the ad channels you connect, stock and restock, and storefront tracking. Pro adds ad-level reads, creatives, product-to-ad mapping and cross-channel findings, with more team seats and recommendations. Recommendations are read-only; Metrico does not change your campaign budgets automatically. Provider features require authorized accounts and completed setup.

**Features:**

1. Connect Shopify product sales, refunds and inventory with advertising activity.
2. Investigate your campaigns in one workspace, and on Pro your ads, creatives and product-to-ad relationships.
3. Review stock context alongside paid activity before changing your campaigns.
4. Explore storefront sessions and purchase paths with the Metrico Pixel.
5. Use calculated, read-only recommendations to prioritize your next review.

**Supported UI language:** English. Do not list languages unsupported by the complete merchant UI.

**Suggested search terms:** product analytics; ad analytics; inventory analytics; attribution; conversion tracking. Select matching categories/tags from the actual form.

## Integration and storefront requirements

Shopify order/product/inventory access is required. Advertising integrations need authorized provider accounts and API permissions. The current submitted launch path is TikTok only. Keep Meta and Google Ads out of the submitted listing, screenshots, screencast and reviewer setup instructions until those provider flows are independently production-verified and enabled for review.

Pixel features require a supported Shopify Online Store and the deployed extension. Set sales-channel requirements accordingly; do not imply verified headless or POS support. Purchase-conversion destinations need provider configuration and permitted buyer consent.

## Designated pricing fields

| Field | Essentials | Pro |
| --- | --- | --- |
| Recurring price | $34.99 USD every 30 days | $49.99 USD every 30 days |
| Trial | 14 days for eligible stores | 14 days for eligible stores |
| Summary | The full product for one store: money statement, stock and restock, tracking and storefront funnel, campaign-level ad reporting, read-only AI assistant access | Everything in Essentials, with more people and more depth: ad-level reads, creatives, Product × Ads and cross-channel findings |

Essentials: the full product for one store. Money statement, stock and restock, filling in costs, tracking fixes, storefront sessions and funnel, visitor journeys, advanced attribution, weekly briefs and the session explorer, campaign-level ad spend, ROAS and decisions for the ad channels you connect, server-side conversions to the providers you configure, and read-only AI assistant access. 3 team seats (the owner, members and pending invitations) and 10 top recommendations.

Pro: everything in Essentials, plus 10 team seats, 50 top recommendations, ad-level reads, creatives, ad exposure and Product × Ads, and cross-channel findings.

Do not describe as working features in the listing copy: Bosta or any courier, Google Ads, payment gateways, or customer cohorts. Multi-provider features must not be advertised until each provider is live and reviewer-testable.

A Shopify-confirmed trial keeps the features of the plan the merchant picked; it does not upgrade an Essentials trial to Pro. (Only the internal pre-launch trial, with Shopify App Pricing off, grants Pro features for 14 days.) Shopify determines returning-store eligibility. No annual, usage-based, free-forever or additional per-order fee is part of this contract. Put prices in the designated pricing area, not introduction/features/screenshots.

## Public links

Use the eventual frontend HTTPS origin with `/privacy`, `/terms`, `/contact`, `/refund-policy`, `/data-deletion`, `/data-processing`, `/subprocessors` and `/security`.

The domain and support/reviewer/emergency mailboxes are pending Ahmed's domain. Verify the legal operator, actual subprocessors and operating practices against the policy drafts before publication.

## Asset capture sheet

Capture real shipped UI with sensitive details removed. Capture the Pro-only screens (Product × Ads, ads and creatives) in a store on the Pro plan. Do not use landing-page illustrations as production evidence or invent customer results. Prepare 3–6 desktop screenshots at 1600 × 900 (16:9), plus the approved Metrico logo exported as a 1200 × 1200 icon.

| Route | Caption | Alt text |
| --- | --- | --- |
| `/app/overview` | See what needs your attention | Metrico overview with commerce and connected advertising activity |
| `/app/intelligence/product-ads` | Connect products with paid activity | Product-to-ad analysis with commerce, ads and mapping status |
| `/app/inventory` | Put stock beside campaign decisions | Product stock and observed sales context |
| `/app/ads/campaigns` | Investigate your campaigns | Campaign reporting for an authorized advertising account |
| `/app/behavior/sessions` | Understand storefront sessions | Session Explorer with captured storefront events |
| `/app/intelligence` | Review calculated recommendations | Read-only findings and their calculations |

Optional mobile capture: actual Home and workspace navigation. Exclude browser chrome, private identifiers, tokens, prices, testimonials and outcome guarantees. Label review/demo-store data accurately. Do not add Shopify logos to feature media.

## English reviewer screencast script

Record a functional walkthrough in the linked test installation, separate from promotional media:

1. “Metrico opens from Shopify Admin using your Shopify session. No separate password is needed.” Show installation and opening.
2. “Plan & billing opens Shopify's hosted plans. Essentials is $34.99 and Pro is $49.99 every 30 days, and Pro adds ad-level reads, cross-channel findings, more seats and more recommendations. Shopify confirms trial eligibility.” Show decline recovery, approval and refresh.
3. “Connections shows Shopify and your advertising account.” Show sync and reviewer-safe account selection.
4. “Home brings commerce and advertising together.” Show actual populated and unavailable states.
5. “Product × Ads links products to paid activity. Ambiguous relationships stay visible.” Open a product relationship.
6. “Inventory adds stock context to the decision.” Open inventory and a related finding.
7. “The Pixel records permitted storefront behavior. Purchase sharing also needs advertising permissions.” Show installation, a captured session, withdrawal and acknowledged revocation in a disposable store.
8. “Recommendations are calculated and read-only.” Show a finding and its calculations; no automatic campaign changes occur.
9. “Plan changes stay in Shopify.” Show Shopify-hosted upgrade/downgrade. There is no channel-selection step: every plan includes every connected ad channel.
10. “Uninstall ends access. Privacy requests export or remove retained data.” Show uninstall/reinstall and the privacy panel. Destructive redaction uses a disposable store only.

Never record credentials. The video and screenshots remain uncaptured until the actual account/deployment is available.

Sources: [listing best practices](https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices), [requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements). Account setup and reviewer instructions are in the backend companion PR.
