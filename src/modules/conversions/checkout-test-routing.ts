import type { AdProvider, Destination, PurchaseRouting, PurchaseTestResult } from './conversions.api';

export const checkoutProviders: AdProvider[] = ['META', 'TIKTOK', 'GOOGLE_ADS'];
export type TestCodes = Record<AdProvider, string>;
export type CheckoutChannelResult = {
  provider: AdProvider;
  destinationId?: string;
  result?: PurchaseTestResult;
  message?: string;
  error?: string;
  pollingError?: string;
};

export function purchaseEventTimeLabel(value?: string | null): string | null {
  if (!value) return null;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) ? time.toLocaleString(undefined, { timeZoneName: 'short' }) : null;
}

export function checkoutMatchingSummary(result: PurchaseTestResult): string {
  if (result.reasonCode === 'TEST_ONLY_MATCH_IDENTIFIER')
    return 'A diagnostic identifier was used. Real customer matching was not checked.';
  if (!result.matchCoverage) return 'Matching signal details are not available for this attempt.';
  const labels: Record<string, string> = {
    clickId: 'click identifier', browserId: 'browser identifier', email: 'hashed email',
    phone: 'hashed phone', externalId: 'customer identifier', ip: 'IP address', userAgent: 'user agent',
  };
  const included = Object.entries(labels).filter(([key]) => result.matchCoverage?.[key] === true).map(([, label]) => label);
  return included.length ? `Matching signals prepared: ${included.join(', ')}. Platform matching and ad attribution still need verification.`
    : 'No supported matching signals were recorded for this attempt.';
}

// A receipt belongs to the destination/configuration tested, not just its provider.
// Sorting avoids resetting the form when the same API items arrive in a new order.
export function trackingSetupKey(storeId: string, destinations: Destination[]): string {
  return JSON.stringify([storeId, destinations.filter(item => item.status === 'ACTIVE')
    .map(item => [item.id, item.provider, item.externalId, item.configJson?.customerId,
      item.configJson?.loginCustomerId, item.configJson?.googleConsentMode,
      item.configJson?.authSource, item.configJson?.adAccountId])
    .sort((left, right) => String(left[0]).localeCompare(String(right[0])))]);
}

export const routingExplanations: Record<string, string> = {
  NO_PAID_TOUCH: 'No eligible paid touch for this channel.',
  AMBIGUOUS_TOUCH: 'The recorded source signals conflict. Metrico will not guess which channel should receive this purchase.',
  EVIDENCE_LIMIT_REACHED: 'This journey exceeds the evidence limit. Automatic routing is withheld rather than using incomplete history.',
  CHECKOUT_EVIDENCE_UNAVAILABLE: 'A permitted checkout relationship is not available. Accept advertising consent, complete checkout and wait for synchronization.',
  DESTINATION_DISABLED: 'A paid touch exists, but sharing is not enabled for this channel.',
  ORDER_TOO_OLD: 'This purchase is outside the seven-day delivery window.',
  ORDER_CANCELLED: 'Cancelled orders are not sent.',
};

// Re-read routing and destinations before calling this function. The existing test
// endpoint still enforces development-store, test-order, consent and plan checks.
export async function runTouchedCheckoutTests(input: {
  routing: PurchaseRouting;
  destinations: Destination[];
  codes: TestCodes;
  enabledProviders: AdProvider[];
  queue: (destinationId: string, testCode?: string) => Promise<PurchaseTestResult>;
}): Promise<CheckoutChannelResult[]> {
  if (!input.routing.order.isTest) throw new Error('Select a Shopify test-payment order.');
  const jobs = checkoutProviders.flatMap(provider => {
    const channel = input.routing.channels.find(item => item.provider === provider);
    const skip = (message: string) => [Promise.resolve({ provider, message } as CheckoutChannelResult)];
    if (!input.enabledProviders.includes(provider)) return skip('Testing is not available for this channel in this release.');
    if (input.routing.routing.ambiguousTouches > 0 || input.routing.routing.reason === 'AMBIGUOUS_TOUCH') {
      return skip(routingExplanations.AMBIGUOUS_TOUCH);
    }
    if (!channel?.sourceEligible || !input.routing.routing.eligibleProviders.includes(provider)) {
      return skip(routingExplanations[channel?.decision ?? input.routing.routing.reason] ?? 'No eligible paid touch for this channel.');
    }
    if (!channel.enabled || channel.decision !== 'SOURCE_ELIGIBLE') {
      return skip(routingExplanations[channel.decision] ?? 'This channel is not eligible for this checkout test.');
    }
    const destinations = input.destinations.filter(item => item.provider === provider && item.status === 'ACTIVE');
    if (!destinations.length) return skip(routingExplanations.DESTINATION_DISABLED);
    const code = input.codes[provider].trim();
    if (provider !== 'GOOGLE_ADS' && !code) return skip(`Enter the ${provider === 'META' ? 'Meta' : 'TikTok'} test code before testing this channel.`);
    return destinations.map(async destination => {
      try {
        const result = await input.queue(destination.id, provider === 'GOOGLE_ADS' ? undefined : code);
        return { provider, destinationId: destination.id, result };
      } catch (error) {
        return { provider, destinationId: destination.id, error: error instanceof Error ? error.message : 'Checkout test could not start.' };
      }
    });
  });
  // One failed channel must not hide a successful test on another channel.
  return Promise.all(jobs);
}

// A retry reuses the delivery row but replaces its provider event ID. Never let a
// poll from another tab/attempt certify the checkout attempt shown in this panel.
export function reconcileCheckoutTestResult(
  item: CheckoutChannelResult,
  result: PurchaseTestResult,
): CheckoutChannelResult {
  const previous = item.result;
  if (!previous || previous.id !== result.id || previous.eventKey !== result.eventKey ||
      item.provider !== result.provider) {
    return {
      ...item,
      result: undefined,
      pollingError: undefined,
      error: 'This checkout test was replaced by another attempt. Run the checkout test again to obtain a current receipt.',
    };
  }
  return { ...item, result, pollingError: undefined };
}
