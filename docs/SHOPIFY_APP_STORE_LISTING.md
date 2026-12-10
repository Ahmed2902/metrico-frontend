# Metrico — App Store listing package

Prepared for the current product. Ahmed set the current plans and prices on 2026-12-10 (Africa/Cairo). They match the backend's `docs/BILLING_PLANS.md`, which is the source if the two ever differ. Publish after live validation of the linked Shopify installation and advertised providers. This document is not a submitted listing.

## Listing fields

These match the live Partner form as Ahmed pasted it on 2026-12-10. Character limits are in brackets; every line below is within its limit.

**App name:** Metrico

**App card subtitle** (51/62): Product margin, ad spend and stock in one workspace

**App introduction** (85/100): See product sales, ad spend and stock together. Know which ads to cut, scale or hold.

**App details** (490/500): Metrico connects your Shopify orders, product costs and stock with ad spend from Meta Ads, TikTok Ads and Google Ads (Beta). See product margin, ad results and low stock in one workspace, with anything unknown shown as unknown instead of guessed. Metrico suggests which campaigns to cut, scale or hold and shows the calculation behind each suggestion. It never changes your campaigns or budgets. Each ad channel needs an authorized account. Meta Ads access is by invitation during the beta.

**Features** (max 80 each):

1. Money statement and product margin, with unknown costs shown as unknown
2. Cut, scale or hold suggestions for Meta, TikTok and Google Ads (Beta)
3. Stock and restock planning, with warnings when ads send traffic to low stock
4. Storefront visitor journeys and attribution from the Metrico pixel
5. Read-only AI assistant access and Shopify purchases sent to TikTok and Meta

**Integrations** (max 6): Meta Ads; TikTok Ads; Google Ads

**Supported UI language:** English. Do not list languages unsupported by the complete merchant UI.

**Search terms:** ad analytics; product profit; conversion tracking; inventory analytics; attribution. Select matching categories/tags from the actual form.

**Title tag** (53/60): Metrico: Product Margin, Ad Spend and Stock Analytics

**Meta description** (137/160): Connect Shopify orders, costs and stock with Meta, TikTok and Google Ads spend. See margin, ad decisions and restock timing in one place.

Inside the app, keep these labels exactly: **Google Ads (Beta)** is always written with its Beta label, and Meta Ads is described as invitation-only tester access while the beta lasts. Do not write "Google Ads" without "(Beta)" in screenshots or the screencast.

## Integration and storefront requirements

Shopify order/product/inventory access is required. Advertising integrations need an authorized account for each channel and the provider's API permissions. The listing names Meta Ads, TikTok Ads and Google Ads (Beta). Meta Ads is a manual Tester beta today (an invited Meta tester account, no role-invitation writes by Metrico), and Google Ads is Beta, so describe both that way and see **Provider reviewer paths** below for how a reviewer gets access.

Pixel features require a supported Shopify Online Store and the deployed extension. Set sales-channel requirements accordingly; do not imply verified headless or POS support. Purchase-conversion destinations need provider configuration and permitted buyer consent.

## Designated pricing fields

| Field | Essentials | Pro |
| --- | --- | --- |
| Recurring price | $34.99 USD every 30 days | $49.99 USD every 30 days |
| Trial | 14 days for eligible stores | 14 days for eligible stores |
| Summary | The full product for one store: money statement, stock and restock, tracking and storefront funnel, campaign-level ad reporting, read-only AI assistant access | Everything in Essentials, with more people and more depth: ad-level reads, creatives, Product × Ads and cross-channel findings |

Essentials: the full product for one store. Money statement, stock and restock, filling in costs, tracking fixes, storefront sessions and funnel, visitor journeys, advanced attribution, weekly briefs and the session explorer, campaign-level ad spend, ROAS and decisions for the ad channels you connect, server-side conversions to the providers you configure, and read-only AI assistant access. 3 team seats (the owner, members and pending invitations) and 10 top recommendations.

Pro: everything in Essentials, plus 10 team seats, 50 top recommendations, ad-level reads, creatives, ad exposure and Product × Ads, and cross-channel findings.

**Plan features** (max 40 each; display names Essentials and Pro):

