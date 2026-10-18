# Shopify-only commerce release

This frontend accompanies https://github.com/Ahmed2902/ShopifyBackend/pull/177. Merge/deploy the backend first, then this frontend, and publish the revised Shopify extensions from the backend repo. Follow the backend `docs/SHOPIFY_ONLY_RELEASE.md` for migration and merchant acceptance checks.

Metrico now provides automatic Shopify sales changes, variant availability, refunds, discounts, basket associations and inventory health. Both plans include these analyses and stored weekly briefs; Pro retains visitor journeys and path exploration. Advertising routes are unavailable and no advertising setup is required. Historical educational pages are marked as archived. Existing internal advertising source files remain unmounted for compatibility; this release does not claim to erase historical schemas.

No merchant cost, supplier lead time, spreadsheet or manual trust input is required. Findings wait for sufficient synchronized evidence. The optional Shopify analytics pixel can be enabled in Connections; the six core analyses do not depend on it.

Validation covers lint, TypeScript, production build, production standalone browser flows on desktop/mobile, public copy audit, subscription/deployment publication checks and source contract tests. Browser fixtures prove UI behavior, not a live Shopify billing or store integration. After both deployments, test Shopify install/auth, billing, sync readiness, real order/refund/inventory reconciliation, finding state persistence and automatic weekly brief generation. Low-history stores should show readiness limitations rather than unsupported claims.
