import type { CSSProperties } from "react";
import Link from "next/link";
import { formatPercent } from "../analytics.formatters";
import { formatMoney } from "@/shared/lib/format";
import styles from "./MappingCoveragePanel.module.css";

function boundedPercent(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function MappingCoveragePanel({
  coverage,
  exactMappedSpend,
  unmappedSpend,
  totalSpend,
  currency,
}: {
  coverage: number;
  exactMappedSpend: number;
  unmappedSpend: number;
  totalSpend: number;
  currency: string;
}) {
  const normalized = boundedPercent(coverage);
  const degrees = normalized * 360;
  const tone = normalized >= 0.85 ? "strong" : normalized >= 0.65 ? "watch" : "weak";
  const status = tone === "strong" ? "Most spend is mapped" : tone === "watch" ? "Some spend still needs mapping" : "A large share still needs mapping";
  const unexplainedShare = totalSpend > 0 ? unmappedSpend / totalSpend : 0;
  const ringStyle = { "--mapping-angle": `${degrees}deg` } as CSSProperties;

  return (
    <section className={`v1-data-surface ${styles.root}`} aria-label="Product mapping coverage">
      <div className={styles.header}>
        <div>
          <span className={styles.kicker}>Product mapping coverage</span>
          <h2>{formatPercent(normalized)} of Meta spend is tied to specific Shopify products</h2>
          <p>
            Only exact or merchant-confirmed mappings are counted. Shared, ambiguous and unmapped ads stay separate instead of being divided between products by guesswork.
          </p>
        </div>
        <Link className="secondary-button" href="/app/mappings">Review mappings</Link>
      </div>

      <div className={styles.body}>
        <div className={styles.scoreColumn}>
          <div
            className={`${styles.ring} ${styles[tone]}`}
            style={ringStyle}
            role="img"
            aria-label={`${formatPercent(normalized)} of Meta spend is mapped to Shopify products`}
          >
            <div className={styles.ringInner}>
              <strong>{formatPercent(normalized)}</strong>
              <span>mapped</span>
            </div>
          </div>
          <div className={styles.statusCopy}>
            <strong>{status}</strong>
            <span>{formatPercent(unexplainedShare)} is still unmapped or shared across products.</span>
          </div>
        </div>

        <div className={styles.explanation}>
          <div className={styles.metricGrid}>
            <div>
              <span>Mapped to products</span>
              <strong>{formatMoney(exactMappedSpend, currency)}</strong>
              <small>Safe to use in product-level comparisons</small>
            </div>
            <div>
              <span>Not tied to one product</span>
              <strong>{formatMoney(unmappedSpend, currency)}</strong>
              <small>Shared or unmapped spend kept separate</small>
            </div>
            <div>
              <span>Total Meta spend</span>
              <strong>{formatMoney(totalSpend, currency)}</strong>
              <small>Current period in {currency}</small>
            </div>
          </div>

          <div className={styles.coverageTrack} aria-hidden="true">
            <div className={styles.covered} style={{ width: `${normalized * 100}%` }} />
          </div>
          <div className={styles.legend}>
            <span><i className={styles.coveredDot} />Mapped to a product</span>
            <span><i className={styles.unmappedDot} />Unmapped or shared</span>
          </div>

          <div className={styles.callout}>
            <div aria-hidden="true">↗</div>
            <p>
              <strong>Why this matters:</strong> product profitability and Product × Ads decisions get more reliable as more spend is mapped to a single product.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
