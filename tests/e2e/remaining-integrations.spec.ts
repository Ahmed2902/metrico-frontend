import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore, testBillingState } from './helpers/mock-api';

const id = '33333333-3333-4333-8333-333333333333';
const consentPath = `/v1/mcp/oauth/authorization-requests/${id}`;
const consent = {
  id,
  client: { id: 'https://advisor.example/client.json', name: 'Advisor' },
  redirectUri: 'https://advisor.example/callback',
  scopes: ['mcp:read', 'offline_access'],
  expiresAt: '2099-01-01T00:00:00Z',
  stores: [{ ...testStore }],
};
const base = `/v1/stores/${testStore.id}`;
const destinations = `${base}/conversion-delivery/destinations`;
const setupOptions = `${base}/conversion-delivery/setup-options`;
const managedDestinations = `${base}/conversion-delivery/managed-destinations`;
const deliveriesPath = `${base}/conversion-delivery/deliveries`;
const metaPermission = `${base}/integrations/meta/tracking/permission`;
const sync = `${base}/advertising/reconciliation`;
const state = {
  id: 'sync-meta',
  provider: 'META',
  status: 'IDLE',
  nextDailyAt: '2099-01-01T00:00:00Z',
  nextCatalogAt: null,
  manualRequestedAt: null,
  urgentAt: null,
  urgentKinds: [],
  lastStartedAt: null,
  lastSucceededAt: null,
  lastCatalogSucceededAt: null,
  retryAt: null,
  failureCount: 0,
  suspendedReason: null,
  lastError: null,
};
const metaSetup = {
  provider: 'META',
  automaticSetupAvailable: true,
  ready: true,
  needsPermission: false,
  needsAdAccountSelection: false,
  options: [
    {
      id: 'pixel-123',
      name: 'Main store tracking',
      accountName: 'North & Co Ads',
      adAccountId: 'act_123',
      lastActivityAt: null,
    },
  ],
};
const emptyConnections = {
  [`GET ${destinations}`]: { json: { items: [] } },
  [`GET ${deliveriesPath}`]: { json: { items: [] } },
  [`GET ${setupOptions}`]: { json: metaSetup },
  [`GET ${sync}`]: { json: { providers: [state] } },
};

test('MCP assistant links and copy address guide setup without approving access', async ({ page }) => {
  let approved = false;
  await installSignedInApiMock(page, {
    [`POST ${consentPath}/approve`]: () => { approved = true; return { json: {} }; },
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (value: string) => { (window as Window & { copiedAddress?: string }).copiedAddress = value; },
    } });
  });
  await page.goto('/app/developer/mcp');
  await expect(page.getByRole('link', { name: 'Connect ChatGPT' })).toHaveAttribute('href', 'https://chatgpt.com/plugins');
  await expect(page.getByRole('link', { name: 'Connect Claude' })).toHaveAttribute('href', 'https://claude.ai/settings/connectors');
  await expect(page.getByRole('link', { name: 'Connect ChatGPT' })).toHaveAttribute('target', '_blank');
  await page.getByRole('button', { name: 'Copy connection address' }).click();
  await expect(page.getByRole('status')).toContainText('Connection address copied.');
  expect(await page.evaluate(() => (window as Window & { copiedAddress?: string }).copiedAddress)).toBe('https://api.stride.test/mcp');
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toHaveCount(0);
  expect(approved).toBe(false);
});

test('MCP address stays copyable when clipboard permission is unavailable', async ({ page }) => {
  await installSignedInApiMock(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async () => { throw new Error('Clipboard unavailable'); },
    } });
  });
  await page.goto('/app/developer/mcp');
  await page.getByRole('button', { name: 'Copy connection address' }).click();
  const address = page.getByLabel('Connection address', { exact: true });
  await expect(address).toBeFocused();
  expect(await address.evaluate((element: HTMLInputElement) => element.selectionEnd! - element.selectionStart!)).toBe('https://api.stride.test/mcp'.length);
  await expect(page.getByRole('status')).toContainText('Select and copy the address above');
});

