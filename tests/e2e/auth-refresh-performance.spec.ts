import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore, testUser, testAccessToken } from './helpers/mock-api';
test('reload bootstraps a fresh Shopify session without legacy refresh or persisted access tokens', async ({ page }) => {
  let bootstraps = 0; let refreshes = 0;
  await installSignedInApiMock(page, {
    'POST /v1/integrations/shopify/session/bootstrap': () => { bootstraps++; return { json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: '123', role: 'OWNER' } } }; },
    'POST /v1/auth/refresh': () => { refreshes++; return { status: 410 }; },
  });
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Settings & billing', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings & billing', exact: true })).toBeVisible();
  expect(bootstraps).toBe(2); expect(refreshes).toBe(0);
  const persisted = await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(JSON.stringify(persisted)).not.toContain(testAccessToken);
});
