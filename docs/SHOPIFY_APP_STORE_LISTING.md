# Metrico — App Store listing package

Prepared for the current product. Ahmed confirmed the commercial terms on 2026-10-03 (Africa/Cairo). Publish after live validation of the linked Shopify installation and advertised providers. This document is not a submitted listing.

## Listing fields

**App name:** Metrico

**App card subtitle:** Connect product sales and ad spend to guide your next decision

**App introduction:** See product sales, ad spend and stock together to decide what needs attention.

**App details:** Metrico connects Shopify commerce with your advertising activity so you can investigate products, campaigns and stock in one workspace. Review product-to-ad relationships, storefront behavior and calculated recommendations before deciding what to change. The public release supports TikTok Ads. Pro adds campaign analysis, product-to-ad mapping and read-only recommendations. Recommendations are read-only; Metrico does not change your campaign budgets automatically. Provider features require authorized accounts and completed setup.

**Features:**

1. Connect Shopify product sales, refunds and inventory with advertising activity.
2. Investigate campaigns, ads and product-to-ad relationships in one workspace.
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
| Recurring price | $49.99 USD every 30 days | $84.99 USD every 30 days |
| Trial | 14 days for eligible stores | 14 days for eligible stores |
| Summary | Shopify commerce, inventory, storefront sessions and consented TikTok Purchase tracking | TikTok campaign reporting, product-to-ad mapping and read-only intelligence |

Essentials: Shopify sales, orders, inventory, supported storefront sessions/funnels, event tests, and eligible consented TikTok Purchase tracking. Essentials does not include campaign/ad reporting, Product × Ads, or read-only AI assistant access.

Pro: everything in Essentials, plus the currently supported TikTok campaign/ad reporting, Product × Ads mapping, inventory-aware recommendations and read-only AI assistant access. Multi-provider features must not be advertised until each provider is live and reviewer-testable.

A Shopify-confirmed trial grants the features of the selected Essentials or Pro plan; it does not automatically upgrade an Essentials trial to Pro. Shopify determines returning-store eligibility. No annual, usage-based, free-forever or additional per-order fee is part of this contract. Put prices in the designated pricing area, not introduction/features/screenshots.

## Public links

Use the eventual frontend HTTPS origin with `/privacy`, `/terms`, `/contact`, `/refund-policy`, `/data-deletion`, `/data-processing`, `/subprocessors` and `/security`.

The domain and support/reviewer/emergency mailboxes are pending Ahmed's domain. Verify the legal operator, actual subprocessors and operating practices against the policy drafts before publication.

## Asset capture sheet

Capture real shipped UI with sensitive details removed. Do not use landing-page illustrations as production evidence or invent customer results. Prepare 3–6 desktop screenshots at 1600 × 900 (16:9), plus the approved Metrico logo exported as a 1200 × 1200 icon.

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
2. “Plan & billing opens Shopify's hosted plans. Essentials uses one channel; Pro supports multiple channels. Shopify confirms trial eligibility.” Show decline recovery, approval and refresh.
3. “Connections shows Shopify and your advertising account.” Show sync and reviewer-safe account selection.
4. “Home brings commerce and advertising together.” Show actual populated and unavailable states.
5. “Product × Ads links products to paid activity. Ambiguous relationships stay visible.” Open a product relationship.
6. “Inventory adds stock context to the decision.” Open inventory and a related finding.
7. “The Pixel records permitted storefront behavior. Purchase sharing also needs advertising permissions.” Show installation, a captured session, withdrawal and acknowledged revocation in a disposable store.
8. “Recommendations are calculated and read-only.” Show a finding and its calculations; no automatic campaign changes occur.
9. “Plan changes stay in Shopify.” Show Shopify-hosted upgrade/downgrade; only demonstrate a provider-selection control if the submitted build exposes it for the review store.
10. “Uninstall ends access. Privacy requests export or remove retained data.” Show uninstall/reinstall and the privacy panel. Destructive redaction uses a disposable store only.

Never record credentials. The video and screenshots remain uncaptured until the actual account/deployment is available.

Sources: [listing best practices](https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices), [requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements). Account setup and reviewer instructions are in the backend companion PR.