Essentials (8):
- Money statement and product margins
- Cut, scale and hold ad decisions
- Meta, TikTok and Google Ads (Beta)
- Campaign spend, ROAS and break-even
- Stock and restock planning
- Storefront funnel and attribution
- Purchases sent to TikTok and Meta
- Read-only AI assistant access

Pro (6):
- Everything in Essentials
- Ad-level and creative reports
- Product × Ads mapping
- Cross-channel findings
- 50 top recommendations
- 10 team seats

Do not describe as working features in the listing copy: Bosta or any courier, payment gateways, or customer cohorts. Purchase sharing is named for TikTok and Meta only: Google Ads (Beta) purchase sharing is left out of the copy until it passes live testing.

A Shopify-confirmed trial keeps the features of the plan the merchant picked; it does not upgrade an Essentials trial to Pro. (Only the internal pre-launch trial, with Shopify App Pricing off, grants Pro features for 14 days.) Shopify determines returning-store eligibility. No annual, usage-based, free-forever or additional per-order fee is part of this contract. Put prices in the designated pricing area, not introduction/features/screenshots.

## Provider reviewer paths

A reviewer needs a way to see each ad channel working, or a screencast that shows it.

- **TikTok Ads:** connect with a TikTok test advertiser account. Demo data in Metrico covers TikTok only, so use it where a live account is not possible.
- **Meta Ads (manual Tester beta):** Meta only lets accounts that were added as Testers sign in to the app. The reviewer needs a Meta test account added as a Tester, which Metrico does by hand after the reviewer sends their Facebook ID from Connections. If a Tester account cannot be arranged in time, review Meta from the screencast only and say so in the reviewer notes. Metrico does not add Testers or change roles in Meta itself.
- **Google Ads (Beta):** connect with a Google Ads test account. If one is not available, review it from the screencast only and say so in the reviewer notes.

Say in the reviewer instructions which channel to test with. TikTok is the one that works end to end with a test account and with demo data.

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
| `/app/integrations` | Connect Meta, TikTok and Google Ads (Beta) | Connections with Shopify and the three ad channels, each with its status and Beta or Tester label |
| `/app/ads/campaigns` | Investigate your campaigns | Campaign reporting for an authorized advertising account |
| `/app/behavior/sessions` | Understand storefront sessions | Session Explorer with captured storefront events |
| `/app/intelligence` | Review calculated recommendations | Read-only findings and their calculations |

Optional mobile capture: actual Home and workspace navigation. Exclude browser chrome, private identifiers, tokens, prices, testimonials and outcome guarantees. Label review/demo-store data accurately. Do not add Shopify logos to feature media.

## English reviewer screencast script

Record a functional walkthrough in the linked test installation, separate from promotional media:

1. “Metrico opens from Shopify Admin using your Shopify session. No separate password is needed.” Show installation and opening.
2. “Plan & billing opens Shopify's hosted plans. Essentials is $34.99 and Pro is $49.99 every 30 days, and Pro adds ad-level reads, cross-channel findings, more seats and more recommendations. Shopify confirms trial eligibility.” Show decline recovery, approval and refresh.
3. “Connections shows Shopify and your ad channels: Meta Ads (tester beta), TikTok Ads and Google Ads (Beta).” Show each card with its Beta or Tester label, then sync and reviewer-safe account selection on the channel the reviewer can test.
4. “Home brings commerce and advertising together.” Show actual populated and unavailable states.
5. “Product × Ads links products to paid activity. Ambiguous relationships stay visible.” Open a product relationship.
6. “Inventory adds stock context to the decision.” Open inventory and a related finding.
7. “The Pixel records permitted storefront behavior. Purchase sharing also needs advertising permissions.” Show installation, a captured session, withdrawal and acknowledged revocation in a disposable store.
8. “Recommendations are calculated and read-only.” Show a finding and its calculations; no automatic campaign changes occur.
9. “Plan changes stay in Shopify.” Show Shopify-hosted upgrade/downgrade. There is no channel-selection step: every plan includes every connected ad channel.
10. “Uninstall ends access. Privacy requests export or remove retained data.” Show uninstall/reinstall and the privacy panel. Destructive redaction uses a disposable store only.

Never record credentials. The video and screenshots remain uncaptured until the actual account/deployment is available.

Sources: [listing best practices](https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices), [requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements). Account setup and reviewer instructions are in the backend companion PR.
