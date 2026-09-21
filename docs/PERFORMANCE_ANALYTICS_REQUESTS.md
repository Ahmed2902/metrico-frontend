# Analytics request dependency contract

The analytics shell must only load data required by the active tab.

- Performance: dashboard + TikTok monitor
- Acquisition: dashboard + customers + TikTok monitor
- Products: product leaderboard only
- Inventory: inventory analytics only

The shared API client already coalesces identical in-flight GETs, so this optimization belongs at the component dependency boundary rather than in another caching layer.

`Refresh analytics` follows the same dependency graph. Products and Inventory must never be blocked by, or issue requests for, Dashboard/TikTok data they do not render.

`tests/e2e/analytics-tab-request-budget.spec.ts` enforces the Products/Inventory request budget on initial load and refresh and is part of the mandatory readiness suite.