test('external MCP handoff does not authenticate or trust a supplied shop', async ({ page }) => {
  let calls = 0;
  await page.route('https://api.stride.test/**', route => { calls++; return route.fulfill({ status: 500 }); });
  await page.goto(`/auth/mcp/authorize?request_id=${id}&shop=attacker.myshopify.com`);
  await expect(page.getByLabel('Authorization request ID')).toHaveValue(id);
  await expect(page.getByRole('link', { name: 'Open Shopify Admin' })).toHaveAttribute('href', 'https://admin.shopify.com');
  expect(calls).toBe(0);
});

test('MCP approval uses the current Shopify store and returns to the registered client', async ({ page }) => {
  let body: unknown;
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/approve`]: request => {
      body = request.postDataJSON();
      return { json: { redirectUrl: 'https://advisor.example/callback?code=opaque&iss=https%3A%2F%2Fapi.stride.test' } };
    },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}&storeId=another-store`);
  await expect(page.getByRole('heading', { name: 'Allow Advisor to read your store?' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve read-only access' }).click();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveAttribute('href', /https:\/\/advisor\.example\/callback\?code=opaque/);
  expect(body).toEqual({ storeId: testStore.id });
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toHaveCount(0);
});

test('MCP denial and invalid callbacks do not navigate to unsafe URLs', async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/deny`]: { json: { redirectUrl: 'javascript:alert(1)' } },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await page.getByRole('button', { name: 'Deny access' }).click();
  await expect(page.getByText('Authorization failed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveCount(0);
});

test('expired or wrong-store MCP requests cannot be approved', async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: { ...consent, expiresAt: '2020-01-01T00:00:00Z', stores: [{ ...testStore, id: 'other' }] } },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Deny access' })).toBeDisabled();
});

test('Meta purchase sharing uses a discovered destination without technical credentials', async ({ page }) => {
  let input: unknown;
  let enabled = false;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${destinations}`]: () => ({
      json: {
        items: enabled
          ? [{ id: 'destination', provider: 'META', externalId: 'pixel-123', displayName: 'Main store tracking', status: 'ACTIVE', configJson: { authSource: 'META_CONNECTION', adAccountId: 'act_123' } }]
          : [],
      },
    }),
    [`POST ${managedDestinations}`]: request => {
      input = request.postDataJSON();
      enabled = true;
      return { json: { id: 'destination', provider: 'META', externalId: 'pixel-123', displayName: 'Main store tracking', status: 'ACTIVE', configJson: { authSource: 'META_CONNECTION', adAccountId: 'act_123' } } };
    },
  });
  await page.goto('/app/integrations');
  await expect(page.getByRole('heading', { name: 'Send confirmed Shopify purchases back to your ad channels' })).toBeVisible();
  await expect(page.getByText('Pixel / dataset ID')).toHaveCount(0);
  await expect(page.getByText('Events API access token')).toHaveCount(0);
  await expect(page.getByLabel('Meta purchase destination')).toHaveValue('pixel-123');
  await page.getByRole('button', { name: 'Turn on purchase sharing' }).click();
  await expect(page.getByText(/Meta purchase sharing is on/)).toBeVisible();
  expect(input).toEqual({ provider: 'META', optionId: 'pixel-123' });
  expect(await page.content()).not.toContain('accessToken');
});

test('Meta permission step is plain English and never asks for a token or ID', async ({ page }) => {
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${setupOptions}`]: {
      json: { ...metaSetup, ready: false, needsPermission: true },
    },
    [`POST ${metaPermission}`]: {
      json: { authorizationUrl: 'https://www.facebook.com/v26.0/dialog/oauth?client_id=test' },
    },
  });
  await page.goto('/app/integrations');
  await expect(page.getByText('Allow Metrico to send confirmed purchases to Meta')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Meta' })).toBeVisible();
  await expect(page.getByText(/API key, Pixel ID, or Dataset ID/)).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});

test('Google and TikTok do not fall back to developer credential forms', async ({ page }) => {
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${setupOptions}`]: request => ({
      json: {
        provider: new URL(request.url()).searchParams.get('provider'),
        automaticSetupAvailable: false,
        ready: false,
        needsPermission: false,
        needsAdAccountSelection: false,
        options: [],
      },
    }),
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Ad channel for purchase sharing').selectOption('GOOGLE_ADS');
  await expect(page.getByText('Purchase sharing for Google Ads is waiting for channel approval.')).toBeVisible();
  await expect(page.getByText(/API keys or technical IDs/)).toBeVisible();
  await expect(page.getByLabel('Conversion action ID')).toHaveCount(0);
  await expect(page.getByLabel('Google Ads customer ID (10 digits)')).toHaveCount(0);
  if (process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== 'false') {
    await page.getByLabel('Ad channel for purchase sharing').selectOption('TIKTOK');
    await expect(page.getByText('Purchase sharing for TikTok is waiting for channel approval.')).toBeVisible();
    await expect(page.getByLabel('Pixel / dataset ID')).toHaveCount(0);
  }
});

