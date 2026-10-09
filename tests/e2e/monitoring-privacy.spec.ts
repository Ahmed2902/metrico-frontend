import { test, expect } from '@playwright/test';
import { sanitizeMonitoringEvent } from '../../src/shared/lib/monitoring-privacy';

test('Sentry reports retain code locations without merchant data or credentials', () => {
  const safe = sanitizeMonitoringEvent({
    request: { url: 'https://app.test/app?token=SECRET', headers: { cookie: 'SECRET' } },
    user: { email: 'buyer@example.test' }, extra: { payload: 'SECRET' },
    breadcrumbs: [{ message: 'SECRET' }], message: 'SECRET',
    exception: { values: [{ type: 'TypeError', value: 'SECRET', stacktrace: {
      frames: [{ filename: 'https://app.test/_next/static/chunks/app.js?token=SECRET',
        function: 'render', lineno: 12, colno: 3, vars: { payload: 'SECRET' } }],
    } }] },
  });
  expect(JSON.stringify(safe)).not.toContain('SECRET');
  expect(JSON.stringify(safe)).not.toContain('buyer@example.test');
  expect(safe?.exception?.values?.[0]?.stacktrace?.frames?.[0]?.filename).toBe('app.js');
  expect(sanitizeMonitoringEvent({ type: 'transaction' })).toBeNull();
});
