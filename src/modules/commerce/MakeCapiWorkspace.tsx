"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { MakeMetaPanel } from "./MakeMetaPanel";
import "./commerce.css";
type Deliveries = {
  items: Array<{
    id: string;
    eventKey: string;
    eventName: string;
    eventAt: string;
    status: string;
    attempts: number;
    value: string | null;
    currencyCode: string | null;
    deliveredAt: string | null;
    reasonCode: string | null;
    lastError: string | null;
    providerRequestId: string | null;
    shopifyOrderId: string | null;
  }>;
  total: number;
  page: number;
  pageSize: number;
  counts: Array<{ status: string; _count: number }>;
};
export function MakeCapiWorkspace({ testing = false }: { testing?: boolean }) {
  const { store } = useSession();
  return <MakeCapiView key={store?.id ?? "no-store"} testing={testing} />;
}
function MakeCapiView({ testing }: { testing: boolean }) {
  const [page, setPage] = useState(1),
    [status, setStatus] = useState("");
  const { store } = useSession();
  const resource = useStoreResource<Deliveries>(
    testing
      ? null
      : `/automation/make-meta/deliveries?page=${page}${status ? `&status=${status}` : ""}`,
  );
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  return (
    <div className="commerce-workspace">
      <header className="commerce-heading">
        <div>
          <span className="commerce-eyebrow">
            Meta · Conversions API through Make
          </span>
          <h1>
            {testing ? "Meta connection & CAPI testing" : "Meta CAPI events"}
          </h1>
          <p>
            {testing
              ? "Test the merchant-owned connection with a Meta Test Events code before enabling live sharing."
              : "Track consented events from Shopify through your Make scenario to Meta. Delivered means Meta acknowledged the matching event; it does not prove attribution or matching quality."}
          </p>
        </div>
        <Link
          href={testing ? "/app/make-meta/events" : "/app/make-meta/testing"}
        >
          {testing ? "View live delivery ledger →" : "Test or manage sharing →"}
        </Link>
      </header>
      {testing ? (
        <MakeMetaPanel initialOpen />
      ) : (
        <>
          <div className="commerce-controls">
            <label>
              Delivery status
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {[
                  "PENDING",
                  "PROCESSING",
                  "RETRY",
                  "DELIVERED",
                  "DEAD",
                  "SKIPPED",
                ].map((s) => (
                  <option value={s} key={s}>
                    {s.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="secondary-button"
              type="button"
              disabled={resource.loading}
              onClick={() => void resource.reload()}
            >
              Refresh saved deliveries
            </button>
          </div>
          {resource.loading && !resource.data ? (
            <p role="status">Loading delivery history…</p>
          ) : null}
          {resource.error ? <p role="alert">{resource.error}</p> : null}
          {resource.data ? (
            <>
              <section
                className="commerce-metrics"
                aria-label="Meta delivery counts"
              >
                {resource.data.counts.map((count) => (
                  <article className="commerce-metric" key={count.status}>
                    <h2>{count.status.toLowerCase()}</h2>
                    <strong>{count._count}</strong>
                  </article>
                ))}
              </section>
              <section className="commerce-panel">
                <h2>Delivery history</h2>
                {!resource.data.items.length ? (
                  <p>
                    No matching live deliveries yet. Synthetic connection tests
                    appear in Meta Test Events and Make’s execution history.
                  </p>
                ) : (
                  <div className="commerce-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Occurred</th>
                          <th>Value</th>
                          <th>Status</th>
                          <th>Attempts</th>
                          <th>Receipt / reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resource.data.items.map((event) => (
                          <tr key={event.id}>
                            <td>
                              {event.eventName}
                              <small>{event.eventKey}</small>
                              {event.shopifyOrderId ? (
                                <small>
                                  Shopify order {event.shopifyOrderId}
                                </small>
                              ) : null}
                            </td>
                            <td>{new Date(event.eventAt).toLocaleString()}</td>
                            <td>
                              {event.value !== null
                                ? `${event.value} ${event.currencyCode ?? ""}`
                                : "Not applicable"}
                            </td>
                            <td>{event.status.toLowerCase()}</td>
                            <td>{event.attempts}</td>
                            <td>
                              {event.providerRequestId ??
                                event.reasonCode ??
                                "Awaiting result"}
                              {event.lastError ? (
                                <small>{event.lastError}</small>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="commerce-pagination">
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={page <= 1 || resource.loading}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <span>Page {page}</span>
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={
                      page * resource.data.pageSize >= resource.data.total ||
                      resource.loading
                    }
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </section>
            </>
          ) : null}
          {canManage ? (
            <p>
              Use <Link href="/app/make-meta/testing">Meta testing</Link> to
              verify the connection, run a synthetic test, pause sharing or
              change attempt limits.
            </p>
          ) : (
            <p>
              A store owner or admin manages sharing. You can inspect delivery
              history.
            </p>
          )}
        </>
      )}
    </div>
  );
}
