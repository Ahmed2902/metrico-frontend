# Production frontend image

The backend repository's `docs/AWS_CONTAINER_RELEASE.md` and `deploy/` directory define the paired AWS release. This frontend PR supplies the standalone Next.js container and publishing workflow needed by that release.

## Public build configuration

The image compiles `NEXT_PUBLIC_API_URL=https://api.metrico.live`, `NEXT_PUBLIC_SITE_URL=https://metrico.live` and `NEXT_PUBLIC_APP_URL=https://app.metrico.live`. Marketing metadata uses the root site; the embedded Shopify document renderer fetches the app origin. Shopify's client ID and a real monitored support address must be supplied as NEXT_PUBLIC_SHOPIFY_API_KEY and NEXT_PUBLIC_SUPPORT_EMAIL. Provider client secrets, database credentials and token encryption keys never belong in this repository's Docker build arguments or public variables.

Set these as GitHub repository variables before publishing. An App Store URL can stay empty until the listing is public. CI uses explicit test-only public configuration to build an unpublished image and exercise its health endpoint. A green CI image is not your production image: publish with your actual Shopify key and mailbox after merging.

## Release behavior

CI retains the complete desktop/mobile readiness suite and the separate disabled-TikTok build. Browser checks use two workers on GitHub's two-core runner. Common lint, type checking, audit and audit-unit checks run once; each configuration still builds and audits its pages. Only `.next/cache` is persisted, partitioned by provider flag and dependency lockfile. No built application is restored from cache.

The container smoke check uses the current job's tested standalone bundle through Docker's `release-artifact` named context, avoiding a second dependency installation and compilation. The default Docker build and publication workflow still compile from source with production public variables. The smoke image is unpublished and never reused as a production release.

CI verifies both TikTok visibility configurations. Publish containers runs after successful main-push CI, or manually on main for a retry (confirm main CI is green first). It publishes linux/amd64 to `ghcr.io/ahmed2902/metrico-frontend:sha-<commit>` and records the digest in the workflow summary. Use that digest in the backend deployment's FRONTEND_IMAGE. Configure the repository GITHUB_TOKEN's package publication permissions; private pulls require appropriately scoped registry access. No AWS key is needed for image creation.

Rebuild when public configuration changes. The runtime image contains `.next/standalone`, static assets and public brand assets, runs as the unprivileged node user, and listens on port 3000. `/api/health` returns uncached service liveness. It does not prove Shopify initialization or provider account approval.

The paired proxy serves public content at metrico.live and the embedded application at app.metrico.live. Preserve Shopify iframe CSP; do not introduce X-Frame-Options DENY. The actual Web Pixel and browser signals theme extension stay under the same Shopify app. The Pixel setup panel opens the current theme editor using the existing app client ID and instructs the merchant to enable the embed and Save; an extension UID is not a frontend secret or required build variable.

## Changes in this release

- Display approved TikTok automatic purchase destinations returned by the backend. When measurement permission is not available, show approval status without requesting a merchant API token or linking to another provider's permission flow.
- Include merchant-friendly browser-pairing activation instructions and theme-editor link.
- Separate embedded app origin from marketing origin, preventing the App Bridge HTML renderer from following the public site's /app redirect.
- Disclose Google API data use, storage, disconnect and Limited Use requirements in the privacy policy.

Still requires live Shopify installation/billing/extension checks, actual provider authorization/reporting/event receipt, and MCP consent tests. The connected-provider UI and app onboarding do not establish approval or campaign validation by themselves.
