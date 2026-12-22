"use client";

import { plainMessage } from "@/shared/lib/plain-message";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getConversionDestinations,
  getPurchaseRouting,
  getPurchaseTestOrders,
  getPurchaseTestResult,
  queuePurchaseTest,
  providerNames,
  type AdProvider,
  type Destination,
  type PurchaseTestOrder,
  type PurchaseTestResult,
} from "./conversions.api";
import {
  checkoutMatchingSummary,
  purchaseEventTimeLabel,
  reconcileCheckoutTestResult,
  runTouchedCheckoutTests,
  type CheckoutChannelResult,
  type TestCodes,
} from "./checkout-test-routing";
import { PurchaseRoutingPreview } from "./PurchaseRoutingPreview";
import { StatePanel } from "@/shared/components/ui/StatePanel";

const isPending = (result?: PurchaseTestResult) =>
  Boolean(result && ["PENDING", "PROCESSING", "RETRY"].includes(result.status));

export function PurchaseCheckoutTest({
  storeId,
  destinations,
  codes,
  enabledProviders,
}: {
  storeId: string;
  destinations: Destination[];
  codes: TestCodes;
  enabledProviders: AdProvider[];
}) {
  const [orders, setOrders] = useState<PurchaseTestOrder[] | null>(null);
  const [orderId, setOrderId] = useState("");
  const [results, setResults] = useState<CheckoutChannelResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actionLock = useRef(false);
  const polling = useRef(false);
  const epoch = useRef(0);
  const pending = results.some((item) => isPending(item.result));
  const selectedOrder = orders?.find((order) => order.id === orderId);
  const selectedPurchaseTime = purchaseEventTimeLabel(
    selectedOrder?.purchaseEventAt ?? selectedOrder?.shopifyCreatedAt,
  );
  const canTest = destinations.some(
    (item) =>
      item.status === "ACTIVE" &&
      enabledProviders.includes(item.provider) &&
      (item.provider === "GOOGLE_ADS" || codes[item.provider].trim()),
  );
  useEffect(
    () => () => {
      epoch.current += 1;
    },
    [],
  );

  const refreshStatus = useCallback(
    async (manual = false) => {
      const targets = results.filter(
        (item) => isPending(item.result) && (manual || !item.pollingError),
      );
      if (!targets.length || polling.current) return;
      polling.current = true;
      const requestEpoch = epoch.current;
      try {
        const updates = await Promise.all(
          targets.map(async (item) => {
            try {
              return {
                id: item.result!.id,
                result: await getPurchaseTestResult(storeId, item.result!.id),
                pollingError: undefined,
              };
            } catch (error) {
              return {
                id: item.result!.id,
                pollingError:
                  error instanceof Error
                    ? error.message
                    : "Test status could not be checked.",
              };
            }
          }),
        );
        if (epoch.current === requestEpoch)
          setResults((current) =>
            current.map((item) => {
              const update = updates.find(
                (value) => value.id === item.result?.id,
              );
              return update?.result
                ? reconcileCheckoutTestResult(item, update.result)
                : update
                  ? { ...item, pollingError: update.pollingError }
                  : item;
            }),
          );
      } finally {
        polling.current = false;
      }
    },
    [results, storeId],
  );

  useEffect(() => {
    if (!results.some((item) => isPending(item.result) && !item.pollingError))
      return;
    const timer = setTimeout(() => {
      void refreshStatus();
    }, 5000);
    return () => clearTimeout(timer);
  }, [results, refreshStatus]);

  async function loadOrders() {
    if (actionLock.current || pending) return;
    actionLock.current = true;
    setBusy(true);
    setError(null);
    const requestEpoch = ++epoch.current;
    try {
      const value = await getPurchaseTestOrders(storeId);
      if (epoch.current !== requestEpoch) return;
      setOrders(value.orders);
      setOrderId(value.orders[0]?.id ?? "");
      setResults([]);
    } catch (error) {
      if (epoch.current === requestEpoch)
        setError(
          error instanceof Error
            ? error.message
            : "Test orders could not be loaded.",
        );
    } finally {
      actionLock.current = false;
      if (epoch.current === requestEpoch) setBusy(false);
    }
  }
  async function run() {
    if (!orderId || actionLock.current || pending || !canTest) return;
    actionLock.current = true;
    setBusy(true);
    setError(null);
    setResults([]);
    const requestEpoch = ++epoch.current;
    try {
      // Never reuse a preview or destination list from an earlier order or setup.
      const [routing, currentDestinations] = await Promise.all([
        getPurchaseRouting(storeId, orderId),
        getConversionDestinations(storeId),
      ]);
      if (epoch.current !== requestEpoch) return;
      const value = await runTouchedCheckoutTests({
        routing,
        destinations: currentDestinations.items,
        codes,
        enabledProviders,
        queue: (destinationId, code) =>
          queuePurchaseTest(storeId, destinationId, orderId, code),
      });
      if (epoch.current === requestEpoch)
        setResults(
          value.filter((item) => enabledProviders.includes(item.provider)),
        );
    } catch (error) {
      if (epoch.current === requestEpoch)
        setError(
          error instanceof Error
            ? error.message
            : "Checkout test could not start.",
        );
    } finally {
      actionLock.current = false;
      if (epoch.current === requestEpoch) setBusy(false);
    }
  }

  return (
    <section className="mt-5">
      <h3 className="cursor-pointer font-medium">
        Test a complete checkout · Development stores
      </h3>
      <div className="mt-3" aria-label="Development-store checkout test">
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            Use your Shopify development store with test payments enabled.
          </li>
          <li>
            Accept advertising consent on your storefront, complete a Shopify
            test-payment checkout, wait for synchronization, then load the order
            below.
          </li>
          <li>
            Check A shows retained paid touches. One checkout-test button checks
            every eligible touched channel with sharing enabled and the required
            test code.
          </li>
        </ol>
        <section className="mt-3">
          <h3 className="cursor-pointer">
            No campaign? Test source recognition with a tagged visit
          </h3>
          <p className="mt-2">
            Add one of these query strings to your storefront URL before
            browsing and completing a new checkout. Close all incognito windows
            before each independent channel test.
          </p>
          {(["tiktok"] as const)
            .filter(() => enabledProviders.includes("TIKTOK"))
            .map((source) => (
              <code key={source} className="block break-all mt-2">
                ?utm_source={source}
                &amp;utm_medium=paid_social&amp;utm_campaign=metrico-routing-test
              </code>
            ))}
          <p className="merchant-muted mt-2">
            These labels check source recognition; they do not simulate a real
            ad click or supply a platform click identifier.
          </p>
        </section>
        <p className="merchant-muted mt-2">
          TikTok uses a Test Events code. If permitted matching evidence is
          missing, the provider receives an isolated synthetic test identifier.
          The checkout value and items still come from Shopify. These tests do
          not count as live conversions or prove ad attribution.
        </p>
        <p className="merchant-muted mt-2">
          Each completed test rerun uses a new event ID and can appear as
          another entry in Test Events. Live purchase retries keep the same
          event ID. Retesting an order preserves its original purchase time.
        </p>
        <button
          className="secondary-button mt-3"
          disabled={busy || pending}
          onClick={() => void loadOrders()}
        >
          Load test orders
        </button>
        {orders ? (
          orders.length ? (
            <label className="merchant-field mt-3">
              <span>Test-payment order</span>
              <select
                value={orderId}
                onChange={(event) => {
                  epoch.current += 1;
                  setOrderId(event.target.value);
                  setResults([]);
                  setError(null);
                }}
                disabled={busy || pending}
              >
                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.name} · {order.currentTotalAmount}{" "}
                    {order.currencyCode} ·{" "}
                    {purchaseEventTimeLabel(
                      order.purchaseEventAt ?? order.shopifyCreatedAt,
                    ) ?? "Time unavailable"}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="merchant-muted mt-3">
              No recent test orders are synchronized. Complete a test checkout,
              wait for Shopify synchronization, then load again.
            </p>
          )
        ) : null}
        {selectedPurchaseTime ? (
          <p className="merchant-muted mt-2">
            Selected purchase time: <strong>{selectedPurchaseTime}</strong>.
            Select the exact order you just placed before testing.
          </p>
        ) : null}
        {orders?.length && orderId ? (
          <PurchaseRoutingPreview
            key={orderId}
            storeId={storeId}
            orderId={orderId}
            enabledProviders={enabledProviders}
          />
        ) : null}
        {orders?.length ? (
          <>
            <p className="merchant-muted mt-3">
              Check B · Test every eligible touched channel. The source check is
              refreshed before testing. Channels without a paid touch, enabled
              sharing or a required test code are skipped. TikTok acceptance
              needs confirmation of a Server Purchase in Events Manager → Test
              Events; a test-only identifier does not validate real customer
              matching or attribution.
            </p>
            <button
              className="secondary-button mt-3"
              disabled={busy || pending || !orderId || !canTest}
              onClick={() => void run()}
            >
              {busy ? "Starting…" : "Run checkout test"}
            </button>
            {!canTest ? (
              <p className="merchant-muted mt-2">
                Enable purchase sharing and enter the TikTok Test Events code.
              </p>
            ) : null}
          </>
        ) : null}
        {error ? (
          <StatePanel
            tone="error"
            title="Checkout test needs attention."
            description={error}
          />
        ) : null}
        {results.length ? (
          <section
            className="mt-3 space-y-3"
            aria-label="Checkout test results"
          >
            {results.map((item) => {
              const result = item.result;
              const name = providerNames[item.provider];
              const validationOnly =
                item.provider === "GOOGLE_ADS" || result?.googleValidationOnly;
              const title = !result
                ? item.error
                  ? `${name}: checkout test needs attention.`
                  : `${name}: not tested.`
                : isPending(result)
                  ? `${name}: checkout test queued or retrying.`
                  : validationOnly
                    ? result.reasonCode === "VALIDATION_WARNINGS"
                      ? "Google returned validation warnings."
                      : result.reasonCode === "VALIDATION_PASSED" ||
                          result.status === "DELIVERED"
                        ? "Google purchase validation passed. No conversion was uploaded."
                        : "Google purchase validation needs attention."
                    : result.status === "DELIVERED"
                      ? `${name}: channel accepted the checkout test.`
                      : `${name}: checkout test needs attention.`;
              return (
                <div
                  key={item.destinationId ?? item.provider}
                  role="status"
                  aria-label={`${name} checkout result`}
                  className="merchant-inline-notice"
                >
                  <strong>{title}</strong>
                  <p>
                    {item.error ??
                      item.message ??
                      plainMessage(result?.lastError, validationOnly
                        ? "No conversion was uploaded. This checks the purchase request, not live delivery or attribution."
                        : result?.status === "DELIVERED"
                          ? "Confirm the matching server Purchase in the channel’s Test Events screen. Acceptance is not proof of ad attribution."
                          : "This test does not count as a live purchase delivery.")}
                  </p>
                  {item.pollingError ? <p>{item.pollingError}</p> : null}
                  {result?.status === "DELIVERED" && !validationOnly ? (
                    <p>{checkoutMatchingSummary(result)}</p>
                  ) : null}
                  {result ? (
                    <section className="mt-2">
                      <h3 className="cursor-pointer">
                        {name} checkout test reference
                      </h3>
                      <p className="break-all">Internal test: {result.id}</p>
                      <p className="break-all">
                        Provider event ID: {result.eventKey}
                      </p>
                      {result.shopifyOrderId ? (
                        <p className="break-all">
                          Shopify order: {result.shopifyOrderId}
                        </p>
                      ) : null}
                      {result.value != null && result.currencyCode ? (
                        <p>
                          Purchase value: {result.value} {result.currencyCode}
                        </p>
                      ) : null}
                      {purchaseEventTimeLabel(result.eventAt) ? (
                        <p>
                          Purchase time sent:{" "}
                          {purchaseEventTimeLabel(result.eventAt)}{" "}
                          <span className="block">UTC: {result.eventAt}</span>
                        </p>
                      ) : null}
                      {purchaseEventTimeLabel(result.deliveredAt) ? (
                        <p>
                          Accepted at:{" "}
                          {purchaseEventTimeLabel(result.deliveredAt)}
                        </p>
                      ) : null}
                      {result.providerRequestId ? (
                        <p className="break-all">{result.providerRequestId}</p>
                      ) : null}
                    </section>
                  ) : null}
                </div>
              );
            })}
            {results.some(
              (item) => item.pollingError && isPending(item.result),
            ) ? (
              <button
                className="secondary-button mt-2"
                onClick={() => void refreshStatus(true)}
              >
                Check test status again
              </button>
            ) : null}
          </section>
        ) : null}
      </div>
    </section>
  );
}
