# Metrico Intensive Testing Checklist

This checklist is the launch-candidate frontend preflight for PR #37.

The goal is to separate defects we can catch deterministically without a merchant store from defects that require a real Shopify test store, provider OAuth, and first-party storefront traffic.

## 0. Automated preflight — run before manual testing

```bash
npm install
npx playwright install chromium
npm run lint
npm run typecheck
npm run build
npm run test:readiness
```

`npm run test:e2e` remains the full suite, including landing-page/product-copy tests.

The readiness suite must be green before spending time on external provider testing.

### Automated coverage already expected

- unauthenticated `/app/*` routes return to login with a safe internal `next` path
- external/open-redirect `next` values are ignored
- password login success and failure
- unverified account recovery path
- signup never creates a password session before verification
- verification-email delivery failure
- verification success, expiry, and resend
- forgot-password privacy-safe response
- reset-password missing, invalid/expired, and success states
- Google callback success, explicit failure, and missing restored session
- refresh-session restoration
- CSRF invalidation and one retry with a fresh token
- runtime access-token expiry with successful/failed refresh behavior
- temporary auth-service outage does not falsely sign the user out
- a protected endpoint that remains 401 after a successful refresh does not falsely clear the global session
- true invalid refresh session clears the workspace session
- store discovery failure is different from a genuinely empty account
- store-discovery retry without forced login
- Shopify `REAUTH_REQUIRED` shell state
- multi-store switching and selected-store persistence
- stale previous-store responses do not replace selected-store identity
- logout clears local selected-store/session state even if backend logout fails
- analytics read failure renders controlled retry UI
- Meta status outage is different from a genuinely disconnected provider
- workspace light/dark preference survives reload
- critical route matrix rejects 404s and does not crash when reads fail
- Shopify `.myshopify.com` domain validation/normalization
- Shopify OAuth-start errors stay recoverable in the UI
- authenticated route-level unexpected errors have a recovery boundary

---

# 1. Environment preflight

Before opening the browser, verify the preview/local frontend points to the backend environment you actually intend to test.

- `NEXT_PUBLIC_API_URL` points to the deployed/test backend, not an old local URL.
- `NEXT_PUBLIC_SITE_URL` matches the frontend origin used by OAuth callbacks.
- Backend CORS allows the exact frontend origin.
- Backend refresh cookie is created for the intended environment and is sent on refresh/logout.
- Google OAuth redirect URI matches the tested frontend/backend callback configuration.
- Shopify app callback URL matches the backend installation callback.
- Meta callback URL matches the backend Meta OAuth callback.
- TikTok callback URL matches the backend TikTok OAuth callback if TikTok is being exercised.
- Email sender has a working test destination for verification/reset flows.

Do not continue if the frontend and backend are pointed at different environments.

---

# 2. Authentication — real backend smoke

Automation validates UI/state logic. This pass proves the deployed frontend/backend/email/OAuth boundary.

## Password account

1. Register a fresh test email.
2. Confirm the UI sends you to `Check your inbox`, not Operations.
3. Try logging in before verification — it must be rejected with the verification recovery action.
4. Open the verification email.
5. Open the link once — it should verify successfully.
6. Open the same link again — it should be invalid/consumed, not verify twice.
7. Sign in with the verified account.
8. Refresh the browser — session should restore without another login.
9. Sign out — `/app/*` should require login again.

## Forgot/reset password

1. Request a reset for the verified account.
2. Request a reset for a made-up email and confirm the frontend response is indistinguishable.
3. Open the real reset link.
4. Try mismatched passwords.
5. Reset successfully.
6. Reuse the reset link — it must fail.
7. Verify the old password no longer works.
8. Verify the new password works.
9. Verify previously issued refresh sessions are no longer usable after reset.

## Google OAuth

1. Start Google from login.
2. Cancel once and verify a safe auth error.
3. Complete once and verify Operations opens.
4. Refresh Operations and verify the session restores.
5. Test an email that already has a password account and confirm account-linking behavior matches backend policy.

