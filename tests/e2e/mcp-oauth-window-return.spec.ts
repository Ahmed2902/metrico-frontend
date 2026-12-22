import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore } from './helpers/mock-api';
import { startLive } from './helpers/live';

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

const id = '33333333-3333-4333-8333-333333333333';
const capability = 't'.repeat(43);
const consentPath = `/v1/mcp/oauth/authorization-requests/${id}`;
const resultPath = `https://api.stride.test/oauth/authorization-requests/${id}/result`;
const redirectUri = 'http://127.0.0.1:3000/test/mcp-callback';
const consent = {
  id, client: { id: 'test-client', name: 'Test AI client' }, redirectUri,
  scopes: ['mcp:read'], expiresAt: '2099-01-01T00:00:00Z',
  stores: [testStore], returnViaAuthorizationWindow: true,
};

test('Shopify approval completes in the original OAuth window with its callback state intact', async ({ page, context }) => {
  let approved = false;
  let returnBody: unknown;
  await page.route(resultPath, async route => {
    returnBody = route.request().postDataJSON();
    expect(route.request().headers().authorization).toBeUndefined();
    await route.fulfill({ json: approved
      ? { status: 'COMPLETE', redirectUri, redirectUrl: `${redirectUri}?code=opaque&state=client-state&iss=https%3A%2F%2Fapi.stride.test` }
      : { status: 'PENDING' } });
  });
  await page.route(`${redirectUri}**`, route => route.fulfill({ contentType: 'text/html', body: '<script>document.write(sessionStorage.getItem("oauth-state") === new URLSearchParams(location.search).get("state") ? "OAuth callback completed" : "Missing OAuth callback data")</script>' }));
  await page.goto('/privacy');
  await page.evaluate(() => sessionStorage.setItem('oauth-state', 'client-state'));
  await page.goto(`/auth/mcp/authorize?request_id=${id}#return_token=${capability}`);
  await expect(page.getByRole('status')).toContainText('Waiting for your decision');
  expect(returnBody).toEqual({ returnToken: capability });
  expect(new URL(page.url()).hash).toBe('');

  const shopify = await context.newPage();
  await startLive(shopify);
  await installSignedInApiMock(shopify, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/approve`]: () => {
      approved = true;
      return { json: { redirectUrl: `${redirectUri}?code=opaque&state=client-state` } };
    },
  });
  await shopify.goto(`/app/developer/mcp?request_id=${id}`);
  await shopify.getByRole('button', { name: 'Approve read-only access' }).click();
  await expect(shopify.getByText('MCP access approved.', { exact: true })).toBeVisible();
  await expect(shopify.getByRole('link', { name: 'Return to AI client' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/test\/mcp-callback\?code=opaque&state=client-state/);
  await expect(page.getByText('OAuth callback completed', { exact: true })).toBeVisible();
  expect(context.pages()).toHaveLength(2);
});

test('a declined request returns access_denied in the original window', async ({ page }) => {
  await page.route(resultPath, route => route.fulfill({ json: {
    status: 'COMPLETE', redirectUri, redirectUrl: `${redirectUri}?error=access_denied&state=client-state`,
  } }));
  await page.route(`${redirectUri}**`, route => route.fulfill({ body: 'Declined' }));
  await page.goto(`/auth/mcp/authorize?request_id=${id}#return_token=${capability}`);
  await expect(page).toHaveURL(/error=access_denied&state=client-state/);
});

test('a denial at the pending deadline is retrieved before the original window expires locally', async ({ page }) => {
  await page.clock.install();
  let denied = false;
  await page.route(resultPath, route => route.fulfill({ json: denied
    ? { status: 'COMPLETE', redirectUri, redirectUrl: `${redirectUri}?error=access_denied&state=client-state` }
    : { status: 'PENDING' } }));
  await page.route(`${redirectUri}**`, route => route.fulfill({ body: 'Declined at deadline' }));
  await page.goto(`/auth/mcp/authorize?request_id=${id}#return_token=${capability}`);
  await expect(page.getByRole('status')).toContainText('Waiting for your decision');
  denied = true;
  await page.clock.fastForward(10 * 60_000 + 4000);
  await expect(page).toHaveURL(/error=access_denied&state=client-state/);
});

test('expired capabilities stop polling and show a restart instruction', async ({ page }) => {
  let calls = 0;
  await page.route(resultPath, route => {
    calls++;
    return route.fulfill({ status: 400, json: { code: 'MCP_INVALID_RETURN', message: 'Restart connection' } });
  });
  await page.goto(`/auth/mcp/authorize?request_id=${id}#return_token=${capability}`);
  await expect(page.getByRole('alert').filter({ hasText: 'Start a new connection' })).toBeVisible();
  await page.waitForTimeout(4500);
  expect(calls).toBe(1);
});

test('unsafe callback results do not leave the original window', async ({ page }) => {
  await page.route(resultPath, route => route.fulfill({ json: {
    status: 'COMPLETE', redirectUri, redirectUrl: 'https://attacker.example/callback?code=opaque',
  } }));
  await page.goto(`/auth/mcp/authorize?request_id=${id}#return_token=${capability}`);
  await expect(page.getByRole('alert').filter({ hasText: 'callback could not be verified' })).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/mcp\/authorize\?request_id=/);
});
