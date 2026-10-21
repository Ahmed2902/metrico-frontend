# Merchant connections, events and review testing

The workspace separates account connections, live event delivery and reviewer testing while retaining Shopify commerce intelligence and direct Meta/TikTok reporting. Native Meta onboarding is limited to invited app-role pilot users until Meta grants broader access. Backend delivery remains controlled by merchant activation and the deployment-level conversion kill switch.

## Connections — /app/integrations

Four cards cover Shopify, Metrico Pixel, Meta and TikTok. TikTok follows its existing launch flag; Google remains withheld by its existing flag. Existing OAuth callbacks still land here and restore the returned store before mounting connection controls.

- Shopify: install or reopen Metrico through Shopify Admin. Imported-data refresh, privacy requests and disconnect remain under Manage Shopify connection.
- Metrico Pixel: Enable tracking installs the Shopify Web Pixel. Permitted customer activity is needed before event counts appear. For browser signals and cart recovery, the merchant must open the published theme, enable Metrico browser signals under App embeds, and Save. The app does not claim to verify this theme setting.
- Meta/TikTok: authorize the account, choose the store's ad account, then choose an accessible pixel by name. Meta's invitation acceptance steps are shown directly under its connection card. No normal setup flow asks for a token or raw technical ID. Unsaved account changes hide pixel selection until saved, preventing a selection against stale account context.
- A new destination remains in preview. Live activation requires an explicit review of other trackers and confirmation. It enables supported storefront sharing while preserving existing protected-matching preferences. Connecting account access alone does not imply events were received.
- Optional product catalogs, campaign URL tracking, report refresh and permission details are disclosed on demand. Their components are not mounted until expanded. Automatic ad edits retain the existing preview/approval workflow; connecting a card never applies ad changes automatically.

Merchant action blocks specify the action, where to do it, and what to expect afterward. External platform approval is labelled as waiting with no merchant action required; it is not presented as a button the merchant can fix.

## Events — /app/events

The default screen shows one platform at a time, recent acceptance, waiting and terminal counts, a delivery-status donut and recorded/received activity. The donut uses mutually exclusive delivery-record states in the same reporting cohort; preview never counts as acceptance. It does not divide platform acceptance by all Shopify orders or claim customer matching or ad attribution. An empty cohort remains empty rather than displaying a success percentage.

Store activity and platform deliveries are different measures. Purchases come from Shopify, and organic/unsupported/consent-restricted activity can correctly remain unsent. Unobserved browser visits cannot be counted. Returns, refunds and cancellations adjust reporting and do not create another Purchase.

Required setup and access actions link back to the relevant connection. Missing storefront-sharing settings are explained, with a path to Advanced details. Customer matching awaiting Shopify approval explicitly requires no merchant action. Advanced settings, identifiers, recent delivery records, collection health and campaign reconciliation are mounted only after disclosure. Live delivery records cannot mount test controls or fetch setup options.

## Testing — /app/testing

The page guides owners/admins through storefront checks and explicit isolated tests. Members see a read-only access notice and no test controls. Existing backend owner/admin authorization, development-store restrictions, consent and isolated test codes remain authoritative. Hiding the Testing link is not a security boundary; owner/admin and development-store checks in the backend remain authoritative.

Testing does not fetch live delivery history or setup options. Test acceptance does not demonstrate real-customer matching, ad attribution or processed platform deduplication. Test results are excluded from normal Events counts by the existing backend contract.

### Remove after app review

After Shopify app review, remove the Testing navigation entry and route in a separate reviewed code change. Do not rely on an unused environment flag to disable the route, and do not disable CAPI delivery merely to hide reviewer tools. Backend diagnostic endpoints must retain their own owner/admin, development-store and permission checks.

## Compatibility and validation

The public OAuth route and backend contracts stay the same. Existing signal-quality links point to /app/events#advanced-events; old #signal-quality bookmarks are redirected by the workspace. Direct connection anchors remain available.

CI runs TypeScript, lint, production build, unit contracts and desktop/mobile browser checks. Focused checks cover native Meta authorization, explicit test-event dispatch, owner-only activation, Shopify purchase truth, store scoping, OAuth restoration and separation of live Events from Testing. Browser mocks do not validate real provider permissions or event acknowledgement.
