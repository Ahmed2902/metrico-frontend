"use client";
import { useState } from "react";
import {
  getCustomerAnalytics,
  getPerformanceAnalytics,
  getCollectionAnalytics,
} from "../analytics.api";
import type { CommerceSnapshot } from "../commerce-analysis.types";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  ReportGrid,
  PaginationControls,
  useReportPeriod,
} from "@/shared/components/merchant/Workspace";
import { MerchantDonut } from "@/shared/components/analytics/MerchantCharts";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { Delta } from "@/shared/components/analytics/Delta";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { formatMoney, formatNumber } from "@/shared/lib/format";
export function CommerceReportingScreen() {
  const { store } = useSession();
  const report = useReportPeriod();
  const [view, setView] = useState("products");
  const [page, setPage] = useState(1);
  const [refundPage, setRefundPage] = useState(1);
  const [cohortPage, setCohortPage] = useState(1);
  const [discountPage, setDiscountPage] = useState(1);
  const snapshot = useStoreResource<CommerceSnapshot>(
    store
      ? `/commerce/snapshot?${new URLSearchParams({ from: report.range.from!, to: report.range.to! })}`
      : null,
  );
  const performance = useApiResource(
    store ? `report-performance:${store.id}:${report.key}` : null,
    () => getPerformanceAnalytics(store!.id, report.range),
  );
  const customers = useApiResource(
    store ? `report-customers:${store.id}:${report.key}` : null,
    () => getCustomerAnalytics(store!.id, report.range),
  );
  const collections = useApiResource(
    store && view === "collections"
      ? `report-collections:${store.id}:${report.key}:${page}`
      : null,
    () =>
      getCollectionAnalytics(store!.id, { ...report.range, page, limit: 10 }),
  );
  if (!store) return null;
  const data = snapshot.data;
  const commerce =
    performance.data?.summary.commerce ?? customers.data?.total.current;
  const currency =
    performance.data?.currency ?? data?.currency ?? store.currencyCode;
  const money = (value: number | null | undefined) =>
    value == null ? "—" : formatMoney(value, currency);
  const products = data?.products ?? [];
  const segments = customers.data
    ? Object.entries(customers.data.segments)
    : [];
  const refunds = products
    .filter((p) => p.current.refunds > 0)
    .sort((a, b) => b.current.refunds - a.current.refunds);
  const discounts = products
    .filter((p) => p.current.discounts > 0)
    .sort((a, b) => b.current.discounts - a.current.discounts);
  return (
    <WorkspacePage
      title="Commerce reporting"
      description="Sales, customer mix, returns and discounts together."
      actions={report.control}
    >
      {performance.error ? (
        <StatePanel
          tone="error"
          title="Sales trends could not be loaded."
          action={
            <button
              className="secondary-button"
              onClick={() => void performance.reload()}
            >
              Retry
            </button>
          }
        />
      ) : null}
      {commerce ? (
        <MetricStrip
          items={[
            {
              label: "Net order sales",
              value: money(commerce.netOrderValue),
              detail: (
                <Delta
                  compact
                  value={customers.data?.total.change.netOrderValue}
                />
              ),
            },
            {
              label: "Orders",
              value: formatNumber(commerce.orders),
              tone: "info",
              detail: (
                <Delta compact value={customers.data?.total.change.orders} />
              ),
            },
            {
              label: "Average order value",
              value: money(commerce.aov),
              tone: "warning",
            },
            {
              label: "Refunds on these orders",
              value: money(commerce.refunds),
              tone: "danger",
            },
          ]}
        />
      ) : null}
      <ReportGrid className="report-grid-wide">
        <ReportPanel
          title="Net order sales over time"
          description="Daily sales for the selected period"
        >
          {performance.data ? (
            <div className="report-body">
              <SimpleLineChart
                height={220}
                labels={performance.data.points.map((p) => p.date)}
                series={[
                  {
                    key: "sales",
                    label: "Net order sales",
                    values: performance.data.points.map(
                      (p) => p.commerce.netOrderValue,
                    ),
                    tone: "commerce",
                    format: money,
                  },
                ]}
              />
            </div>
          ) : (
            <p className="report-empty">
              {performance.loading
                ? "Loading sales…"
                : "No sales trend available."}
            </p>
          )}
        </ReportPanel>
        <MerchantDonut
          title="Customer order mix"
          note="Orders placed by each customer type"
          points={segments.map(([key, value]) => ({
            label:
              key === "new"
                ? "New"
                : key === "returning"
                  ? "Returning"
                  : "Unclassified",
            value: value.current.orders,
          }))}
        />
      </ReportGrid>
      {snapshot.error ? (
        <StatePanel
          tone="error"
          title="Product reports could not be loaded."
          action={
            <button
              className="secondary-button"
              onClick={() => void snapshot.reload()}
            >
              Retry
            </button>
          }
        />
      ) : null}
      <ReportGrid className="report-grid-thirds">
        <ReportPanel title="Product sales breakdown">
          {data ? (
            <dl className="report-facts">
              {[
                ["Gross product sales", data.current.gross],
                ["Discounts", data.current.discounts],
                ["Refunds", data.current.refunds],
                ["Net product sales", data.current.net],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{money(Number(value))}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="report-empty">
              {snapshot.loading
                ? "Loading breakdown…"
                : "No product sales available."}
            </p>
          )}
        </ReportPanel>
        <ReportPanel title="Discounts by product">
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Discounts</th>
                  <th>Net sales</th>
                </tr>
              </thead>
              <tbody>
                {discounts
                  .slice((discountPage - 1) * 4, discountPage * 4)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>{p.title}</td>
                      <td>{money(p.current.discounts)}</td>
                      <td>{money(p.current.net)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {!discounts.length ? (
              <p className="report-empty">
                No product discounts in this period.
              </p>
            ) : null}
          </div>
          {discounts.length > 4 ? (
            <PaginationControls
              page={discountPage}
              pages={Math.ceil(discounts.length / 4)}
              total={discounts.length}
              onChange={setDiscountPage}
            />
          ) : null}
        </ReportPanel>
        <ReportPanel title="Refunds by product">
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Refunds</th>
                  <th>Net sales</th>
                </tr>
              </thead>
              <tbody>
                {refunds
                  .slice((refundPage - 1) * 4, refundPage * 4)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>{p.title}</td>
                      <td>{money(p.current.refunds)}</td>
                      <td>{money(p.current.net)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {!refunds.length ? (
              <p className="report-empty">
                No product refunds on this order cohort.
              </p>
            ) : null}
          </div>
          {refunds.length > 4 ? (
            <PaginationControls
              page={refundPage}
              pages={Math.ceil(refunds.length / 4)}
              total={refunds.length}
              onChange={setRefundPage}
            />
          ) : null}
        </ReportPanel>
      </ReportGrid>
      <ReportPanel title="Customer segments">
        {customers.error ? (
          <StatePanel
            tone="error"
            title="Customer summary could not be loaded."
            action={
              <button onClick={() => void customers.reload()}>Retry</button>
            }
          />
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Customer type</th>
                  <th>Orders</th>
                  <th>Net sales</th>
                  <th>Average order</th>
                  <th>Units</th>
                  <th>Refunds</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {segments.map(([key, v]) => (
                  <tr key={key}>
                    <td>{segmentName(key)}</td>
                    <td>{formatNumber(v.current.orders)}</td>
                    <td>{money(v.current.netOrderValue)}</td>
                    <td>{money(v.current.aov)}</td>
                    <td>{formatNumber(v.current.units)}</td>
                    <td>{money(v.current.refunds)}</td>
                    <td>
                      <Delta compact value={v.change.netOrderValue} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!segments.length ? (
              <p className="report-empty">
                {customers.loading
                  ? "Loading customer segments…"
                  : "No customer classification available."}
              </p>
            ) : null}
          </div>
        )}
      </ReportPanel>
      <ReportPanel
        title="Performance comparison"
        action={
          <select
            aria-label="Report grouping"
            value={view}
            onChange={(e) => {
              setView(e.target.value);
              setPage(1);
            }}
          >
            <option value="products">By product</option>
            <option value="collections">By collection</option>
          </select>
        }
      >
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>{view === "products" ? "Product" : "Collection"}</th>
                <th>Net sales</th>
                <th>Previous</th>
                <th>Units</th>
                <th>Orders</th>
                <th>Refunds</th>
                {view === "products" ? <th>Discounts</th> : null}
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {view === "products"
                ? products.slice((page - 1) * 10, page * 10).map((p) => (
                    <tr key={p.id}>
                      <td>
                        <ProductIdentity productId={p.id} title={p.title} />
                      </td>
                      <td>{money(p.current.net)}</td>
                      <td>{money(p.comparison.net)}</td>
                      <td>{formatNumber(p.current.units)}</td>
                      <td>{formatNumber(p.current.orders)}</td>
                      <td>{money(p.current.refunds)}</td>
                      <td>{money(p.current.discounts)}</td>
                      <td>{signed(p.change, money)}</td>
                    </tr>
                  ))
                : collections.data?.items.map((p) => (
                    <tr key={p.collection.id}>
                      <td>{p.collection.title}</td>
                      <td>{money(p.current.netProductRevenue)}</td>
                      <td>{money(p.comparison.netProductRevenue)}</td>
                      <td>{formatNumber(p.current.netUnits)}</td>
                      <td>{formatNumber(p.current.orderCount)}</td>
                      <td>{money(p.current.refunds)}</td>
                      <td>
                        <Delta compact value={p.change.netProductRevenue} />
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {view === "collections" && collections.error ? (
          <p className="report-error">
            Collection comparison could not be loaded.{" "}
            <button onClick={() => void collections.reload()}>Retry</button>
          </p>
        ) : null}
        <PaginationControls
          page={page}
          pages={
            view === "products"
              ? Math.ceil(products.length / 10)
              : (collections.data?.pagination.totalPages ?? 1)
          }
          total={
            view === "products"
              ? products.length
              : (collections.data?.pagination.total ?? 0)
          }
          onChange={setPage}
        />
      </ReportPanel>
      {data?.refundCohorts.length ? (
        <ReportPanel
          title="Product return rates"
          description="Products sold 30–60 days ago, with an equal 30-day return window"
        >
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Units sold</th>
                  <th>Units returned</th>
                  <th>Return rate</th>
                  <th>Previous rate</th>
                </tr>
              </thead>
              <tbody>
                {data.refundCohorts
                  .slice((cohortPage - 1) * 4, cohortPage * 4)
                  .map((p) => (
                    <tr key={`${p.productId}:${p.variantId ?? "product"}`}>
                      <td>{p.title}</td>
                      <td>{p.currentUnits}</td>
                      <td>{p.currentRefunded}</td>
                      <td>
                        {p.currentRate == null
                          ? "—"
                          : `${(p.currentRate * 100).toFixed(1)}%`}
                      </td>
                      <td>
                        {p.previousRate == null
                          ? "—"
                          : `${(p.previousRate * 100).toFixed(1)}%`}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {data.refundCohorts.length > 4 ? (
            <PaginationControls
              page={cohortPage}
              pages={Math.ceil(data.refundCohorts.length / 4)}
              total={data.refundCohorts.length}
              onChange={setCohortPage}
            />
          ) : null}
        </ReportPanel>
      ) : null}
    </WorkspacePage>
  );
}
function segmentName(key: string) {
  return key === "new"
    ? "New-customer orders"
    : key === "returning"
      ? "Returning-customer orders"
      : "Unclassified orders";
}
function signed(value: number, money: (n: number) => string) {
  return `${value > 0 ? "+" : ""}${money(value)}`;
}
