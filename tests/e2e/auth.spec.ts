import { expect, test } from '@playwright/test';
import { installSignedInApiMock } from './helpers/mock-api';
for (const path of ['/login', '/signup', '/forgot-password', '/auth/reset-password', '/auth/verify-email']) {
  test(`${path} uses Shopify entry and never calls legacy auth`, async ({ page, request }) => {
    let legacy = 0;
    await page.route('**/v1/auth/**', route => { legacy++; return route.fulfill({ status: 410 }); });
    // Shopify entry is /install, which forwards to the App Store listing. The untrusted next and token parameters are not followed.
    const response = await request.get(`${path}?next=https%3A%2F%2Fevil.example&token=untrusted`, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()['location']).toBe('/install');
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
