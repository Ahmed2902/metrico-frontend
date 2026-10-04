import { formatPercent } from "../analytics.formatters";
import type { ProfitabilityMetrics } from "../analytics.types";
import { formatMoney } from "@/shared/lib/format";
import styles from "./ProfitabilityBridge.module.css";

type BridgeRow = {
  key: string;
  label: string;
  value: number;
  displayValue: number;
  kind: "revenue" | "cost" | "subtotal" | "result";
  detail: string;
};

function clampPercent(value: number) {
  return Math.max(4, Math.min(100, value));
}

export function ProfitabilityBridge({
  data,
  currency,
}: {
  data: ProfitabilityMetrics;
  currency: string;
}) {
  const contributionAvailable =
    data.cogs != null &&
    data.contributionBeforeAds != null &&
    data.contributionAfterAds != null;

  const marginAfterAds =
    contributionAvailable && data.netProductRevenue !== 0
      ? data.contributionAfterAds! / data.netProductRevenue
      : null;

  if (!contributionAvailable) {
    return (
      <section className={`v1-data-surface ${styles.root}`} aria-label="Profitability bridge">
        <div className={styles.header}>
          <div>
            <span className={styles.kicker}>Economics</span>
            <h2>Revenue to contribution after ads</h2>
            <p>
              Metrico needs complete product-cost coverage before it can show a trustworthy contribution bridge.
            </p>
          </div>
          <div className={styles.coverageCard}>
            <span>Cost coverage</span>
            <strong>{formatPercent(data.costCoverage)}</strong>
            <small>Shopify product cost evidence</small>
          </div>
        </div>
        <div className={styles.unavailable}>
          <div className={styles.unavailableIcon} aria-hidden="true">↗</div>
          <div>
            <strong>Profitability is intentionally withheld.</strong>
            <p>
              Revenue and ad spend remain available, but Metrico will not manufacture a margin estimate while product costs are incomplete.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const rows: BridgeRow[] = [
    {
      key: "revenue",
      label: "Net product revenue",
      value: Math.abs(data.netProductRevenue),
      displayValue: data.netProductRevenue,
      kind: "revenue",
      detail: "Shopify product revenue after linked refunds",
    },
    {
      key: "cogs",
      label: "COGS",
      value: Math.abs(data.cogs!),
      displayValue: -Math.abs(data.cogs!),
      kind: "cost",
      detail: "Covered Shopify unit costs",
    },
    {
      key: "before-ads",
      label: "Contribution before ads",
      value: Math.abs(data.contributionBeforeAds!),
      displayValue: data.contributionBeforeAds!,
      kind: "subtotal",
      detail: "Revenue less covered product costs",
    },
    {
      key: "ad-spend",
      label: "Meta spend",
      value: Math.abs(data.adSpend),
      displayValue: -Math.abs(data.adSpend),
      kind: "cost",
      detail: "Same-currency paid demand in this window",
    },
    {
      key: "after-ads",
      label: "Contribution after ads",
      value: Math.abs(data.contributionAfterAds!),
      displayValue: data.contributionAfterAds!,
      kind: "result",
      detail: "Contribution before ads less paid-media spend",
    },
  ];

  const max = Math.max(1, ...rows.map((row) => row.value));

  return (
    <section className={`v1-data-surface ${styles.root}`} aria-label="Profitability bridge">
      <div className={styles.header}>
        <div>
          <span className={styles.kicker}>Economics</span>
          <h2>Revenue to contribution after ads</h2>
          <p>
            A Shopify-first money bridge: what the store generated, what product costs consumed, what Meta spent, and what remains before operating expenses.
          </p>
        </div>
        <div className={styles.headlineMetric}>
          <span>Contribution after ads</span>
          <strong className={data.contributionAfterAds! < 0 ? styles.negative : undefined}>
            {formatMoney(data.contributionAfterAds!, currency)}
          </strong>
          <small>{marginAfterAds == null ? "Margin unavailable" : `${formatPercent(marginAfterAds)} of net product revenue`}</small>
        </div>
      </div>

      <div className={styles.bridge} role="img" aria-label="Revenue, costs, ad spend, and contribution after ads">
        {rows.map((row) => {
          const width = clampPercent((row.value / max) * 100);
          const negativeResult = row.kind === "result" && row.displayValue < 0;
          return (
            <div className={styles.row} key={row.key}>
              <div className={styles.rowLabel}>
                <span>{row.label}</span>
                <small>{row.detail}</small>
              </div>
              <div className={styles.visualColumn}>
                <div className={styles.track}>
                  <div
                    className={`${styles.bar} ${styles[row.kind]} ${negativeResult ? styles.negativeBar : ""}`}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
              <strong className={row.displayValue < 0 ? styles.negative : undefined}>
                {formatMoney(row.displayValue, currency)}
              </strong>
            </div>
          );
        })}
      </div>

      <div className={styles.footer}>
        <div>
          <span>Cost coverage</span>
          <strong>{formatPercent(data.costCoverage)}</strong>
        </div>
        <div>
          <span>Ad spend share of revenue</span>
          <strong>{data.netProductRevenue ? formatPercent(data.adSpend / data.netProductRevenue) : "—"}</strong>
        </div>
        <p>Contribution after ads is not net profit; payroll, shipping, payment fees, taxes and other operating costs are not deducted here.</p>
      </div>
    </section>
  );
}
