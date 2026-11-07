"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { storeApi } from "@/shared/lib/store-api";

type Issue = { code: string; severity: "IMPROVE" | "CHECK"; message: string };
type ProductAudit = {
  id: string; title: string; handle: string | null; issueCount: number;
  catalogEvidenceAvailable: boolean; issues: Issue[]; limitations: string[];
};
type Referrals = {
  currency: string; total: { observedSessions: number; linkedOrders: number; linkedRevenue: number };
  bySource: Array<{ source: string; observedSessions: number; linkedOrders: number; linkedRevenue: number }>;
  truncated: boolean; sessionLimit: number; methodology: string; limitations: string[];
};
type GeoReport = {
  window: { days: number; from: string; to: string };
  store: { domain: string; shopifyConnected: boolean; lastShopifySync: string | null };
  catalog: { scannedProducts: number; truncated: boolean; checkedProductLimit: number;
    productsWithImprovements: number; productsWithIncompleteEvidence: number;
    products: ProductAudit[]; notes: string[] };
  referrals: Referrals;
};

const dateOptions = [7, 30, 90] as const;
const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);

export function GeoScreen() {
  const { store } = useSession();
  const [days, setDays] = useState<(typeof dateOptions)[number]>(30);
  const report = useApiResource<GeoReport>(
    store ? `geo:${store.id}:${days}` : null,
    () => storeApi<GeoReport>(store!.id, `/geo/overview?days=${days}`),
  );
  const data = report.data;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 text-[#24282d] sm:px-7 lg:py-10">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5e6470]">Shopify catalog and observed discovery</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">AI Discovery</h1>
          <p className="mt-3 text-sm leading-7 text-[#626873] sm:text-base">
            Find missing product facts and see identifiable visits from AI assistants. This is not a search ranking,
            citation count, or guarantee that an assistant will recommend your products.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-[#505661]">
          Referrals window
          <select className="rounded-xl border border-[#dfe1e4] bg-white px-4 py-2.5 text-sm"
            value={days} onChange={(event) => setDays(Number(event.target.value) as typeof days)}>
            {dateOptions.map((count) => <option key={count} value={count}>Last {count} days</option>)}
          </select>
        </label>
      </header>

      {!store ? <p className="rounded-xl border bg-white p-6">Open Metrico inside your authorized Shopify store to load this report.</p> : null}
      {report.loading && !data ? <p role="status" className="rounded-xl border bg-white p-6">Loading Shopify product and storefront evidence…</p> : null}
      {report.error ? <p role="alert" className="rounded-xl border border-[#e5c2c2] bg-white p-6 text-[#9f3434]">AI Discovery could not load: {report.error}</p> : null}
      {data ? (
        <>
          <section aria-label="Readiness and referral summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Active products checked", formatNumber(data.catalog.scannedProducts)],
              ["Products to improve", formatNumber(data.catalog.productsWithImprovements)],
              ["Identified AI sessions", formatNumber(data.referrals.total.observedSessions)],
              ["AI-referral linked orders", formatNumber(data.referrals.total.linkedOrders)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-[#e6e7e9] bg-white p-5">
                <p className="text-sm text-[#6d737d]">{label}</p>
                <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
              </div>
            ))}
          </section>

          <section className="rounded-2xl border border-[#e6e7e9] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Observed AI referral traffic</h2>
                <p className="mt-2 text-sm text-[#666c77]">Referrer and explicit UTM evidence from your own storefront sessions, not estimates of AI search impressions.</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#777b84]">Linked Shopify order value</p>
                <p className="mt-1 text-xl font-semibold">{money(data.referrals.total.linkedRevenue, data.referrals.currency)}</p>
              </div>
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-sm">
                <thead><tr className="border-b border-[#ececef] text-[#757b84]">
                  <th scope="col" className="px-3 py-3 font-medium">Identified source</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Sessions</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Linked orders</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Linked order value</th>
                </tr></thead>
                <tbody>{data.referrals.bySource.map((row) => (
                  <tr key={row.source} className="border-b border-[#f0f1f2] last:border-0">
                    <th scope="row" className="px-3 py-3 font-semibold">{row.source}</th>
                    <td className="px-3 py-3 text-right">{formatNumber(row.observedSessions)}</td>
                    <td className="px-3 py-3 text-right">{formatNumber(row.linkedOrders)}</td>
                    <td className="px-3 py-3 text-right">{money(row.linkedRevenue, data.referrals.currency)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <p className="mt-4 text-xs leading-6 text-[#777b84]">{data.referrals.methodology}</p>
          </section>

          <section className="rounded-2xl border border-[#e6e7e9] bg-white p-6">
            <h2 className="text-xl font-semibold">Product content readiness</h2>
            <p className="mt-2 text-sm leading-6 text-[#666c77]">
              Checks use synchronized Shopify catalog fields. They do not inspect your live theme, crawl rules,
              shopping eligibility or search placement. Fix product details inside Shopify.
            </p>
            {data.catalog.products.length ? (
              <div className="mt-6 space-y-3">
                {data.catalog.products.map((product) => (
                  <details key={product.id} className="rounded-xl border border-[#e4e5e8] p-4">
                    <summary className="cursor-pointer font-medium">
                      {product.title} <span className="ml-2 text-xs font-normal text-[#69707b]">{product.issueCount} improvements</span>
                    </summary>
                    <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[#5d646d]">
                      {product.issues.map((issue) => <li key={issue.code}>{issue.message}</li>)}
                      {product.limitations.map((note) => <li key={note}>{note}</li>)}
                    </ul>
                  </details>
                ))}
              </div>
            ) : <p className="mt-5 rounded-xl bg-[#f7f7f5] p-4 text-sm text-[#626873]">No specific improvement flags in the evaluated catalog sample.</p>}
          </section>

          <section aria-label="Measurement limitations" className="space-y-3 rounded-2xl border border-[#e6e7e9] bg-white p-6">
            <h2 className="text-lg font-semibold">Evidence and limitations</h2>
            {data.catalog.truncated ? <p className="text-sm text-[#8b5a17]">Catalog sample limited to {data.catalog.checkedProductLimit} active products.</p> : null}
            {data.referrals.truncated ? <p className="text-sm text-[#8b5a17]">Referral sample limited to {data.referrals.sessionLimit} recent sessions; counts are partial.</p> : null}
            <p className="text-sm text-[#626873]">{data.catalog.productsWithIncompleteEvidence} audited products had insufficient synchronized data for some checks.</p>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[#626873]">
              {[...data.catalog.notes, ...data.referrals.limitations].map((note) => <li key={note}>{note}</li>)}
            </ul>
            <p className="text-xs text-[#777b84]">Shopify sync: {data.store.lastShopifySync ? new Date(data.store.lastShopifySync).toLocaleString() : "not yet recorded"}.</p>
          </section>
        </>
      ) : null}
    </main>
  );
}
