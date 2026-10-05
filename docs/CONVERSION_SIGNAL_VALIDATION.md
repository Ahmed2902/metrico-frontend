# Conversion signals companion

Frontend PR #100 is based on the App Store readiness frontend work (#99). It uses backend PR #151, whose readiness base is backend #150. Ahmed merges manually; no merge or deployment is performed here.

The integrations panel now exposes:

- Tracking ownership for each destination, with an explicit warning about native integrations, other apps and theme scripts using separate event IDs.
- Meta storefront browser pairing, gated by funnel sharing and exclusive ownership. The Shopify theme app embed must also be deployed and enabled; a settings checkbox alone cannot activate code on a storefront.
- A same-store, connected-provider catalog selector using synced catalog names. Exact catalog item mappings are required. The merchant verifies the catalog/pixel association in the provider UI; Metrico does not guess it.
- Item coverage and ambiguous mapping counts, with no raw customer matching values.
- Per-stage collected, permitted, queued, matching-prepared and acknowledged funnel counts. SDK invocation reports are shown separately from provider receipt.
- Allowlisted browser overlap, SDK load and private-context failure explanations.

Members can inspect settings and counts. Owners/admins can change them. Protected customer matching retains its Shopify approval gate. Disabling funnel sharing or changing ownership away from Metrico also disables browser pairing. Google generic funnel sharing is not offered.

The paired Meta path supports storefront PageView/ViewContent/AddToCart. Shopify checkout and Purchase remain server-side. Native/third-party Purchase deduplication, cross-domain stitching, earlier customer matching without authenticated customer proof, provider match success and causal uplift are not claimed.

See backend `docs/CONVERSION_SIGNAL_VALIDATION.md` for the additive migration, privacy lifecycle, extension deployment, Shopify protected-data approvals and required Meta/TikTok/Google live-provider checks. More complete signals can support ad-platform optimisation; they do not guarantee extra orders.
