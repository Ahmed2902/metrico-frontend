import { expect, test } from '@playwright/test';
import { installSignedInApiMock } from './helpers/mock-api';
for (const path of ['/login', '/signup', '/forgot-password', '/auth/reset-password', '/auth/verify-email']) {
  test(`${path} uses Shopify entry and never calls legacy auth`, async ({ page }) => {
    let legacy = 0;
    await page.route('**/v1/auth/**', route => { legacy++; return route.fulfill({ status: 410 }); });
    await page.goto(`${path}?next=https%3A%2F%2Fevil.example&token=untrusted`);
    await expect(page).toHaveURL(/\/install$/);
    await expect(page.getByRole('heading', { name: 'Find Metrico on the Shopify App Store' })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
    expect(legacy).toBe(0);
  });
}
test('Shopify authentication failure stays on a recoverable workspace gate', async ({ page }) => {
  await installSignedInApiMock(page, { 'POST /v1/integrations/shopify/session/bootstrap': { status: 401, json: { message: 'Invalid Shopify session' } } });
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Open Metrico from Shopify.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry session' })).toBeVisible();
  await expect(page).toHaveURL(/\/app\/settings$/);
});
