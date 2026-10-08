# Metrico frontend release — 2026-10-05

This combines conversion signals and Shopify billing with the editorial public site and the Shopify workspace gate. User-facing branding is Metrico; existing storage keys, CSS/protocol names and truth-model identifiers stay stable.

## Container publication handoff

The publication workflow verifies main-push CI for the exact checked-out release commit, including manual retries; missing, pending, failed or unrelated runs cannot publish. The guard has Node regression tests in CI. Configure public Shopify client ID and monitored support email as repository variables before merging/publishing. Provider/database secrets remain backend runtime values. Follow the backend [ordered deployment walkthrough](https://github.com/Ahmed2902/ShopifyBackend/blob/codex/metrico-aws-containers/docs/DEPLOYMENT_OWNER_STEPS.md) together with backend PRs #154/#155; no production deployment or merge is performed by these changes.

## Merchant experience
- Approved wordmark and icon assets, paper/charcoal/action-blue palette and self-hosted Manrope/Inter fonts.
- Three-step overview onboarding derives connected, waiting, failed and ready states from existing resources. It adds no business API requests; the overview remains four reads, separately from billing.
- Google managed setup chooses discovered destinations, exposes permission and ineligible-action states, and never asks for secrets.
- The revenue chart preserves negative net-revenue values and keyboard navigation.
- Install and pricing metadata now have correct canonical/heading semantics; application and legacy auth redirects are noindex. Static social-preview/icon files replace request-dependent image rendering. Every metadata image URL points to the static asset.

## Security and quality
Next.js 15.5.27, patched runtime overrides and production-audit CI gate. Production audit has no vulnerabilities at the check. Five high development-only lint-chain findings remain; npm has no patched braces release at this check. Do not pass untrusted glob input into the lint toolchain.

The readiness gate now executes every desktop Chromium test, followed by landing, onboarding, conversion-signal and integration checks on mobile Chromium. Existing request-budget, tenant-isolation, contrast, keyboard and failure-state guards remain included. It runs the built production artifact.

A static production-build metadata audit checks title, description, canonical, Open Graph image, one H1, image alt presence and Metrico title branding on 121 indexable pages. This does not measure ranking or certify deployed domain configuration.

Live Shopify installation/billing, actual App Bridge runtime, provider OAuth verification, deployment/TLS and final approved App Store listing remain account/runtime gates. No PR is merged, listing submitted, social post published or prospect contacted.

## Final PR review fixes
Managed TikTok activation and permission actions remain unavailable even if a setup response mistakenly advertises permission support; Meta authorization is never used as a TikTok fallback. The manifest declares the static icon’s actual 1200×1200 dimensions. A desktop/mobile regression covers the unsupported-permission state. The new UI finish adds four regressions to each desktop/mobile gate; exact final counts are recorded in the release evidence.

## Finished UI
The approved taste direction now covers the public hero, product demo, pricing and footer; the workspace uses complete paper/charcoal tokens, clearer muted text, compact headings, tabular figures and 44px navigation controls. Overview setup shows readiness derived from existing resources. Mobile navigation contains keyboard focus, isolates the background and restores focus on close or desktop resize. A skip link and accessible demo tabs complete keyboard navigation. The public homepage removes its external GSAP reveal and unnecessary workspace-font preload.

Local mobile Lighthouse on the production build reports performance 97, accessibility 100, best practices 100 and SEO 100; LCP 2.55 seconds, CLS 0. These are throttled local lab measurements, not deployed Core Web Vitals. The static metadata audit still passes all 121 indexable pages. See `METRICO_UI_FINISH.md` for design scope and verification.

## Permanent public-site and recovery gate
Every PR now audits built public HTML, JSON-LD syntax, internal links/fragments, canonical/social targets and sitemap coverage. The homepage title includes Metrico and the sitemap includes `/install`. Branded 404 recovery preserves the missing-page status and noindex directive. CI retains separate desktop/mobile reports and uploads them together with the public-site audit, even on failure. Ten isolated audit failure cases and two desktop/mobile recovery journeys cover this gate; see `PUBLIC_SITE_GATE.md`. No runtime dependencies or extra merchant API requests are added.
