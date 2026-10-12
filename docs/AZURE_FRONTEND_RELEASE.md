# Frontend Azure release and probe setup

The frontend deployment now installs HTTP Startup, Readiness and Liveness probes on `/api/health`, port 3000, in the same revision that receives the published image. An existing missing or TCP-only readiness probe no longer blocks deployment.

| Probe | Initial delay | Period | Timeout | Failure threshold |
|---|---:|---:|---:|---:|
| Startup | 10 seconds | 30 seconds | 5 seconds | 10 |
| Readiness | 10 seconds | 10 seconds | 5 seconds | 3 |
| Liveness | 30 seconds | 10 seconds | 5 seconds | 6 |

Azure still needs an existing frontend Container App, Single revision mode, external ingress on port 3000, private GHCR pull credentials, no command/argument override, and working GitHub federated deployment identity. The script does not create Azure resources or repair identity/registry configuration.

The release reads the current template in memory after the final GitHub release check, then immediately submits a JSON Merge Patch with the complete container array. This preserves existing environment variables, secret references, resource allocation, volumes and scaling. Only the published image, revision suffix, SENTRY_RELEASE and the three health probes are set by the release. Domains, registry credentials and application secrets are excluded from the patch. The request body is stored in a private temporary file and deleted after success or failure; its contents and raw Azure errors are never logged.

After Ahmed merges the PR, main CI must pass. The existing Publish containers workflow then builds the image and deploys it when AZURE_AUTO_DEPLOY_ENABLED is true. Success requires the exact new revision to be active, Healthy and Provisioned, to contain the published image, and to answer its Azure HTTPS `/api/health` endpoint with status `ok`. An old healthy revision does not satisfy that check.

Then check both custom domains (`https://metrico.live` and `https://app.metrico.live`) and open Metrico through Shopify Admin. Container health does not prove Shopify installation, billing, provider authorization or MCP client connectivity.

No new environment variables or repository secrets are required by this change.

References: [Azure Container App update](https://learn.microsoft.com/en-us/rest/api/resource-manager/containerapps/container-apps/update?view=rest-resource-manager-containerapps-2025-07-01), [health probes](https://learn.microsoft.com/en-us/azure/container-apps/health-probes).
