"use client";

import Link from "next/link";
import { useState } from "react";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { stockForProduct } from "../merchant-intelligence";
import {
  useCommerceSnapshot,
  IntelligenceHeader,
  IntelligenceState,
  ReviewPanel,
  styles,
  useIntelligenceScope,
  type IntelligenceScope,
} from "./IntelligenceWorkspace";

export function BoughtTogetherScreen() {
  const scope = useIntelligenceScope();
  if (!scope.store) return null;
  return (
    <PairsWorkspace
      key={`${scope.store.id}:${scope.mode}:${scope.period.range.from}:${scope.period.range.to}`}
      scope={scope}
    />
  );
}
function PairsWorkspace({ scope }: { scope: IntelligenceScope }) {
  const resource = useCommerceSnapshot(scope);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const data = resource.error ? null : resource.data;
  const pair = data?.pairs.find((item) => `${item.a}:${item.b}` === selected);
  return (
    <div className={styles.page}>
      <IntelligenceHeader
        scope={scope}
        title="Find products worth pairing"
        description="See which products customers already buy together."
        channels={false}
        refresh={() => void resource.reload()}
        busy={resource.loading}
      />
      <p className={styles.note}>
        Based on Shopify orders · all channels.{" "}
        {scope.mode === "demo" ? "Demo Data is simulated and read-only." : null}
      </p>
      <IntelligenceState resource={resource} title="Product pairs" />
      {data ? (
        <>
          {!data.readiness.complete ? (
            <aside className={styles.notice} role="status">
              These suggestions use incomplete order history.{" "}
              {data.readiness.reason}
            </aside>
          ) : null}
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h2>Pairs worth reviewing</h2>
              <span className={styles.note}>
                {data.pairs.length} {data.pairs.length === 1 ? "pair" : "pairs"}
              </span>
            </div>
            {data.pairs.slice((page - 1) * 10, page * 10).map((item) => (
              <article className={styles.pairRow} key={`${item.a}:${item.b}`}>
                <div className={styles.pairProducts}>
                  <ProductIdentity productId={item.a} title={item.aTitle} />
                  <span className={styles.plus} aria-label="and">
                    +
                  </span>
                  <ProductIdentity productId={item.b} title={item.bTitle} />
                </div>
                <div className={styles.pairEvidence}>
                  <strong>Bought together in {item.orders} orders</strong>
                  <p>
                    {Number.isFinite(item.confidence)
                      ? `${(item.confidence * 100).toFixed(1)}%`
                      : "Unavailable"}{" "}
                    of qualifying orders containing {item.aTitle} also included{" "}
                    {item.bTitle}.
                  </p>
                  <small>
                    {stockForProduct(data, item.a)} ·{" "}
                    {stockForProduct(data, item.b)}
                  </small>
                </div>
                <button
                  className="secondary-button"
                  aria-label={`Review ${item.aTitle} with ${item.bTitle}`}
                  onClick={() => setSelected(`${item.a}:${item.b}`)}
                >
                  Review products
                </button>
              </article>
            ))}
            {!data.pairs.length ? (
              <StatePanel
                title="No sufficiently supported pairs yet"
                description="Pairs require at least 100 qualifying baskets, 10 shared orders, lift of 1.5 or more, and products available for sale. Try a longer period as your order history grows."
              />
            ) : null}
            {data.pairs.length > 10 ? (
              <footer className={styles.pagination}>
                <span>
                  Page {page} of {Math.ceil(data.pairs.length / 10)}
                </span>
                <button
                  className="secondary-button"
                  disabled={page === 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </button>
                <button
                  className="secondary-button"
                  disabled={page * 10 >= data.pairs.length}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </footer>
            ) : null}
          </section>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h2>What to try</h2>
            </div>
            <div className={styles.tips}>
              <p>
                Consider suggesting the second product on the first product’s
                page.
              </p>
              <p>Review current stock and pricing before testing a bundle.</p>
            </div>
          </section>
          <details className={styles.methodology}>
            <summary>How these pairs are selected</summary>
            <p>
              {data.basketCoverage.orders} qualifying orders analyzed;{" "}
              {data.basketCoverage.skippedLargeBaskets} baskets with more than
              50 products excluded. A suggestion requires at least 100
              qualifying baskets, 10 shared orders, and lift of 1.5 or more.
              Lift compares the observed pairing with what independent purchases
              would suggest.
            </p>
            <p>
              Order history: {data.window.from}–{data.window.to}. Stock labels
              use current trusted inventory, not historical stock.
            </p>
          </details>
        </>
      ) : null}
      <p className={styles.note}>
        Observed buying patterns do not guarantee extra sales. These are
        suggestions; Metrico has not created a bundle or changed your prices.
      </p>
      {pair && data ? (
        <ReviewPanel
          title="Review product pair"
          close={() => setSelected(null)}
        >
          <div className={styles.reviewPair}>
            <ProductIdentity productId={pair.a} title={pair.aTitle} />
            <ProductIdentity productId={pair.b} title={pair.bTitle} />
          </div>
          <div className={styles.next}>
            <strong>{pair.orders} shared orders</strong>
            <p>
              {(pair.confidence * 100).toFixed(1)}% of qualifying orders
              containing {pair.aTitle} also included {pair.bTitle}.
            </p>
          </div>
          <p>
            {pair.aTitle}: {stockForProduct(data, pair.a)}
          </p>
          <p>
            {pair.bTitle}: {stockForProduct(data, pair.b)}
          </p>
          <p>
            Review the product pages and current inventory before trying a
            cross-sell.
          </p>
          <div className={styles.reviewActions}>
            <Link
              className="secondary-button"
              href={scope.href(`/app/products/${pair.a}`)}
            >
              View {pair.aTitle}
            </Link>
            <Link
              className="secondary-button"
              href={scope.href(`/app/products/${pair.b}`)}
            >
              View {pair.bTitle}
            </Link>
          </div>
          <details className={styles.methodology}>
            <summary>Supporting evidence</summary>
            <p>
              {pair.orders} shared orders / {pair.baskets} qualifying baskets.
              Lift: {pair.lift.toFixed(2)}×.
            </p>
          </details>
        </ReviewPanel>
      ) : null}
    </div>
  );
}