---

# 3. Shopify installation with the test store

## Install / reconnect

1. Start from an account with no stores.
2. Enter the short store name and verify it normalizes to `.myshopify.com`.
3. Complete Shopify OAuth.
4. Confirm the returned store is selected in the workspace.
5. Verify a reload keeps the same selected store.
6. Reconnect/reauthorize once and confirm no duplicate store workspace is created.

## Initial import

After installation, exercise every import/sync action exposed in Integrations.

Validate:

- products imported
- variants imported
- locations imported
- inventory levels imported
- orders imported
- refunds reflected
- historical-order authorization/status is truthful
- sync counts are plausible
- latest sync timestamps change after a successful sync
- failed sync shows an actionable error and can be retried

Do not judge analytics correctness until the underlying imported counts are sensible.

---

# 4. Commerce surfaces

Use a test catalog containing at minimum:

- active product
- draft/archived product if supported by the test store
- product with multiple variants
- product without SKU
- tracked inventory product
- untracked inventory product
- in-stock variant
- zero-stock variant
- inventory in at least two locations if possible
- at least one order
- at least one refunded/cancelled order if possible

## Products

- product count agrees with Shopify test store
- current-page search/status filters are labelled as page-local and do not pretend to search the whole catalog
- pagination does not duplicate/drop rows
- product detail opens correct product
- variant names/SKUs/prices are correct
- collection membership is correct
- zero/no-data states are readable

## Inventory

- all-location quantities agree with imported Shopify state
- selecting a location changes available/on-hand/incoming/committed to that location
- low-stock and sold-out filters use the selected location quantity
- store-wide sales velocity stays labelled store-wide in a location view
- trusted/untrusted inventory setting changes only the decision layer, not Shopify inventory

## Orders

- latest orders are ordered correctly
- order detail totals/currency/line items match Shopify
- cancelled/refunded/test order state is labelled correctly
- no duplicate order appears after repeated sync/webhook delivery

## Customers / Collections / Locations

- totals are plausible against imported data
- collection search is clearly current-page-only
- empty states are controlled
- links from related surfaces open the intended entity

---

# 5. Meta integration

Use a test/ad account with known campaigns/ads where possible.

## OAuth and account selection

- connect Meta
- cancel OAuth once and verify safe recovery
- choose an ad account
- save configuration
- sync hierarchy
- sync insights
- reload and confirm selected account persists
- temporarily fail the Meta status request and confirm the UI shows retryable status failure rather than `Connect Meta Ads`

## Historical advertising surfaces

Validate campaign → ad set → ad → creative hierarchy against Meta Ads Manager:

- names
- IDs where shown
- effective/configured status
- spend
- impressions
- clicks
- purchases/provider-attributed value
- CTR/CPC/CPM/ROAS where available
- comparison period dates
- currency
- text search is clearly current-page-only

If Meta returns multiple currencies, Metrico must never silently combine them.

## Tracking setup

1. Open tracking coverage.
2. Confirm exact/partial/missing classification looks plausible.
3. Copy manual tracking template.
4. If testing automatic setup, authorize `ads_management` separately.
5. Run dry-run preview first.
6. Confirm unsupported creative shapes remain manual.
7. Confirm Apply is bound to exactly the ad IDs included in that dry run even if audit data refreshes before Apply.
8. Apply only after reviewing the preview.
9. Verify budgets/bids/targeting/schedules/delivery status did not change.
10. Re-sync Meta before trusting the local hierarchy after a creative assignment.

---

# 6. Mapping Review / Product × Ads

Prepare at least these cases if practical:

- one ad that clearly maps to one product
- one variant-specific ad
- one collection ad
- one multi-product ad
- one ambiguous/unmapped ad
- if practical, a catalog with more than 100 products or collections to exercise target-picker pagination

Validate:

