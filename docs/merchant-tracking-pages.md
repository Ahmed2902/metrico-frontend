# Merchant connections, events and review testing

This frontend replaces the mixed Connections workspace with three pages. It builds on the delivery-mode controls in frontend #120 and requires backend #174 for the completed-checkout policy, preview mode and delivery health. Ahmed merges manually; no deployment or platform setting is changed by this PR.

## Connections — /app/integrations

Four cards cover Shopify, Metrico Pixel, Meta and TikTok. TikTok follows its existing launch flag; Google remains withheld by its existing flag. Existing OAuth callbacks still land here and restore the returned store before mounting connection controls.

- Shopify: install or reopen Metrico through Shopify Admin. Imported-data refresh, privacy requests and disconnect remain under Manage Shopify connection.
- Metrico Pixel: Enable tracking installs the Shopify Web Pixel. Permitted customer activity is needed before event counts appear. For browser signals and cart recovery, the merchant must open the published theme, enable Metrico browser signals under App embeds, and Save. The app does not claim to verify this theme setting.
- Meta/TikTok: authorize the account, choose the store's ad account, then choose an accessible pixel by name. No normal setup flow asks for a token or raw technical ID. Unsaved account changes hide pixel selection until saved, preventing a selection against stale account context.
- A new destination remains in preview. Live activation requires an explicit review of other trackers and confirmation. It enables supported storefront sharing while preserving existing protected-matching preferences. Connecting account access alone does not imply events were received.
- Optional product catalogs, campaign URL tracking, report refresh and permission details are disclosed on demand. Their components are not mounted until expanded. Automatic ad edits retain the existing preview/approval workflow; connecting a card never applies ad changes automatically.

Merchant action blocks specify the action, where to do it, and what to expect afterward. External platform approval is labelled as waiting with no merchant action required; it is not presented as a button the merchant can fix.

## Events — /app/events

The default screen shows one platform at a time, recent acceptance, waiting and terminal counts, a delivery-status donut and recorded/received activity. The donut uses mutually exclusive delivery-record states in the same reporting cohort; preview never counts as acceptance. It does not divide platform acceptance by all Shopify orders or claim customer matching or ad attribution. An empty cohort remains empty rather than displaying a success percentage.

Store activity and platform deliveries are different measures. Purchases come from Shopify, and organic/unsupported/consent-restricted activity can correctly remain unsent. Unobserved browser visits cannot be counted. Returns, refunds and cancellations adjust reporting and do not create another Purchase.

Required setup and access actions link back to the relevant connection. Missing storefront-sharing settings are explained, with a path to Advanced details. Customer matching awaiting Shopify approval explicitly requires no merchant action. Advanced settings, identifiers, recent delivery records, collection health and campaign reconciliation are mounted only after disclosure. Live delivery records cannot mount test controls or fetch setup options.

## Testing — /app/testing

The page guides owners/admins through storefront checks and explicit isolated tests. Members see a read-only access notice and no test controls. Existing backend owner/admin authorization, development-store restrictions, consent and isolated test codes remain authoritative. The frontend flag is a display/release control, not a substitute for backend authorization.

Testing does not fetch live delivery history or setup options. Test acceptance does not demonstrate real-customer matching, ad attribution or processed platform deduplication. Test results are excluded from normal Events counts by the existing backend contract.

### Remove after app review

Set `NEXT_PUBLIC_ENABLE_REVIEW_TESTING=false` and rebuild/redeploy the frontend. This removes Testing from navigation and makes /app/testing return 404. The default remains enabled for the current review period. No approval is guessed or detected automatically. Owner/admin backend diagnostic endpoints retain their existing authorization; this frontend flag does not disable API endpoints.

## Compatibility and validation

The public OAuth route and backend contracts stay the same. Existing signal-quality links point to /app/events#advanced-events; old #signal-quality bookmarks are redirected by the workspace. Direct connection anchors remain available.

CI runs all unit tests and builds two feature configurations: TikTok/review Testing enabled, and both disabled. Focused tests verify chart accounting, Shopify purchase truth, owner-only activation, no automatic live send on pixel selection, invalid-option rejection, store scoping, OAuth restoration, unsaved-account protection, separation of tests/history/settings, and the disabled review route. Browser checks use mocked APIs and synthetic identities and cannot validate real provider outcomes.
