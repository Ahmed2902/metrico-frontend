"use client";
import Link from "next/link";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { getPixelSession, getPixelVisitorJourney } from "../pixel-journey.api";
import { trafficName, visitDuration, visitPath } from "../merchant-pixel";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  ReportGrid,
} from "@/shared/components/merchant/Workspace";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatMoney, titleCase } from "@/shared/lib/format";
export function SessionDetailScreen({
  sessionId,
}: {
  sessionId: string;
  embedded?: boolean;
}) {
  const { store } = useSession();
  const id = store?.id;
  const session = useApiResource(
    id ? `pixel-session:${id}:${sessionId}` : null,
    () => getPixelSession(id!, sessionId),
  );
  const billing = useApiResource(id ? `billing:${id}` : null, () =>
    getBillingState(id!),
  );
  const visitor = session.data?.anonymousVisitorId;
  const journey = useApiResource(
    id &&
      visitor &&
      billing.data?.accessActive &&
      billing.data.entitlements.visitorJourneys
      ? `visitor:${id}:${visitor}`
      : null,
    () => getPixelVisitorJourney(id!, visitor!),
  );
  if (!store) return null;
  const d = session.data;
  if (!d)
    return (
      <WorkspacePage title="Visit details">
        <StatePanel
          title={
            session.loading
              ? "Loading visit…"
              : "This visit could not be loaded."
          }
          action={<button onClick={() => void session.reload()}>Retry</button>}
        />
      </WorkspacePage>
    );
  const title = `Visit on ${formatDateTime(d.startedAt)}`;
  return (
    <WorkspacePage
      title={title}
      description={`${trafficName(d.touches[0]?.source ?? "UNKNOWN")} · ${visitDuration(d.startedAt, d.endedAt)}`}
    >
      <div className="report-breadcrumb">
        <Link href="/app/tracking/classic/sessions">Sessions</Link> / Visit details
      </div>
      <MetricStrip
        items={[
          { label: "Product views", value: d.productViewCount },
          { label: "Cart additions", value: d.addToCartCount, tone: "info" },
          {
            label: "Checkout",
            value: d.checkoutCompletedAt
              ? "Completed"
              : d.checkoutStartedAt
                ? "Started"
                : "Not started",
          },
          {
            label: "Order value",
            value: d.order
              ? formatMoney(d.order.currentTotalAmount, d.order.currencyCode)
              : "—",
            tone: "warning",
          },
        ]}
      />
      {journey.data && journey.data.sessions.length > 1 ? (
        <ReportPanel title="Other visits">
          <div className="visit-strip">
            {journey.data.sessions.map((v) => (
              <Link
                key={v.id}
                href={`/app/tracking/classic/sessions/${v.id}`}
                aria-current={v.id === sessionId ? "page" : undefined}
              >
                <strong>{formatDateTime(v.startedAt)}</strong>
                <span>{trafficName(v.touches[0]?.source ?? "UNKNOWN")}</span>
                <small>
                  {v.checkoutCompletedAt
                    ? "Completed checkout"
                    : v.checkoutStartedAt
                      ? "Reached checkout"
                      : "No checkout"}
                </small>
              </Link>
            ))}
          </div>
        </ReportPanel>
      ) : null}
      <ReportGrid className="report-grid-wide">
        <ReportPanel title="Visit timeline">
          <ol className="visit-timeline">
            {d.timeline.map((event) => {
              const product = d.products.find(
                (p) => p.shopifyProductExternalId === event.productExternalId,
              );
              return (
                <li key={event.eventId}>
                  <time>
                    {new Date(event.eventAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: store.ianaTimezone,
                    })}
                  </time>
                  <div>
                    <strong>{eventLabel(event.eventName)}</strong>
                    {product ? (
                      <ProductIdentity
                        productId={product.product?.id}
                        title={product.product?.title ?? "Product"}
                      />
                    ) : null}
                    <span>
                      {visitPath(event.pageUrl)}
                      {event.quantity != null
                        ? ` · Quantity ${event.quantity}`
                        : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          {!d.timeline.length ? (
            <p className="report-empty">
              No event timeline is available for this visit.
            </p>
          ) : null}
        </ReportPanel>
        <div className="workspace-page">
          <ReportPanel title="Visit details">
            <dl className="report-facts">
              <div>
                <dt>Arrived</dt>
                <dd>{formatDateTime(d.startedAt)}</dd>
              </div>
              <div>
                <dt>Last activity</dt>
                <dd>{formatDateTime(d.endedAt)}</dd>
              </div>
              <div>
                <dt>Entry page</dt>
                <dd>{visitPath(d.landingPageUrl)}</dd>
              </div>
              <div>
                <dt>Page views</dt>
                <dd>{d.pageViewCount}</dd>
              </div>
              <div>
                <dt>Searches</dt>
                <dd>{d.searchCount}</dd>
              </div>
              <div>
                <dt>Cart removals</dt>
                <dd>{d.removeFromCartCount}</dd>
              </div>
            </dl>
          </ReportPanel>
          <ReportPanel title="Checkout & order">
            <dl className="report-facts">
              <div>
                <dt>Checkout started</dt>
                <dd>{formatDateTime(d.checkoutStartedAt)}</dd>
              </div>
              <div>
                <dt>Checkout completed</dt>
                <dd>{formatDateTime(d.checkoutCompletedAt)}</dd>
              </div>
              <div>
                <dt>Order</dt>
                <dd>
                  {d.order ? (
                    <Link href={`/app/orders/${d.order.id}`}>
                      {d.order.name}
                      {d.order.isTest ? " · Test order" : ""}
                    </Link>
                  ) : d.orderLinkStatus === "PENDING" ? (
                    "Order pending"
                  ) : (
                    "No linked order"
                  )}
                </dd>
              </div>
            </dl>
          </ReportPanel>
        </div>
      </ReportGrid>
      <ReportPanel title="Products viewed">
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Views</th>
                <th>Added to cart</th>
                <th>Removed</th>
              </tr>
            </thead>
            <tbody>
              {d.products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <ProductIdentity
                      productId={p.product?.id}
                      title={p.product?.title ?? "Product unavailable"}
                    />
                    <small>{p.variant?.title}</small>
                  </td>
                  <td>{p.viewCount}</td>
                  <td>{p.addToCartCount}</td>
                  <td>{p.removeFromCartCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!d.products.length ? (
            <p className="report-empty">
              No products viewed during this visit.
            </p>
          ) : null}
        </div>
      </ReportPanel>
      <ReportPanel title="Traffic path">
        <div className="journey-path-list">
          {d.touches.map((t) => (
            <div key={t.id}>
              <span className="traffic-label" data-source={t.source}>
                {trafficName(t.source)}
              </span>
              <span>{t.utmCampaign ?? visitPath(t.landingPageUrl)}</span>
              <time>{formatDateTime(t.eventAt)}</time>
            </div>
          ))}
        </div>
      </ReportPanel>
    </WorkspacePage>
  );
}
function eventLabel(value: string) {
  return (
    {
      PAGE_VIEW: "Viewed page",
      PRODUCT_VIEW: "Viewed product",
      ADD_TO_CART: "Added to cart",
      REMOVE_FROM_CART: "Removed from cart",
      CHECKOUT_STARTED: "Started checkout",
      CHECKOUT_COMPLETED: "Completed checkout",
      PRODUCT_VIEWED: "Viewed product",
      PAGE_VIEWED: "Viewed page",
    }[value as "PAGE_VIEW"] ?? titleCase(value)
  );
}
