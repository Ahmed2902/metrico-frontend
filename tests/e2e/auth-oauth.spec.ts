import { expect, test } from '@playwright/test';
test('standalone Google merchant callback returns to Shopify entry', async ({ request }) => {
  // Shopify entry is /install, which forwards to the App Store listing; the untrusted next parameter is never followed.
  const callback = await request.get('/auth/callback?error=GOOGLE_OAUTH_DENIED&next=https%3A%2F%2Fevil.example', { maxRedirects: 0 });
  expect(callback.status()).toBe(307);
  expect(callback.headers()['location']).toBe('/install');
  const install = await request.get('/install', { maxRedirects: 0 });
  expect(install.headers()['location']).toMatch(/^https:\/\/apps\.shopify\.com\/[a-z0-9-]+$/);
});
test('advertising callback handoff does not establish a tenant or claim a connection from query parameters', async ({ page }) => {
  let reads = 0;
  await page.route('https://api.stride.test/**', route => { reads++; return route.fulfill({ status: 500 }); });
  await page.goto('/integrations/complete?provider=GOOGLE_ADS&status=connected&storeId=untrusted');
  await expect(page.getByRole('heading', { name: 'Return to Metrico in Shopify.' })).toBeVisible();
  expect(reads).toBe(0);
});

test('advertising return explains a failed Google Ads connection without claiming success', async ({ page }) => {
  await page.goto('/integrations/complete?provider=GOOGLE_ADS&status=error&code=GOOGLE_ADS_CUSTOMER_ACCESS_REQUIRED');
  const alert = page.locator('main').getByRole('alert');
  await expect(alert).toContainText('no Google Ads account Metrico can read');
  await expect(alert).not.toContainText('GOOGLE_ADS_');
  await page.goto('/integrations/complete?provider=GOOGLE_ADS&status=error&code=%3Cscript%3E');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(alert).toHaveCount(0);
  await page.goto('/integrations/complete?provider=GOOGLE_ADS&status=connected');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test('advertising return opens the initiating shop rather than the last Shopify store', async ({ page }) => {
  await page.goto('/integrations/complete?shop=current-review-shop.myshopify.com&provider=TIKTOK&status=connected');
  const link = page.getByRole('link', { name: 'Return to your store' });
  await expect(link).toHaveAttribute('href', /^https:\/\/admin\.shopify\.com\/store\/current-review-shop(?:\/apps\/[a-zA-Z0-9-]+)?$/);
  await expect(link).toHaveAttribute('target', '_top');
});

for (const shop of ['https://evil.example', 'shop.myshopify.com.evil.example', 'shop.myshopify.com/../other', '']) {
  test(`advertising return does not navigate using invalid shop ${shop}`, async ({ page }) => {
    await page.goto(`/integrations/complete?shop=${encodeURIComponent(shop)}&storeId=untrusted&next=https%3A%2F%2Fevil.example`);
    await expect(page.getByRole('link', { name: 'Return to your store' })).toHaveCount(0);
    await expect(page.getByText('Return to the Shopify tab where you started this connection.')).toBeVisible();
  });
}
