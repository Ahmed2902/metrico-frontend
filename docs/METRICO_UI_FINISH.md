# Metrico UI finish

Design read: a Shopify merchant analytics workspace and public product site, preserving the approved Manrope/Inter, paper/charcoal and blue identity. Taste applies to the public site; the existing-project redesign skill applies to dense product surfaces. Design variance 5, motion intensity 3, visual density 6 in the workspace / 4 on public pages. Native CSS and the existing component system remain the foundation.

## Audit and changes

- Complete the brand palette across light/dark surfaces, borders, focus and secondary metadata; previous overrides changed only a few tokens and left mixed dark surfaces.
- Increase the contrast of muted labels; retain semantic success/warning/error and provider identities.
- Reduce the overview title scale, standardize the currency scope panel and metric radii, and enable tabular figures.
- Make navigation/profile/theme controls 44px and keep visible keyboard focus.
- Add setup progress derived from existing requests, retaining waiting/error states and all action links. No additional data requests.
- Treat the open mobile sidebar as a modal navigation drawer, contain focus, make the background inert and restore the trigger after closing.
- Add a workspace skip link and focusable content target.
- Finish public demo tab semantics and arrow/Home/End navigation with one tab stop.
- Correct the public demo heading hierarchy and low-contrast demo/pricing/footer metadata. Remove the homepage GSAP/CDN reveal dependency and unnecessary public preload of the workspace font.
- Fit the public hero headline/CTA into the initial desktop viewport, shorten supporting copy and remove decorative glow/grid clutter. Keep the illustrative demo and all analytics event names, anchors and routes.

The logo, route structure, primary navigation labels, persisted theme key, legal copy and existing light-default preference remain stable. No new runtime dependencies or page-wide animation library. Reduced motion disables added interaction motion. Existing sample data stays explicitly labelled illustrative; actual captured workspace data is also labelled demo.

## Verification

Lint, types and the production build pass. Local mobile Lighthouse reports 97 performance / 100 accessibility / 100 best practices / 100 SEO, with 2.55s LCP and zero CLS. No binary Lighthouse audit fails; results are a throttled local lab measurement, not deployed field data. The static metadata audit passes 121 indexable pages. The complete readiness gate runs every desktop test and the selected mobile release journeys. The new focused spec covers focus containment/restoration, skip navigation, demo keyboard tabs and failure-to-ready progress. Existing route/theme/contrast/request-budget/tenant/failure coverage remains in the full desktop gate. Mobile readiness includes the new focused spec.

Real Shopify install/billing/OAuth/consent and live provider delivery remain account gates, not screenshot evidence.