test('members can see delivery retries but cannot change purchase sharing or request updates', async ({ page }) => {
  await installSignedInApiMock(page, {
    ...emptyConnections,
    'GET /v1/stores': { json: { stores: [{ ...testStore, role: 'MEMBER' }] } },
    [`GET ${deliveriesPath}`]: {
      json: {
        items: [{
          id: 'delivery', provider: 'TIKTOK', shopifyOrderId: '1001', eventName: 'PURCHASE',
          eventAt: '2026-10-01T00:00:00Z', value: '50', currencyCode: 'USD', status: 'RETRY',
          attempts: 1, nextAttemptAt: '2099-01-01T00:00:00Z', deliveredAt: null,
          lastError: 'Rate limit reached', destination: { id: 'pixel', externalId: '123', displayName: 'TikTok store tracking' },
        }],
      },
    },
  });
  await page.goto('/app/integrations');
  await expect(page.getByText('Rate limit reached', { exact: true })).toBeVisible();
  await expect(page.getByText('Only store owners and admins can change purchase sharing.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Turn on purchase sharing' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Update now' })).toHaveCount(0);
});

test('Essentials blocks an unselected channel with merchant language', async ({ page }) => {
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${base}/billing`]: {
      json: {
        ...testBillingState,
        effectivePlan: 'ESSENTIALS',
        essentialsAdProvider: 'META',
        entitlements: { ...testBillingState.entitlements, serverSideConversions: 'SELECTED_PROVIDER' },
      },
    },
  });
  await page.goto('/app/integrations');
  if (process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== 'false') {
    await page.getByLabel('Ad channel for purchase sharing').selectOption('TIKTOK');
    await expect(page.getByText('This channel isn’t included in your current plan selection.')).toBeVisible();
  } else {
    await page.getByLabel('Ad channel for purchase sharing').selectOption('GOOGLE_ADS');
    await expect(page.getByText('This channel isn’t included in your current plan selection.')).toBeVisible();
  }
});

test('queued ad update polls to server-confirmed success', async ({ page }) => {
  let requested = false;
  let reads = 0;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`POST ${sync}/META/sync`]: () => {
      requested = true;
      return { status: 202, json: { provider: 'META', status: 'QUEUED', reconciliationId: 'sync-meta' } };
    },
    [`GET ${sync}`]: () => {
      if (requested) reads++;
      return {
        json: {
          providers: [{
            ...state,
            ...(requested && reads === 1
              ? { manualRequestedAt: '2026-10-01T00:00:00Z' }
              : requested ? { lastSucceededAt: '2026-10-01T00:05:00Z' } : {}),
          }],
        },
      };
    },
  });
  await page.clock.install();
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByText('Meta update requested.', { exact: false })).toBeVisible();
  await page.clock.fastForward(16_000);
  await expect(page.getByText('Meta update requested.', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Update now' })).toBeEnabled();
  expect(reads).toBeGreaterThanOrEqual(2);
});

test('turning off purchase sharing uses the server destination ID', async ({ page }) => {
  let disabled = false;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${destinations}`]: () => ({
      json: {
        items: [{
          id,
          provider: 'META',
          externalId: 'pixel-123',
          displayName: 'Main store tracking',
          status: disabled ? 'DISABLED' : 'ACTIVE',
          configJson: { authSource: 'META_CONNECTION' },
        }],
      },
    }),
    [`POST ${destinations}/${id}/disable`]: () => {
      disabled = true;
      return { json: { status: 'DISABLED' } };
    },
  });
  await page.goto('/app/integrations');
  page.on('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: 'Turn off' }).click();
  await expect(page.getByText('Meta purchase sharing is off.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Turn off' })).toHaveCount(0);
  expect(disabled).toBe(true);
});