- automatic scope/confidence is plausible
- shared multi-product/collection spend remains at ad level when no exact allocation exists
- merchant confirmation persists after resolver re-run
- manual product/variant override persists
- manual collection override persists
- manual target pickers can reach catalog entities beyond the first 100 results and preserve selected targets while changing pages
- override changes Metrico evidence only; it does not mutate Meta
- Product × Ads totals use same-currency evidence only
- mapping coverage denominator/numerator make sense for the chosen window
- mapping/search filters are clearly current-page-only where the backend does not expose server-side search

---

# 7. Metrico Pixel

## Installation

- install Pixel from Integrations as Owner/Admin
- verify Shopify Web Pixel ID/status is returned
- generate storefront activity
- verify `last event` advances
- reinstall/repair once
- verify a non-owner role cannot perform install/repair actions

## Behavior

Generate a known sequence in the test storefront:

1. landing page
2. product view
3. add to cart
4. checkout start
5. completed test purchase if practical

Then validate:

- session appears
- page/product/cart/checkout events appear in sequence
- product/collection resolution is correct
- linked purchase uses Shopify order truth
- identity-resolution quality is honest
- landing routes are privacy-normalized as designed
- no screen describes observed behavior as causal lift

## Attribution / journeys

Create more than one source/session if possible.

Validate:

- source attribution is descriptive
- first/last/assist values correspond to observed touches
- exact Meta-ad touch rows only claim exact evidence when provider IDs exist
- session detail timeline agrees with emitted events
- visitor journey remains pseudonymous
- Pixel-only mapping suggestions do not auto-activate an exact mapping
- Session Explorer distinguishes server-side source/checkout filters from current-page text search

---

# 8. Failure injection during manual testing

These are important even with a test store.

- refresh while a sync is running
- navigate away while a slow request is in flight
- switch stores while a previous store request is still loading
- disconnect/revoke Shopify and reload
- expire/revoke Meta access and reload
- call sync twice quickly
- reload after OAuth return
- use browser back/forward around OAuth return
- open two Metrico tabs and switch selected store in one
- log out in one tab and attempt a protected action in the other
- temporarily block backend requests in DevTools and use Retry
- throttle network and check skeleton/loading states
- test 375–430px mobile width
- test light and dark mode on the same populated pages

Expected rule: failures should produce a controlled error/reauth/retry state, never a blank page, fake zero, fake disconnect, or stale data from another store.

---

# 9. Final route walk

Open every route once with the test store connected:

- `/app/overview`
- `/app/products`
- product detail
- `/app/customers`
- `/app/collections`
- `/app/inventory`
- `/app/orders`
- order detail
- `/app/locations`
- `/app/ads`
- `/app/ads/campaigns`
- `/app/ads/ad-sets`
- `/app/ads/ads`
- ad exposure detail
- `/app/ads/creatives`
- `/app/ads/mappings`
- `/app/intelligence`
- `/app/intelligence/opportunities`
- `/app/intelligence/risks`
- `/app/intelligence/product-ads`
- product × ads detail
- `/app/recommendations`
- `/app/behavior`
- `/app/behavior/sessions`
- session detail
- visitor journey
- `/app/attribution`
- `/app/reports`
- `/app/activity`
- `/app/integrations`
- `/app/settings`
- `/app/settings/data-quality`
- `/app/settings/inventory`

For each route check:

- no 404
- no console error
- no failed request without visible handling
- no stale store identity
- no wrong currency
- no clipped/overlapping content
- no unreadably small text
- tables scroll on narrow screens
- dark mode remains readable
- source badges/methodology match the data shown

---

# 10. Exit criteria for PR #37

Do not merge simply because CI is green.

PR #37 is ready for owner merge only when:

- full CI is green on the final head
- Vercel preview is READY on the same head
- automated readiness suite is green
- deployed auth/email/OAuth smoke passes
- Shopify test-store install + sync passes
- imported commerce counts are plausible
- Meta test account sync/mapping passes if Meta is available
- Pixel install/event flow passes if Pixel testing is available
- every discovered P0/P1/P2 bug is fixed or explicitly deferred with a reason
- no unresolved PR review blocker remains

The repository owner performs the final merge.
