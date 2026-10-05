# Public-site and recovery gate

The release now audits the built public site on every PR. It checks nonempty titles/descriptions, Metrico title branding, one H1, image alt attributes, canonical origin/path, social-image targets, internal links/fragments, JSON-LD syntax and complete sitemap coverage. Known dynamic routes such as security.txt are resolved from Next's build manifest. Private, noindex and redirect pages are excluded from metadata checks and sitemap entries. The audit performs no network requests.

Run `npm run build`, then `npm run test:public-audit` and `npm run audit:public -- --site-url https://your-approved-domain`. The URL must match the origin used during the build. The audit needs Python 3's standard library; the Ubuntu CI image supplies it. A missing build or invalid input fails instead of reporting a vacuous pass. JSON-LD syntax checks do not certify rich-result eligibility or search ranking.

The homepage title includes Metrico, and `/install` is listed in the sitemap. Unknown public links and unknown guide slugs return a branded 404 with home, guides and contact recovery routes. Next retains the noindex directive for missing pages.

Unavailable workspace routes use a separate recovery view inside the existing app shell, with keyboard-operable overview recovery. They do not insert public navigation or a marketing footer into the workspace. The buffered Shopify document boundary corrects an early 200 stream to 404 for the explicitly disabled TikTok route; upstream error statuses remain intact. Existing disabled-provider checks still require 404 status and no provider monitor. CI builds the normal release for the full gate and a separate feature-off configuration for these two recovery checks.

`npm run test:readiness` uses a cross-platform Node launcher. In CI it clears previous browser evidence before starting, then retains separate desktop/mobile JSON reports and trace folders under `artifacts/browser`, so the second phase cannot erase the first. The workflow always uploads existing evidence, including the public-site JSON report, for 14 days, even when a later gate fails. Desktop failure still fails the release before starting mobile; missing phases are not represented as passing.

The two recovery regressions run on desktop and mobile. Existing request-budget, tenant isolation, provider failure, onboarding and keyboard gates remain in the full suite. This change adds no runtime dependencies, provider API calls or live submissions.
