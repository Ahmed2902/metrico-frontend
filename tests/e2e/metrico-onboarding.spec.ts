import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { dashboard, decisions, unifiedHome } from "./helpers/home-fixture";

for (const scenario of ['waiting', 'ready', 'failed'] as const) {
  test(`Metrico onboarding exposes the next useful action when ${scenario}`, async ({ page }) => {
    const home = structuredClone(dashboard);
    if (scenario === 'waiting') home.overview.availability.shopify.lastSyncedAt = home.overview.availability.shopify.lastStoreSyncedAt = null as never;
    const requests: string[] = [];
    page.on('request', (request) => { const path = new URL(request.url()).pathname; if (path.startsWith('/v1/stores/') && path.includes('/analytics/')) requests.push(path); });
    await installSignedInApiMock(page, {
      'GET /v1/stores/store_test_1/analytics/dashboard': { json: home },
      'GET /v1/stores/store_test_1/analytics/unified/home': { json: unifiedHome(true) },
      'GET /v1/stores/store_test_1/analytics/advertising/unified': { json: unifiedHome(true) },
      'GET /v1/stores/store_test_1/analytics/unified/decisions': scenario === 'failed' ? { status: 503, json: { message: 'Try again later' } } : { json: decisions },
    });
    await page.goto('/app/overview');
    const setup = page.getByRole('region', { name: 'Get started with Metrico' });
    await expect.poll(() => requests.length).toBe(4);
    if (scenario === 'ready') {
      await expect(page.getByText('Nothing urgent right now.', { exact: true })).toBeVisible();
      await expect(setup).toHaveCount(0);
    } else {
      await expect(setup.getByRole('heading', { name: 'Your first useful insight' })).toBeVisible();
      await expect(setup.getByRole('link', { name: 'Review connections' })).toHaveAttribute('href', '/app/integrations');
      await expect(setup.getByRole('link', { name: 'Review data status' })).toHaveAttribute('href', '/app/settings/data-quality');
      if (scenario === 'waiting') { await expect(setup.getByText('Waiting for data')).toBeVisible(); await expect(setup.getByRole('link', { name: 'Open Decisions' })).toHaveCount(0); }
      else { await expect(setup.getByText('Insights need attention')).toBeVisible(); await setup.getByRole('link', { name: 'Open Decisions' }).focus(); await expect(setup.getByRole('link', { name: 'Open Decisions' })).toBeFocused(); }
    }
    expect([...new Set(requests)].sort()).toEqual([
      "/v1/stores/store_test_1/analytics/advertising/unified",
      "/v1/stores/store_test_1/analytics/dashboard",
      "/v1/stores/store_test_1/analytics/unified/decisions",
      "/v1/stores/store_test_1/analytics/unified/home",
    ]);
    expect(requests.length).toBe(4);
  });
}
