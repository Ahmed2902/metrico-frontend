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

## Screenshots

Six desktop screenshots at 1600 × 900 are in `docs/app-store/`. They are the real app on its demo store, with the "Demo" and "Preview data" labels left in. To take them again after a change to the screens, build and serve the app, then run `CAPTURE_APP_STORE=1 npx playwright test capture-app-store --project chromium`.

| File | Screen | Caption | Alt text |
| --- | --- | --- | --- |
| `1-home.png` | Home | See what your store really keeps | Home with net sales, ad spend, orders, and daily net profit beside where each 100 of sales goes |
| `2-finance.png` | Finance, Entries | Follow every cost from sales to profit | Finance with net revenue, total costs, net profit and margin, and a chart of where gross sales go |
| `3-ads.png` | Ads, Creatives (Pro) | Compare your ads side by side | Ads with spend and return for eight creatives, and a table of results as the platforms report them |
| `4-products.png` | Business, Products | Check stock before you spend more | Products with top sellers, sales from ads, and days of stock left on advertised products |
| `5-advisor.png` | Advisor | Know what to look at first | Advisor with findings by importance and their estimated effect a month |
| `6-storefront.png` | Tracking, Storefront funnel | See where visitors leave | Storefront funnel from visits to orders, with the share lost at each step |

Before uploading, check two things:

- The Creatives screen is a Pro feature. Say so in its caption field if the form allows it.
- The storefront screenshot shows the edge of a card that needs a courier. Crop it out if a reviewer asks. No screenshot names Bosta, a payment gateway or Google.

Also needed: the approved Metrico logo as a 1200 × 1200 icon. Do not add Shopify logos, prices, testimonials or promised results to the images.

## Screencast script for the reviewer

Record this in the linked test store, separate from any promotional video. Aim for three to four minutes. Say what is on the screen, and never show a password, token or real customer.

| # | Show | Say |
| --- | --- | --- |
| 1 | Install from the listing, approve access, land on Home | "Metrico opens inside Shopify with your Shopify session. There is no separate password." |
| 2 | Settings → Billing → Shopify's plan page. Decline once, then approve | "Shopify handles billing. Essentials is $34.99 and Pro is $49.99 every 30 days. Shopify confirms if the store gets the 14-day trial." |
| 3 | Connections: Shopify, then the ad channels, each with its status | "Shopify is connected. TikTok Ads can be connected here. Meta Ads is by invitation during its beta, and Google Ads is a beta." |
| 4 | Connect a TikTok test advertiser and pick the account | "Reading ad results needs the account owner's approval. Metrico never changes a campaign." |
| 5 | Home, then "Data shown" → a demo store | "Demo data shows every screen without a live ad account. It is always labelled." |
| 6 | Finance → Entries, then Costs. Leave one product without a cost | "Every cost has its source. A missing cost is shown as unknown, not as zero." |
| 7 | Ads → a campaign → its details | "These numbers are the platform's own. The suggestion is advice, and the calculation behind it is shown." |
| 8 | Business → Products | "Stock sits next to ad spend, so you can see what will run out." |
| 9 | Tracking → turn on the Metrico pixel, visit the storefront, accept and then withdraw consent | "The pixel records storefront steps only as the visitor's consent allows." |
| 10 | Connections → AI connections | "An AI assistant can be given read-only access, and the owner can remove it at any time." |
| 11 | Uninstall, then install again | "Uninstalling ends access." |

Do not show customer data request exports: the app has no screen for them at the moment (see **Open points**).

## Reviewer notes to paste

> Metrico is a read-only reporting app for profit, ads and stock. It opens inside Shopify Admin and needs no separate account.
>
> To see every screen without connecting an ad account, open Home and choose a demo store under "Data shown". Demo data is simulated and always labelled.
>
> To test a live ad channel, use TikTok Ads with the test advertiser account in the credentials below. Meta Ads is by invitation during its beta: send us the Facebook ID you will test with and we will add it as a tester, or review it from the screencast. Google Ads (Beta) can be reviewed with a Google Ads test account or from the screencast.
>
> Billing uses Shopify's plans: Essentials $34.99 and Pro $49.99 every 30 days, with a 14-day trial for eligible stores.
>
> Metrico does not change campaigns, budgets, orders or products. Purchase sharing to TikTok and Meta is off until the merchant turns it on, and it depends on the customer's consent.

Add the test advertiser sign-in and the support contact in Shopify's own credentials field, never in this file. Before you send this, confirm that a development or review store can choose demo data: it is offered to development stores only.

## Open points before submitting

1. **Customer data request exports have no screen.** The privacy page tells store owners to download them from Connections, but that panel is not shown in the app. Put the panel back, or change the privacy page, before review.
2. Two plan prices have to be set in the Partner Dashboard, matching the table above.
3. The icon, support contact and test advertiser account are still needed.
4. The screencast has to be recorded on the live app.

Sources: [listing best practices](https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices), [requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements). Account setup and reviewer instructions are in the backend companion PR.
