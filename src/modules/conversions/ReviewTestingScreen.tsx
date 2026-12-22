"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useDemoData } from "@/modules/demo/DemoDataContext";
import {
  syncShopifyStore,
  waitForShopifySync,
} from "@/modules/shopify/shopify.api";
import {
  WorkspacePage,
  ReportPanel,
  ReportGrid,
} from "@/shared/components/merchant/Workspace";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney } from "@/shared/lib/format";
import { errorMessage } from "@/shared/lib/error-message";
import { plainMessage } from "@/shared/lib/plain-message";
import { trackingSetupKey } from "./checkout-test-routing";
import {
  getConversionDestinations,
  getPurchaseTestOrders,
  getPurchaseTestResult,
  queuePurchaseTest,
  type PurchaseTestResult,
} from "./conversions.api";
import s from "./testing.module.css";

const pending = (result: PurchaseTestResult | null) =>
  Boolean(result && ["PENDING", "PROCESSING", "RETRY"].includes(result.status));
const readable = (error: unknown) =>
  errorMessage(error).replace(/\s*\([A-Z0-9_]+\)\s*$/, "");
export function ReviewTestingScreen() {
  const { store } = useSession();
  const { mode } = useDemoData();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  return (
    <WorkspacePage
      title="Test your setup"
      description="Send a Shopify test-order purchase to TikTok Test Events."
    >
      {!store ? (
        <StatePanel title="Connect a Shopify store before testing." />
      ) : !canManage ? (
        <StatePanel title="Testing is available to store owners and admins." />
      ) : mode === "demo" ? (
        <StatePanel
          title="Switch to Live Data to run a test."
          description="Demo data is read-only. Test purchases use your Shopify development store."
        />
      ) : (
        <TestingWorkspace
          key={store.id}
          storeId={store.id}
          shop={store.myshopifyDomain}
        />
      )}
    </WorkspacePage>
  );
}
function TestingWorkspace({
  storeId,
  shop,
}: {
  storeId: string;
  shop: string;
}) {
  const orders = useApiResource(`review-test-orders:${storeId}`, () =>
    getPurchaseTestOrders(storeId),
  );
  const destinations = useApiResource(
    `review-test-destinations:${storeId}`,
    () => getConversionDestinations(storeId),
  );
  const [orderId, setOrderId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    context: string;
    result: PurchaseTestResult;
    startedAt: number;
  } | null>(null);
  const epoch = useRef(0);
  const lock = useRef(false);
  const pollLock = useRef(false);
  const active =
    destinations.data?.items.filter(
      (item) => item.provider === "TIKTOK" && item.status === "ACTIVE",
    ) ?? [];
  const destination =
    active.find((item) => item.id === destinationId) ?? active[0];
  const selected =
    orders.data?.orders.find((item) => item.id === orderId) ??
    orders.data?.orders[0];
  const setupKey = trackingSetupKey(storeId, active);
  const context = JSON.stringify([
    setupKey,
    selected?.id,
    destination?.id,
    code.trim(),
  ]);
  const current = receipt?.context === context ? receipt.result : null;
  const queued = pending(current);
  const waiting = busy || queued || syncing;
  const expired = receipt != null && Date.now() - receipt.startedAt >= 120000;
  const storefront = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)
    ? `https://${shop}/?utm_source=tiktok&utm_medium=paid_social&utm_campaign=metrico-review-test`
    : null;
  useEffect(
    () => () => {
      epoch.current++;
    },
    [],
  );
  function changeSelection(change: () => void) {
    epoch.current++;
    change();
    setReceipt(null);
    setError(null);
    setPollError(null);
  }
  async function sync() {
    if (lock.current || queued) return;
    lock.current = true;
    setSyncing(true);
    setError(null);
    setNotice(null);
    const version = ++epoch.current;
    try {
      const result = await waitForShopifySync(
        storeId,
        await syncShopifyStore(storeId),
      );
      if (version !== epoch.current) return;
      await orders.reload();
      if (version !== epoch.current) return;
      setNotice(
        result.status.toUpperCase() === "SUCCEEDED"
          ? "Shopify sync finished."
          : "Shopify sync finished with some errors. Review the imported test orders or retry the sync.",
      );
    } catch (error) {
      if (version === epoch.current) setError(readable(error));
    } finally {
      lock.current = false;
      if (version === epoch.current) setSyncing(false);
    }
  }
  async function run() {
    if (lock.current || queued || !destination || !selected || !code.trim())
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setReceipt(null);
    setPollError(null);
    const version = ++epoch.current;
    try {
      // Recheck setup immediately before this explicit, isolated test mutation.
      const latest = await getConversionDestinations(storeId);
      if (version !== epoch.current) return;
      const fresh = latest.items.find(
        (item) =>
          item.id === destination.id &&
          item.provider === "TIKTOK" &&
          item.status === "ACTIVE",
      );
      if (
        !fresh ||
        trackingSetupKey(
          storeId,
          latest.items.filter(
            (item) => item.provider === "TIKTOK" && item.status === "ACTIVE",
          ),
        ) !== setupKey
      ) {
        await destinations.reload();
        throw new Error(
          "TikTok setup changed. Check the selected pixel, then try again.",
        );
      }
      const result = await queuePurchaseTest(
        storeId,
        fresh.id,
        selected.id,
        code.trim(),
      );
      if (version !== epoch.current) return;
      if (result.provider !== "TIKTOK" || result.testOnly !== true)
        throw new Error(
          "The server did not return a TikTok test receipt. No success was recorded.",
        );
      setReceipt({ context, result, startedAt: Date.now() });
    } catch (error) {
      if (version === epoch.current) setError(readable(error));
    } finally {
      lock.current = false;
      if (version === epoch.current) setBusy(false);
    }
  }
  async function check() {
    if (!current || !receipt || pollLock.current) return;
    pollLock.current = true;
    setChecking(true);
    setPollError(null);
    const version = epoch.current;
    try {
      const result = await getPurchaseTestResult(storeId, current.id);
      if (version !== epoch.current) return;
      if (
        result.id !== current.id ||
        result.eventKey !== current.eventKey ||
        result.provider !== "TIKTOK" ||
        result.testOnly !== true
      ) {
        setReceipt(null);
        throw new Error(
          "This test was replaced by another attempt. Send a new test purchase.",
        );
      }
      setReceipt({ ...receipt, result });
    } catch (error) {
      if (version === epoch.current) setPollError(readable(error));
    } finally {
      pollLock.current = false;
      if (version === epoch.current) setChecking(false);
    }
  }
  useEffect(() => {
    if (!queued || pollError || expired || checking) return;
    const timer = window.setTimeout(() => void check(), 5000);
    return () => window.clearTimeout(timer);
    // check reads the exact receipt/context from this render; changes cancel the scheduled read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt, context, queued, pollError, expired, checking]);
  const money =
    selected?.currentTotalAmount != null
      ? formatMoney(Number(selected.currentTotalAmount), selected.currencyCode)
      : "—";
  return (
    <>
      <ol className={s.steps} aria-label="Testing steps">
        <li>
          <b>1</b>
          <div>
            <strong>Place a test order</strong>
            <span>
              Use Shopify test payments and accept advertising consent.
            </span>
          </div>
        </li>
        <li>
          <b>2</b>
          <div>
            <strong>Sync and select it</strong>
            <span>Only recent, uncancelled test orders appear below.</span>
          </div>
        </li>
        <li>
          <b>3</b>
          <div>
            <strong>Check TikTok CAPI</strong>
            <span>Enter your TikTok Test Events code and send a Purchase.</span>
          </div>
        </li>
      </ol>
      <ReportGrid className={s.grid}>
        <ReportPanel
          title="Test orders"
          description="Shopify development-store orders from the last 7 days."
          action={
            <button
              className="secondary-button"
              disabled={waiting}
              onClick={() => void sync()}
            >
              {syncing ? "Syncing…" : "Sync Shopify"}
            </button>
          }
        >
          <div className={s.body}>
            {storefront ? (
              <a
                className="text-action"
                href={storefront}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open test storefront ↗
              </a>
            ) : null}
            {notice ? (
              <p className={s.notice} role="status">
                {notice}
              </p>
            ) : null}
            {orders.error ? (
              <StatePanel
                tone="error"
                title="Test orders could not be loaded."
                description={orders.error}
                action={
                  <button
                    className="secondary-button"
                    onClick={() => void orders.reload()}
                  >
                    Retry orders
                  </button>
                }
              />
            ) : orders.loading && !orders.data ? (
              <p role="status">Loading test orders…</p>
            ) : !orders.data?.orders.length ? (
              <div className={s.empty}>
                <strong>No test orders yet</strong>
                <p>
                  Complete a test-payment checkout, then select Sync Shopify. A
                  storefront visit alone does not create an order.
                </p>
              </div>
            ) : (
              <div
                className={s.orderList}
                role="radiogroup"
                aria-label="Test order"
              >
                {orders.data.orders.map((order) => (
                  <label
                    key={order.id}
                    className={s.order}
                    data-selected={selected?.id === order.id}
                  >
                    <input
                      type="radio"
                      name="test-order"
                      value={order.id}
                      checked={selected?.id === order.id}
                      disabled={waiting}
                      onChange={() =>
                        changeSelection(() => setOrderId(order.id))
                      }
                    />
                    <span>
                      <strong>{order.name}</strong>
                      <small>
                        {new Date(
                          order.purchaseEventAt ?? order.shopifyCreatedAt,
                        ).toLocaleString()}
                      </small>
                    </span>
                    <b>
                      {order.currentTotalAmount == null
                        ? "—"
                        : formatMoney(
                            Number(order.currentTotalAmount),
                            order.currencyCode,
                          )}
                    </b>
                  </label>
                ))}
              </div>
            )}
            <button
              className="secondary-button"
              disabled={waiting || orders.loading}
              onClick={() => {
                setNotice(null);
                void orders.reload();
              }}
            >
              Reload test orders
            </button>
          </div>
        </ReportPanel>
        <ReportPanel
          title="TikTok CAPI"
          description="A server-side Purchase sent to TikTok Test Events."
        >
          <div className={s.body}>
            <div className={s.orderSummary}>
              <span>Selected order</span>
              <strong>{selected?.name ?? "Choose a test order"}</strong>
              <b>{selected ? money : "—"}</b>
            </div>
            {destinations.error ? (
              <StatePanel
                tone="error"
                title="TikTok setup could not be loaded."
                description={destinations.error}
                action={
                  <button
                    className="secondary-button"
                    onClick={() => void destinations.reload()}
                  >
                    Retry TikTok setup
                  </button>
                }
              />
            ) : destinations.loading && !destinations.data ? (
              <p role="status">Loading TikTok setup…</p>
            ) : !active.length ? (
              <p className={s.notice}>
                Select a TikTok pixel in{" "}
                <Link href="/app/integrations">Connections</Link> before sending
                a test.
              </p>
            ) : (
              <label className={s.field}>
                TikTok pixel
                <select
                  value={destination?.id ?? ""}
                  disabled={waiting}
                  onChange={(event) =>
                    changeSelection(() => setDestinationId(event.target.value))
                  }
                >
                  {active.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.displayName || item.externalId}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={s.field}>
              TikTok test code
              <input
                aria-label="TikTok test code"
                value={code}
                disabled={waiting || !destination}
                onChange={(event) =>
                  changeSelection(() => setCode(event.target.value))
                }
                maxLength={255}
                autoComplete="off"
                placeholder="Paste your Test Events code"
              />
              <small>
                In TikTok Events Manager, open your website pixel → Test Events
                and copy the code.
              </small>
            </label>
            <button
              className="primary-button"
              disabled={waiting || !selected || !destination || !code.trim()}
              onClick={() => void run()}
            >
              {busy
                ? "Starting test…"
                : queued
                  ? "Waiting for TikTok…"
                  : "Send TikTok test purchase"}
            </button>
            <p className={s.caption}>
              Uses test orders only. These tests do not count towards live
              conversions.
            </p>
            {error ? (
              <StatePanel
                tone="error"
                title="Test needs attention."
                description={error}
              />
            ) : null}
            {current ? (
              <section
                className={s.result}
                data-result={
                  current.status === "DELIVERED"
                    ? "success"
                    : queued
                      ? "pending"
                      : "error"
                }
                role="status"
                aria-label="TikTok test result"
              >
                <span>
                  {current.status === "DELIVERED"
                    ? "Accepted"
                    : queued
                      ? "In progress"
                      : "Needs attention"}
                </span>
                <h3>
                  {current.status === "DELIVERED"
                    ? "TikTok accepted the test purchase"
                    : queued
                      ? "Your test purchase is being sent"
                      : "The test purchase was not delivered"}
                </h3>
                <p>
                  {current.status === "DELIVERED"
                    ? "Confirm Purchase in TikTok Events Manager → Test Events. This confirms delivery, not ad attribution."
                    : plainMessage(current.lastError, queued
                        ? "Metrico will check the result automatically."
                        : "Check your test code and connection, then try again.")}
                </p>
                <dl>
                  <div>
                    <dt>Order</dt>
                    <dd>{selected?.name}</dd>
                  </div>
                  <div>
                    <dt>Event</dt>
                    <dd>Purchase</dd>
                  </div>
                  <div>
                    <dt>Amount</dt>
                    <dd>
                      {current.value != null && current.currencyCode
                        ? formatMoney(
                            Number(current.value),
                            current.currencyCode,
                          )
                        : money}
                    </dd>
                  </div>
                </dl>
                <small>
                  Event ID <code>{current.eventKey}</code>
                </small>
              </section>
            ) : null}
            {pollError ? (
              <p className={s.error} role="alert">
                {pollError}
              </p>
            ) : null}
            {current && queued ? (
              <button
                className="secondary-button"
                disabled={checking}
                onClick={() => void check()}
              >
                {checking ? "Checking…" : "Check test status"}
              </button>
            ) : null}
            {current && queued && expired ? (
              <p className={s.caption}>
                Still processing. Select Check test status to check again.
              </p>
            ) : null}
          </div>
        </ReportPanel>
      </ReportGrid>
    </>
  );
}
