"use client";

import Link from "next/link";
import { useState } from "react";
import { channelName } from "@/modules/ads/components/MarketingWorkspace";
import {
  getUnifiedAdvertisingOverview,
  getUnifiedDecisions,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import type { CommerceSnapshot } from "@/modules/analytics/commerce-analysis.types";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import {
  changeLabel,
  commerceAction,
  decisionAction,
  groupActions,
  isActiveAction,
  spendByCurrency,
} from "../merchant-intelligence";
import {
  useCommerceSnapshot,
  IntelligenceHeader,
  IntelligenceState,
  ReviewPanel,
  styles,
  useIntelligenceScope,
  type IntelligenceScope,
} from "./IntelligenceWorkspace";

type SavedBrief = {
  id: string;
  week: string;
  generatedAt: string;
  snapshot: CommerceSnapshot;
};
export function BusinessBriefScreen({
  showHistory = false,
}: {
  showHistory?: boolean;
}) {
  const scope = useIntelligenceScope();
  if (!scope.store) return null;
  return (
    <BriefWorkspace
      key={`${scope.store.id}:${scope.mode}:${unifiedRangeKey(scope.request)}`}
      scope={scope}
      showHistory={showHistory}
    />
  );
}
function BriefWorkspace({
  scope,
  showHistory,
}: {
  scope: IntelligenceScope;
  showHistory: boolean;
}) {
  const storeId = scope.store!.id;
  const commerce = useCommerceSnapshot(scope);
  const advertising = useApiResource(
    `unified-advertising:${storeId}:${unifiedRangeKey(scope.request)}`,
    ({ fresh }) =>
      getUnifiedAdvertisingOverview(storeId, scope.request, { fresh }),
  );
  const decisions = useApiResource(
    `unified-decisions:${storeId}:${unifiedRangeKey(scope.request)}`,
    ({ fresh }) => getUnifiedDecisions(storeId, scope.request, { fresh }),
  );
  const [history, setHistory] = useState(showHistory);
  const [selected, setSelected] = useState<string | null>(null);
  const briefs = useStoreResource<{ items: SavedBrief[] }>(
    history ? "/commerce/briefs" : null,
  );
  const saved = briefs.data?.items.find((item) => item.id === selected);
  const data = commerce.error ? null : commerce.data;
  const actions = groupActions(
    [
      ...(decisions.error ? [] : (decisions.data?.recommendations ?? [])).map(
        (item) => decisionAction(item),
      ),
      ...(data?.findings ?? []).map((item) =>
        commerceAction(item, data?.products),
      ),
    ].filter(isActiveAction),
  );
  const spend = spendByCurrency(
    advertising.error ? [] : (advertising.data?.providerEvidence ?? []),
  );
  const refresh = () => {
    void commerce.reload();
    void advertising.reload();
    void decisions.reload();
    if (history) void briefs.reload();
  };
  const incomplete = Boolean(
    decisions.error ||
    decisions.data?.evaluationBounds?.truncated ||
    decisions.data?.dataQuality?.items?.some(
      (item) => item.status !== "HEALTHY",
    ) ||
    (data && !data.readiness.complete),
  );
  const movement =
    data && data.comparison.net !== 0
      ? (data.current.net - data.comparison.net) / Math.abs(data.comparison.net)
      : null;
  return (
    <div className={styles.page}>
      <IntelligenceHeader
        scope={scope}
        title="Your business, explained"
        description="What changed, what matters, and what to review next."
        refresh={refresh}
        busy={commerce.loading || advertising.loading || decisions.loading}
      >
        <button
          className="secondary-button"
          aria-expanded={history}
          onClick={() => setHistory((value) => !value)}
        >
          Saved weekly briefs
        </button>
      </IntelligenceHeader>
      <IntelligenceState resource={commerce} title="Shopify business brief" />
      {data ? (
        <>
          {!data.readiness.complete ? (
            <aside className={styles.notice} role="status">
              This brief uses incomplete Shopify history.{" "}
              {data.readiness.reason}{" "}
              <Link href="/app/settings/data-quality">
                Review data availability →
              </Link>
            </aside>
          ) : null}
          <div className={styles.lead}>
            <h2>
              {movement === null
                ? "Your store’s latest results"
                : movement > 0.001
                  ? "Net product sales grew this period"
                  : movement < -0.001
                    ? "Net product sales fell this period"
                    : "Net product sales stayed level"}
            </h2>
            <p>
              {data.window.from}–{data.window.to} · compared with{" "}
              {data.window.previousFrom}–{data.window.previousTo}
            </p>
          </div>
          <section className={styles.metrics} aria-label="Business results">
            <Metric
              label="Net product sales"
              value={formatMoney(data.current.net, data.currency)}
              comparison={changeLabel(data.current.net, data.comparison.net)}
              source="Store-wide · Shopify"
            />
            <Metric
              label="Paid orders"
              value={formatNumber(data.current.orders)}
              comparison={changeLabel(
                data.current.orders,
                data.comparison.orders,
              )}
              source="Store-wide · Shopify"
            />
            <div>
              <span>Ad spend</span>
              <strong>
                {spend.incomplete
                  ? "Unavailable"
                  : spend.items.length > 1
                    ? `${spend.items.length} currencies`
                    : formatMoney(
                        spend.items[0]?.current,
                        spend.items[0]?.currency,
                      )}
              </strong>
              <small>
                {spend.incomplete
                  ? "Missing or incomplete channel evidence"
                  : spend.items.length === 1
                    ? changeLabel(
                        spend.items[0].current,
                        spend.items[0].previous,
                      )
                    : "See amounts by currency below"}
              </small>
              <small>{channelName(scope.provider)} · advertising</small>
            </div>
            <Metric
              label="Refunded product value"
              value={formatMoney(data.current.refunds, data.currency)}
              comparison={changeLabel(
                data.current.refunds,
                data.comparison.refunds,
              )}
              source="Store-wide · Shopify"
            />
          </section>
          <div className={styles.briefColumns}>
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <h2>What changed</h2>
              </div>
              <div className={styles.briefItem}>
                <h3>Sales and orders</h3>
                <p>
                  Net product sales were{" "}
                  {formatMoney(data.current.net, data.currency)} from{" "}
                  {formatNumber(data.current.orders)} paid orders. The previous
                  period recorded{" "}
                  {formatMoney(data.comparison.net, data.currency)} and{" "}
                  {formatNumber(data.comparison.orders)} paid orders.
                </p>
              </div>
              <div className={styles.briefItem}>
                <h3>Refunded product value</h3>
                <p>
                  {formatMoney(data.current.refunds, data.currency)} of product
                  value was refunded, compared with{" "}
                  {formatMoney(data.comparison.refunds, data.currency)} in the
                  previous period. Refund timing and cohort details are
                  available in Commerce.
                </p>
                <Link
                  className={styles.textLink}
                  href={scope.href("/app/analytics/refunds")}
                >
                  Review refund analysis →
                </Link>
              </div>
              {[...data.products]
                .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
                .slice(0, 2)
                .map((product) => (
                  <div className={styles.briefItem} key={product.id}>
                    <h3>{product.title}</h3>
                    <p>
                      Net product sales{" "}
                      {product.change >= 0 ? "increased" : "decreased"} by{" "}
                      {formatMoney(Math.abs(product.change), data.currency)}, to{" "}
                      {formatMoney(product.current.net, data.currency)}.
                    </p>
                    <Link
                      className={styles.textLink}
                      href={scope.href(`/app/products/${product.id}`)}
                    >
                      View product →
                    </Link>
                  </div>
                ))}
            </section>
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <h2>Review next</h2>
                <Link
                  className={styles.textLink}
                  href={scope.href("/app/intelligence")}
                >
                  All actions →
                </Link>
              </div>
              {decisions.error ? (
                <IntelligenceState
                  resource={decisions}
                  title="Advertising findings"
                />
              ) : null}
              {incomplete && !decisions.error ? (
                <p className={styles.notice}>
                  Some findings rely on limited or incomplete evidence. Review
                  data availability before treating this brief as complete.
                </p>
              ) : null}
              {decisions.loading && !decisions.data ? (
                <p className={styles.briefItem} role="status">
                  Reading advertising findings…
                </p>
              ) : null}
              {actions.length ? (
                <ol className={styles.nextList}>
                  {actions.slice(0, 3).map((group) => (
                    <li key={group.key}>
                      <h3>{group.primary.title}</h3>
                      <p>{group.primary.next}</p>
                      <Link
                        className={styles.textLink}
                        href={scope.href("/app/intelligence")}
                      >
                        Review action →
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : !decisions.loading ? (
                <p className={styles.briefItem}>
                  {incomplete
                    ? "No priority can be confirmed from the available data. Review data availability before treating the store as all-clear."
                    : "No active findings crossed the current thresholds in the evaluated data."}
                </p>
              ) : null}
            </section>
          </div>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h2>Advertising context</h2>
              <Link className={styles.textLink} href={scope.href("/app/ads")}>
                Open Marketing →
              </Link>
            </div>
            <IntelligenceState
              resource={advertising}
              title="Advertising results"
            />
            {!advertising.error ? (
              <div className={styles.adContext}>
                {spend.items.map((item) => (
                  <div key={item.currency}>
                    <strong>{formatMoney(item.current, item.currency)}</strong>
                    <span>
                      {item.currency} ad spend ·{" "}
                      {changeLabel(item.current, item.previous)}
                    </span>
                  </div>
                ))}
                {spend.incomplete ? (
                  <p className={styles.note}>
                    Ad spend is unavailable or only partially covered. Missing
                    values are not zero, and amounts in different currencies are
                    kept separate.
                  </p>
                ) : null}
              </div>
            ) : null}
            <p className={`${styles.note} ${styles.panelNote}`}>
              Channel selection filters advertising results and findings.
              Shopify sales and orders remain store-wide. Channel conversions
              can overlap and are not added to Shopify orders.
            </p>
          </section>
        </>
      ) : null}
      {history ? (
        <section className={styles.panel} aria-label="Saved weekly briefs">
          <div className={styles.panelHeading}>
            <h2>Saved weekly briefs</h2>
            <span className={styles.note}>Shopify snapshots</span>
          </div>
          <IntelligenceState resource={briefs} title="Saved weekly briefs" />
          {briefs.data?.items.map((item) => (
            <div className={styles.archiveRow} key={item.id}>
              <div>
                <strong>Week of {item.week}</strong>
                <small>
                  {formatMoney(
                    item.snapshot.current.net,
                    item.snapshot.currency,
                  )}{" "}
                  net product sales · {item.snapshot.current.orders} paid orders
                  · {item.snapshot.findings.length} findings
                </small>
              </div>
              <button
                className="secondary-button"
                onClick={() => setSelected(item.id)}
              >
                View brief
              </button>
            </div>
          ))}
          {briefs.data && !briefs.data.items.length && !briefs.error ? (
            <StatePanel
              title="Your first weekly brief is being prepared"
              description="Completed weekly Shopify snapshots appear here after a successful evaluation."
            />
          ) : null}
        </section>
      ) : null}
      <p className={styles.note}>
        Sales and refunds: Shopify. Advertising: selected connected channels.{" "}
        <Link href="/app/settings/data-quality">Data availability →</Link>
      </p>
      {saved ? (
        <ReviewPanel
          title={`Week of ${saved.week}`}
          close={() => setSelected(null)}
        >
          <p className={styles.notice}>
            Saved Shopify snapshot · {saved.snapshot.window.from}–
            {saved.snapshot.window.to}. Captured{" "}
            {saved.generatedAt.slice(0, 10)}. Later refunds do not rewrite this
            saved brief. Inventory observations describe the captured snapshot.
          </p>
          <div className={styles.savedMetrics}>
            <Metric
              label="Net product sales"
              value={formatMoney(
                saved.snapshot.current.net,
                saved.snapshot.currency,
              )}
              comparison={changeLabel(
                saved.snapshot.current.net,
                saved.snapshot.comparison.net,
              )}
              source="Shopify snapshot"
            />
            <Metric
              label="Paid orders"
              value={formatNumber(saved.snapshot.current.orders)}
              comparison={changeLabel(
                saved.snapshot.current.orders,
                saved.snapshot.comparison.orders,
              )}
              source="Shopify snapshot"
            />
          </div>
          {saved.snapshot.findings.map((finding) => (
            <section className={styles.reviewItem} key={finding.key}>
              <h3>{finding.title}</h3>
              <p>{finding.summary}</p>
              <p>
                <strong>Suggested check: </strong>
                {finding.action}
              </p>
              {finding.limitations.length ? (
                <ul>
                  {finding.limitations.map((value) => (
                    <li key={value}>{value}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          {!saved.snapshot.findings.length ? (
            <p>
              No finding crossed a supported threshold in this saved snapshot.
            </p>
          ) : null}
        </ReviewPanel>
      ) : null}
    </div>
  );
}
function Metric({
  label,
  value,
  comparison,
  source,
}: {
  label: string;
  value: string;
  comparison: string;
  source: string;
}) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{comparison}</small>
      <small>{source}</small>
    </div>
  );
}
