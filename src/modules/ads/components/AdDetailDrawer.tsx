"use client";

import { guardMoney } from "@/shared/lib/money-access";
import { ChannelMark, Drawer, CreativeThumb } from "@/shared/design-system";
import { AdPicture } from "./AdPicture";
import { inCurrency, rowCurrency, type AdRow } from "../ad-manager.model";

const PLATFORM = { meta: "Meta", tiktok: "TikTok", google: "Google Ads" } as const;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${Number(n.toFixed(1))}%`;
const dash = <span className="mx-unknown" data-value-state="unknown">—</span>;

/* One ad or campaign opened from the ad manager or the creatives table: its artwork, the headline numbers and every figure the platform reports for it. Platform numbers only, never Shopify's. */
export function AdDetailDrawer({ row, currency, onClose, extra }: { row: AdRow | null; currency: string; onClose: () => void; /** More about this row, under the headline numbers. */ extra?: (row: AdRow) => React.ReactNode }) {
  const money = guardMoney((n: number) => inCurrency(n, rowCurrency(row, currency)));
  const money2 = guardMoney((n: number) => inCurrency(n, rowCurrency(row, currency), 2));
  const cell = (v: number | null | undefined, f: (n: number) => string) => (v === null || v === undefined ? dash : f(v));
  const rows: [string, React.ReactNode][] = row ? [
    ["Spend", money(row.spend)], ["Purchase value", cell(row.revenue, money)], ["ROAS", cell(row.roas, (n) => `${n.toFixed(2)}×`)], ["CTR", cell(row.ctr, pct)],
    ["Cost per link click", cell(row.costPerClick, money2)], ["CPM", cell(row.cpm, money2)], ["Avg. order", cell(row.avgOrder, money2)], ["Click → cart", cell(row.atcRate, pct)],
    ["Purchases", cell(row.results, n0)], ["3-sec view rate", cell(row.viewRate3s, pct)], ["Hold rate", cell(row.holdRate, pct)], ["Outbound CTR", cell(row.outboundCtr, pct)],
    ["Click → purchase", cell(row.clickToPurchase, pct)], ["Impressions", cell(row.impressions, n0)], ["Reach", cell(row.reach, n0)], ["Frequency", cell(row.frequency, (n) => n.toFixed(2))],
  ] : [];
  return (
    <Drawer open={row !== null} onClose={onClose} title={row?.name ?? "Ad"}>
      {row ? (
        <div className="mx-stack" data-testid="ad-drawer">
          <div className="mx-adrawer-head">
            <AdPicture className="mx-adrawer-art" src={row.imageUrl} names={[row.name]} alt={`${row.name} in the ad`} fallback={row.productId ? <CreativeThumb productId={row.productId} productTitle={row.productTitle} channel={row.channel} name={row.name} video={row.kind === "video"} size="lg" /> : <span className="mx-adrawer-art" data-empty="true" role="img" aria-label="No artwork from the platform">{row.kind === "video" ? "▶" : "▣"}</span>} />
            <div className="mx-adrawer-kpis">
              <div><span>Spend</span><strong>{money(row.spend)}</strong></div>
              <div><span>ROAS</span><strong>{cell(row.roas, (n) => `${n.toFixed(2)}×`)}</strong></div>
              <div><span>Live for</span><strong>{row.daysLive ? `${row.daysLive} days` : dash}</strong></div>
              <div><span>Status</span><strong>{row.status === "ACTIVE" ? "Active" : "Paused"}</strong></div>
            </div>
          </div>
          <p style={{ margin: 0 }}><ChannelMark channel={row.channel} size={18} /> {PLATFORM[row.channel]}{row.productTitle ? ` · ${row.productTitle}` : ""} · <span style={{ textTransform: "capitalize" }}>{row.kind}</span></p>
          {extra?.(row)}
          <h3 className="mx-section-title">Every number</h3>
          <dl className="mx-adrawer-grid">
            {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <p className="mx-note" style={{ margin: 0 }}>What the platform reports. Results and revenue are the platform&apos;s own attribution, not your Shopify orders. Read only: nothing here changes anything on the platform.</p>
        </div>
      ) : null}
    </Drawer>
  );
}
