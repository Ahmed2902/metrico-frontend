"use client";

import { useState } from "react";

import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDate, formatMoney, formatNumber } from "@/shared/lib/format";
import { getBusinessPerformance, type BusinessPerformance } from "../business-performance.api";
import {
  dataQualityNotes,
  isEmpty,
  readDay,
  readExpected,
  readMoney,
  stateRows,
  trendPoints,
  unknownCaveat,
  type MoneyReading,
  type TrendPoint,
} from "../business-performance.model";
import styles from "../business-performance.module.css";
import { SyncHealthPanel } from "./SyncHealthPanel";

const PERIODS = [7, 30, 90] as const;

function Kpi({ label, reading, plain, note }: { label: string; reading?: MoneyReading; plain?: string; note?: string | null }) {
  const caveat = reading ? unknownCaveat(reading.unknownOrders) : null;
  return (
    <article className={styles.kpi}>
      <span className={styles.kpiLabel}>{label}</span>
      <strong className={`${styles.kpiValue} ${reading && !reading.known ? styles.kpiUnknown : ""}`}>
        {reading ? reading.text : plain}
      </strong>
      {caveat ? <small className={styles.kpiNote}>{caveat}</small> : null}
      {note ? <small className={styles.kpiNote}>{note}</small> : null}
    </article>
  );
}

function TrendChart({ points, currency }: { points: TrendPoint[]; currency: string }) {
  const width = 640;
  const height = 180;
  const pad = { top: 8, bottom: 22, left: 4, right: 4 };
  const max = Math.max(...points.map((p) => p.amount), 0);
  const slot = (width - pad.left - pad.right) / Math.max(points.length, 1);
  const barWidth = Math.max(Math.min(slot * 0.7, 28), 2);
  const labelEvery = Math.max(Math.ceil(points.length / 6), 1);

  return (
    <>
      <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Daily expected revenue in ${currency}`} preserveAspectRatio="none">
        <line className={styles.axis} x1={pad.left} x2={width - pad.right} y1={height - pad.bottom} y2={height - pad.bottom} />
        {points.map((point, index) => {
          const h = max > 0 ? ((height - pad.top - pad.bottom) * point.amount) / max : 0;
          const x = pad.left + index * slot + (slot - barWidth) / 2;
          return (
            <g key={point.date}>
              <rect className={styles.bar} x={x} y={height - pad.bottom - h} width={barWidth} height={Math.max(h, point.amount > 0 ? 1 : 0)} rx={2}>
                <title>{`${formatDate(point.date)}: ${readDay(point, (amount) => formatMoney(amount, currency)).text}`}</title>
              </rect>
              {index % labelEvery === 0 ? (
                <text className={styles.tick} x={x + barWidth / 2} y={height - 6} textAnchor="middle">
                  {point.date.slice(5)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <details>
        <summary>View as table</summary>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Order date</th>
                <th scope="col" className={styles.num}>Orders</th>
                <th scope="col" className={styles.num}>Expected revenue</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date}>
                  <th scope="row">{formatDate(point.date)}</th>
                  <td className={styles.num}>{formatNumber(point.orders)}</td>
                  <td className={styles.num}>
                    {(() => {
                      const day = readDay(point, (amount) => formatMoney(amount, currency));
                      return day.known && day.unknownOrders > 0 ? `${day.text} + ${day.unknownOrders} unknown` : day.text;
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

export function BusinessPerformanceView({ data }: { data: BusinessPerformance }) {
  const format = (amount: number) => formatMoney(amount, data.currency);
  const assumed = data.revenue.byState.ASSUMED;
  const expected = readExpected(data.revenue.expected, format);
  const rows = stateRows(data, format);
  const notes = dataQualityNotes(data);
  const points = trendPoints(data.series.cohort);

  if (isEmpty(data)) {
    return (
      <StatePanel
        title="No orders in this period."
        description="Revenue is shown once Shopify orders arrive. Nothing here is counted as zero until there are orders to count."
      />
    );
  }

  return (
    <>
      <div className={styles.kpis}>
        <Kpi label="Expected revenue" reading={expected} note="Assumed from Shopify order dates" />
        <Kpi label="Assumed revenue" reading={readMoney(assumed, format)} />
        <Kpi label="Orders" plain={formatNumber(data.orders.total)} note={`${formatNumber(data.orders.demandEligible)} counted as demand`} />
      </div>

      {notes.length > 0 ? (
        <ul className={styles.notes} aria-label="Data quality">
          {notes.map((note) => (
            <li className={styles.note} data-tone={note.tone} key={note.id}>
              {note.text}
            </li>
          ))}
        </ul>
      ) : null}

      <section className={styles.card} aria-labelledby="bp-states">
        <h2 id="bp-states">Revenue by state</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">State</th>
                <th scope="col" className={styles.num}>Orders</th>
                <th scope="col" className={styles.num}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.state} data-state={row.state}>
                  <th scope="row">
                    {row.label}
                    <span className={styles.help}>{row.help}</span>
                  </th>
                  <td className={styles.num}>{formatNumber(row.orders)}</td>
                  <td className={styles.num}>
                    {row.money.text}
                    {row.money.known && row.money.unknownOrders > 0 ? ` + ${row.money.unknownOrders} unknown` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.card} aria-labelledby="bp-trend">
        <h2 id="bp-trend">Expected revenue by order date</h2>
        <p>Each order stays on the day it was placed in Shopify, in the store&apos;s time zone ({data.range.timezone}).</p>
        <TrendChart points={points} currency={data.currency} />
      </section>
    </>
  );
}

export function BusinessPerformanceScreen() {
  const { store } = useSession();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const resource = useApiResource<BusinessPerformance>(
    store ? `business-performance:${store.id}:${days}` : null,
    () => getBusinessPerformance(store!.id, { days }),
  );

  let body: React.ReactNode;
  if (!store) body = null;
  else if (resource.errorCode === "NOT_ENABLED")
    body = (
      <StatePanel
        title="Business Performance is not enabled for this store yet."
        description="It is being rolled out store by store. Your existing Overview is unchanged."
      />
    );
  else if (resource.error)
    body = (
      <StatePanel
        tone="error"
        title="Business Performance could not be loaded."
        description={resource.error}
        action={
          <button className={`secondary-button ${styles.retry}`} type="button" onClick={() => void resource.reload()}>
            Try again
          </button>
        }
      />
    );
  else if (!resource.data) body = <div className={styles.skeleton} aria-busy="true" aria-label="Loading business performance" />;
  else body = <BusinessPerformanceView data={resource.data} />;

  return (
    <div className={`feature-page ${styles.page}`} data-testid="business-performance">
      <PageHeader
        eyebrow="Business performance"
        title="Business performance"
        description="Shopify revenue and orders. Anything we cannot know is shown as Unknown, never as zero."
      />
      <div className={styles.toolbar}>
        <div className={styles.segmented} role="group" aria-label="Period">
          {PERIODS.map((period) => (
            <button key={period} type="button" aria-pressed={days === period} onClick={() => setDays(period)}>
              {period} days
            </button>
          ))}
        </div>
        {resource.data ? (
          <span className={styles.range}>
            {formatDate(resource.data.range.from)} to {formatDate(resource.data.range.to)} · {resource.data.currency}
          </span>
        ) : null}
      </div>
      {body}
      {resource.errorCode === "NOT_ENABLED" ? null : <SyncHealthPanel />}
    </div>
  );
}
