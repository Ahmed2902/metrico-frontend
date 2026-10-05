import { expect, test } from '@playwright/test';
test('standalone Google merchant callback returns to Shopify entry', async ({ page }) => {
  await page.goto('/auth/callback?error=GOOGLE_OAUTH_DENIED&next=https%3A%2F%2Fevil.example');
  await expect(page).toHaveURL(/\/install$/);
  await expect(page.getByRole('heading', { name: 'Use Metrico inside Shopify.' })).toBeVisible();
});
test('advertising callback handoff does not establish a tenant or claim a connection from query parameters', async ({ page }) => {
  let reads = 0;
  await page.route('https://api.stride.test/**', route => { reads++; return route.fulfill({ status: 500 }); });
  await page.goto('/integrations/complete?provider=GOOGLE_ADS&status=connected&storeId=untrusted');
  await expect(page.getByRole('heading', { name: 'Return to Metrico in Shopify.' })).toBeVisible();
  expect(reads).toBe(0);
});