test('purchase sharing and MCP setup remain usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, { ...emptyConnections, [`GET ${consentPath}`]: { json: consent } });
  await page.goto('/app/integrations');
  await expect(page.getByLabel('Ad channel for purchase sharing')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Send confirmed Shopify purchases back to your ad channels' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: '/tmp/stride-purchase-sharing-mobile.png', fullPage: true });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('MCP denial returns access_denied to the registered callback', async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/deny`]: { json: { redirectUrl: 'https://advisor.example/callback?error=access_denied' } },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await page.getByRole('button', { name: 'Deny access' }).click();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveAttribute('href', 'https://advisor.example/callback?error=access_denied');
});

test('manual ad update cooldown prevents immediate duplicate requests', async ({ page }) => {
  let requests = 0;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`POST ${sync}/META/sync`]: () => {
      requests++;
      return { json: { provider: 'META', status: 'COOLDOWN', reconciliationId: 'sync-meta', retryAt: '2099-01-01T00:00:00Z' } };
    },
  });
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByRole('button', { name: 'Updated recently', exact: true })).toBeDisabled({ timeout: 15_000 });
  expect(requests).toBe(1);
});

test('TikTok launch flag controls merchant setup choices and manual updates', async ({ page }) => {
  const enabled = process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== 'false';
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${destinations}`]: {
      json: {
        items: [{ id, provider: 'TIKTOK', externalId: 'legacy-tiktok', displayName: 'TikTok store tracking', status: 'ACTIVE', configJson: {} }],
      },
    },
    [`GET ${sync}`]: { json: { providers: [{ ...state, provider: 'TIKTOK' }] } },
  });
  await page.goto('/app/integrations');
  await expect(page.getByRole('heading', { name: 'Send confirmed Shopify purchases back to your ad channels' })).toBeVisible();
  await expect(page.getByLabel('Ad channel for purchase sharing').locator('option[value="TIKTOK"]')).toHaveCount(enabled ? 1 : 0);
  await expect(page.getByRole('button', { name: 'Update now', exact: true })).toHaveCount(enabled ? 1 : 0);
  await expect(page.getByRole('button', { name: 'Turn off', exact: true })).toBeVisible();
});


for (const authorizationUrl of ['javascript:alert(1)', 'http://www.facebook.com/oauth', 'https://username:password@www.facebook.com/oauth']) {
  test(`Meta purchase permission rejects unsafe authorization URL: ${authorizationUrl}`, async ({ page }) => {
    await installSignedInApiMock(page, {
      ...emptyConnections,
      [`GET ${setupOptions}`]: { json: { ...metaSetup, ready: false, needsPermission: true } },
      [`POST ${metaPermission}`]: { json: { authorizationUrl } },
    });
    await page.goto('/app/integrations');
    const panel = page.getByRole('region', { name: 'Purchase sharing', exact: true });
    await panel.getByRole('button', { name: 'Continue with Meta' }).click();
    await expect(panel.getByText('Provider authorization URL is invalid.')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Continue with Meta' })).toBeEnabled();
    await expect(page).toHaveURL(/\/app\/integrations$/);
    await expect.poll(() => page.context().pages().length).toBe(1);
  });
}
test('Meta purchase permission recovers when a browser blocks the authorization popup', async ({ page }) => {
  let permissionRequests = 0;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${setupOptions}`]: { json: { ...metaSetup, ready: false, needsPermission: true } },
    [`POST ${metaPermission}`]: () => { permissionRequests++; return { json: { authorizationUrl: 'https://www.facebook.com/oauth' } }; },
  });
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'Purchase sharing', exact: true });
  await panel.getByRole('button', { name: 'Continue with Meta' }).click();
  await expect(panel.getByText('Allow popups to connect this advertising provider.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Continue with Meta' })).toBeEnabled();
  expect(permissionRequests).toBe(0);
});
test('a successful ad-data status retry clears a failed manual-update error', async ({ page }) => {
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`POST ${sync}/META/sync`]: { status: 503, json: { message: 'Provider temporarily unavailable', code: 'TEST_PROVIDER_UNAVAILABLE' } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'Ad data updates', exact: true });
  await panel.getByRole('button', { name: 'Update now' }).click();
  await expect(panel.getByText('Provider temporarily unavailable', { exact: false })).toBeVisible();
  await panel.getByRole('button', { name: 'Try again' }).click();
  await expect(panel.getByText('We couldn’t check ad data updates.')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Update now' })).toBeEnabled();
});

