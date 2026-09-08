"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  getShopifyPrivacyDataRequest,
  listShopifyPrivacyDataRequests,
} from "@/modules/shopify/shopify-privacy.api";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatNumber } from "@/shared/lib/format";

export function ShopifyPrivacyPanel() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const requests = useApiResource(
    expanded && storeId && canManage ? `shopify-privacy-requests:${storeId}` : null,
    () => listShopifyPrivacyDataRequests(storeId!),
  );
  const detail = useApiResource(
    expanded && selectedId && storeId && canManage ? `shopify-privacy-request:${storeId}:${selectedId}` : null,
    () => getShopifyPrivacyDataRequest(storeId!, selectedId!),
  );

  if (!store || !canManage) return null;

  function toggleExpanded() {
    const next = !expanded;
    setExpanded(next);
    if (!next) setSelectedId(null);
  }

  return (
    <section className="integration-provider-card">
      <div className="provider-card-top">
        <div className="provider-identity">
          <div className="provider-logo provider-logo-shopify">S</div>
          <div>
            <span>Shopify compliance</span>
            <h2>Privacy request exports</h2>
            <p>Owner/Admin access to completed Shopify customer data-request exports. Export bodies are fetched only when you explicitly open one.</p>
          </div>
        </div>
        <button className="secondary-button" type="button" onClick={toggleExpanded}>
          {expanded ? "Hide requests" : "Review requests"}
        </button>
      </div>

      {!expanded ? null : (
        <>
          {requests.loading ? <div className="surface-loading">Reading privacy requests…</div> : null}
          {requests.error ? (
            <StatePanel
              tone="error"
              title="Shopify privacy requests could not be loaded."
              description={requests.error}
              action={<button className="secondary-button" type="button" onClick={() => void requests.reload()}>Retry</button>}
            />
          ) : null}

          {requests.data && requests.data.requests.length === 0 ? (
            <StatePanel eyebrow="SHOPIFY PRIVACY" title="No customer data requests have been received." description="Completed Shopify customer data requests will appear here after the signed compliance webhook is processed by the backend worker." />
          ) : null}

          {requests.data?.requests.length ? (
            <div className="table-wrap mt-5">
              <table className="v1-analytics-table">
                <thead><tr><th>Completed</th><th>Requested orders</th><th>Request ID</th><th /></tr></thead>
                <tbody>
                  {requests.data.requests.map((request) => (
                    <tr key={request.id}>
                      <td>{formatDateTime(request.completedAt)}</td>
                      <td>{formatNumber(request.requestedOrderIds.length)}</td>
                      <td><code>{request.id}</code></td>
                      <td><button className="secondary-button" type="button" onClick={() => setSelectedId(request.id)}>Open export</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {selectedId && detail.loading ? <div className="surface-loading mt-4">Loading selected export…</div> : null}
          {selectedId && detail.error ? (
            <div className="mt-4">
              <StatePanel tone="error" title="The selected privacy export could not be loaded." description={detail.error} action={<button className="secondary-button" type="button" onClick={() => void detail.reload()}>Retry</button>} />
            </div>
          ) : null}

          {detail.data?.request ? (
            <div className="mt-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-zinc-950 dark:border-white/10 dark:bg-white/[0.035] dark:text-zinc-100">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Selected export</span>
                  <strong className="mt-1 block">{detail.data.request.id}</strong>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{formatNumber(detail.data.request.requestedOrderIds.length)} requested orders · completed {formatDateTime(detail.data.request.completedAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="secondary-button" type="button" onClick={() => downloadExport(detail.data!.request.id, detail.data!.request.exportJson)}>Download JSON</button>
                  <button className="secondary-button" type="button" onClick={() => setSelectedId(null)}>Close</button>
                </div>
              </div>

              <div className="scope-row mt-4">
                <span>Shopify order IDs included</span>
                <div>{detail.data.request.requestedOrderIds.map((id) => <code key={id}>{id}</code>)}</div>
              </div>

              <details className="integration-scope-details mt-4">
                <summary>Inspect retained-data export JSON</summary>
                <pre className="mt-3 max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/90 p-4 text-xs leading-relaxed text-zinc-100">{JSON.stringify(detail.data.request.exportJson, null, 2)}</pre>
              </details>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function downloadExport(requestId: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `stride-shopify-data-request-${requestId}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
