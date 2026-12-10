# Local release: frontend CI and Azure deploy from your own computer

For when GitHub Actions cannot run (no minutes, failed payment). One script does the same checks `.github/workflows/ci.yml`
runs, and the same publish and deploy steps `container-images.yml` and `scripts/deploy-azure.mjs` do. It never merges a pull
request: merging stays your decision.

```
npm run release:verify -- --pr 242 --report   # check a pull request
npm run release:local                         # fetch main, check it, then deploy it
npm run release:deploy                        # deploy the main you already checked on this machine
```

(`release:verify` is `node scripts/local-release.mjs verify`, and so on.)

## What you need once

- **Node 22**, **Docker** (running), **Python 3** (for the public-site audit test), the **GitHub CLI** (`gh auth login`, only for `--report`) and the **Azure CLI** (`az login`, only to deploy).
- A `.env.release` file at the repo root. It is gitignored. Copy `deploy/local-release.env.example` and fill it in:

| Name | What it is | Where to get it |
| --- | --- | --- |
| `GHCR_USER`, `GHCR_TOKEN` | A GitHub user and a personal access token with `write:packages`. **Secret.** | GitHub > Settings > Developer settings > Personal access tokens |
| `AZURE_RESOURCE_GROUP`, `AZURE_CONTAINER_APP` | The existing frontend Container App | Same as the repository variables of those names (Settings > Secrets and variables > Actions > Variables) |
| `NEXT_PUBLIC_SHOPIFY_API_KEY` | The Shopify app client id. **Public** (it ships in the browser). **Required.** | Repository variable `NEXT_PUBLIC_SHOPIFY_API_KEY` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | The public support address. **Public. Required.** | Repository variable `NEXT_PUBLIC_SUPPORT_EMAIL` |
| `NEXT_PUBLIC_SHOPIFY_APP_STORE_URL` | The App Store listing. **Public.** Empty until the app is listed; if set it must be a specific `https://apps.shopify.com/<listing>` URL | Repository variable of the same name |
| `NEXT_PUBLIC_SENTRY_DSN` | **Public.** Empty is allowed | Repository variable of the same name |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ENABLE_TIKTOK` | **Public.** Leave empty to use the production defaults the publish workflow uses (`https://api.metrico.live`, `https://metrico.live`, `https://app.metrico.live`, `true`) | Repository variables of the same names |

The script never prints these values. A missing required name is reported by name only.

## `verify`

`verify [--pr N] [--report]` runs, in order, the steps of the pull request run of `ci.yml`:

1. `npm ci`
2. the container publication gate tests (and this script's own tests, which CI does not run)
3. `npm audit --omit=dev --audit-level=high`
4. `npm run lint`
5. `tests/unit/*.test.mjs`
6. `npm run typecheck`
7. `npm run build` (with the same test public values CI uses)
8. copy the static files and `public/` into the standalone server
9. `npx playwright install chromium`
10. the browser specs CI runs, on `chromium` and `mobile-chromium`, two workers
11. the public-site audit failure-case tests
12. the production container: build it from the verified build, start it, and wait for `/api/health`

`--pr N` fetches the pull request with `git fetch origin pull/N/head` (no `gh pr`) and checks it out as `local-pr-N`.
`--report` posts a commit status with the context **`local-verify`** on the checked commit. It is **not** the GitHub `verify` check, so the pull request's own `verify` check stays red until Actions runs again: the status only tells reviewers what was checked here.
A pass writes the commit to `.local-release/verified.json` (gitignored). A run with `--skip-*` or `--allow-dirty` is never recorded as verified.

## `release` and `deploy`

`release` fast-forwards `main`, runs `verify` on it, then deploys. `deploy` alone deploys the `main` that already passed `verify` here. Before anything changes it:

1. refuses unless HEAD is the latest `origin/main`, the working tree is clean, and **this commit passed `verify` on this machine**;
2. checks `.env.release` (and runs `scripts/require-shopify-listing.mjs`, as the publish workflow does);
3. shows the **current image and revision** next to the **new image**;
4. **asks you to type the short commit sha.** There is no flag that answers for you, and none should be added to a prompt or script;
5. builds the image from the same `Dockerfile` the publish workflow builds, for `linux/amd64`, with the public build values;
6. pushes `ghcr.io/ahmed2902/metrico-frontend:local-<sha12>-<UTC time>` (a unique tag, never reused);
7. rolls it out with the **same code CI deploys with** (`deployAzure` in `scripts/deploy-azure.mjs`): it patches the Container App template with the image and the health probes, sets `SENTRY_RELEASE`, and waits for a **new** revision that is active, `Healthy` and `Provisioned`, running the pushed image, **and** answering `200` with `{"status":"ok"}` on `/api/health` (port 3000). An old healthy revision does not count;
8. prints the rollback command: `az containerapp update -g <group> -n <app> --image <previous image>`.

It stops, changing nothing, if `origin/main` has moved on while you were confirming.

## What was NOT run end to end

This script was written and unit-tested in a sandbox with **no Docker, no Azure and no GitHub Actions access**. The pure logic is tested (`node --test scripts/local-release.test.mjs`): arguments, the release tag, the settings check, the deploy gate, the step order, and that the steps, the browser specs, the build values and the health bar match `ci.yml`, `container-images.yml`, the `Dockerfile` and `scripts/deploy-azure.mjs`. A test reads those files and fails if they drift.

**Not run:** a full `verify`, the container smoke test, `docker build` and `push`, `az login`, the Azure rollout and the `--report` status call. The first real run is yours: do `verify` on a pull request first, then `release`, and read each step's output.

## Notes

- A step fails the whole run; the failing step is named and, with `--report`, a `failure` status is posted.
- The browser step needs the machine to reach `cdn.shopify.com`, like CI does.
- Nothing here touches the pull request, the branch protection or the Actions settings.