for (const mode of ['ready', 'permission', 'empty'] as const) {
  test(`Google managed purchase sharing handles ${mode} without exposing credentials`, async ({ page }) => {
    let input: unknown;
    await installSignedInApiMock(page, {
      ...emptyConnections,
      [`GET ${setupOptions}`]: request => ({ json: {
        ...metaSetup, provider: new URL(request.url()).searchParams.get('provider'),
        ready: mode === 'ready', needsPermission: mode === 'permission',
        options: mode === 'ready' ? [{ id: '1234567890:55', name: 'Confirmed orders', accountName: 'Store Google Ads', adAccountId: '1234567890', lastActivityAt: null }] : [],
      } }),
      [`POST ${managedDestinations}`]: request => {
        input = request.postDataJSON();
        return { json: { id: 'google-destination', provider: 'GOOGLE_ADS', externalId: '55', displayName: 'Confirmed orders', status: 'ACTIVE', configJson: { authSource: 'GOOGLE_ADS_CONNECTION' } } };
      },
    });
    await page.goto('/app/integrations');
    await page.getByLabel('Ad channel for purchase sharing').selectOption('GOOGLE_ADS');
    if (mode === 'ready') {
      const choice = page.getByLabel('Google Ads purchase destination');
      await expect(choice).toHaveValue('1234567890:55');
      await choice.focus(); await expect(choice).toBeFocused();
      await page.getByRole('button', { name: 'Turn on purchase sharing' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Google Ads purchase sharing is on' })).toBeVisible();
      expect(input).toEqual({ provider: 'GOOGLE_ADS', optionId: '1234567890:55' });
    } else if (mode === 'permission') {
      await expect(page.getByRole('button', { name: 'Continue with Google Ads' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Turn on purchase sharing' })).toHaveCount(0);
    } else {
      await expect(page.getByText(/Website tags and manager-owned actions are not eligible/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Review selected Google Ads account' })).toHaveAttribute('href', '/app/integrations#google-ads');
      await expect(page.getByRole('button', { name: 'Turn on purchase sharing' })).toHaveCount(0);
    }
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(page.getByLabel('Conversion action ID')).toHaveCount(0);
    expect(await page.content()).not.toContain('accessToken');
  });
}

test('TikTok never presents an unsupported permission action even when setup flags disagree', async ({ page }) => {
  test.skip(process.env.NEXT_PUBLIC_ENABLE_TIKTOK === 'false', 'TikTok launch feature disabled');
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${setupOptions}`]: { json: { ...metaSetup, provider: 'TIKTOK', ready: false, needsPermission: true } },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Ad channel for purchase sharing').selectOption('TIKTOK');
  await expect(page.getByText('Purchase sharing for TikTok is waiting for channel approval.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with TikTok' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue with Meta' })).toHaveCount(0);
});


test('approved TikTok purchase sharing selects an advertiser-owned destination without credentials', async ({ page }) => {
  test.skip(process.env.NEXT_PUBLIC_ENABLE_TIKTOK === 'false', 'TikTok disabled');
  let input: unknown;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`GET ${setupOptions}`]: { json: { ...metaSetup, provider: 'TIKTOK', options: [{
      id: 'advertiser:pixel-code', name: 'Store purchases', accountName: 'Store TikTok',
      adAccountId: 'advertiser', lastActivityAt: null,
    }] } },
    [`POST ${managedDestinations}`]: request => {
      input = request.postDataJSON();
      return { json: { id: 'tik-destination', provider: 'TIKTOK', externalId: 'pixel-code', displayName: 'Store purchases', status: 'ACTIVE', configJson: { authSource: 'TIKTOK_CONNECTION' } } };
    },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Ad channel for purchase sharing').selectOption('TIKTOK');
  await expect(page.getByLabel('TikTok purchase destination')).toHaveValue('advertiser:pixel-code');
  await page.getByRole('button', { name: 'Turn on purchase sharing' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'TikTok purchase sharing is on' })).toBeVisible();
  expect(input).toEqual({ provider: 'TIKTOK', optionId: 'advertiser:pixel-code' });
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});
