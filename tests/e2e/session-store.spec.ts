import { expect, test } from '@playwright/test';
import { installSignedInApiMock, openWorkspaceNavigation, testStore } from './helpers/mock-api';
test('browser preferences and extra memberships cannot replace the authenticated Shopify store', async ({ page }) => {
  const other = { ...testStore, id: 'store_test_2', name: 'Other store', myshopifyDomain: 'other.myshopify.com' };
  await page.addInitScript(() => { localStorage.setItem('stride-store-id', 'store_test_2'); });
  await installSignedInApiMock(page, { 'GET /v1/stores': { json: { stores: [other, testStore] } } });
  await page.goto('/app/settings?storeId=store_test_2&shop=other.myshopify.com');
  await openWorkspaceNavigation(page);
  await expect(page.getByText(testStore.name, { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Other store', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Selected store')).toHaveCount(0);
  await page.reload();
  await openWorkspaceNavigation(page);
  await expect(page.getByText(testStore.name, { exact: true }).first()).toBeVisible();
});
test('missing authenticated store is an error and can be retried without a manual connect form', async ({ page }) => {
  let attempts = 0;
  await installSignedInApiMock(page, { 'GET /v1/stores': () => ({ json: { stores: ++attempts === 1 ? [] : [testStore] } }) });
  await page.goto('/app/settings');
  await expect(page.getByRole('button', { name: 'Retry stores' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Settings & billing', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry stores' }).click();
  await expect(page.getByRole('heading', { name: 'Settings & billing', exact: true })).toBeVisible();
});
