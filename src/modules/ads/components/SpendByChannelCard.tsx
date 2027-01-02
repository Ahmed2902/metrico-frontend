import type { ReactNode } from "react";
import { Card, ChannelMark, Sparkline, UnknownValue } from "@/shared/design-system";
import { GaugeCard } from "@/shared/design-system/kit";
import type { Channel } from "@/modules/demo-data/types";

export const CHANNEL_COLOR: Record<Channel, string> = { meta: "var(--mx-chart-1)", tiktok: "var(--mx-chart-4)", google: "var(--mx-chart-2)" };

export type ChannelSpend = {
  channel: Channel; label: string;
  /** Null when it is not fully known: Unknown, never 0, and not part of the half circle. */ spend: number | null;
  /** The platform's own ROAS. Null when it reports none. */ roas: number | null;
  /** What the platform says it drove, in words. */ detail?: ReactNode; /** For example "At least EGP 200". */ note?: string | null; daily?: number[];
};
const unknown = <UnknownValue />;

/* Ad spend by platform: a half circle of the known spend, and one tile per platform with its spend, the platform's own ROAS and what it reports. Platform-reported numbers stay apart from Shopify. */
export function SpendByChannelCard({ rows, format, total, totalLabel }: { rows: ChannelSpend[]; format: (n: number) => string; total: string; totalLabel: string }) {
  const known = rows.filter((r) => r.spend !== null && r.spend > 0);
  return (
    <Card title="Spend by channel" money>
      <div className="mx-chspend" data-testid="spend-by-channel">
        {known.length ? (
          <GaugeCard
            legend={false}
            ariaLabel={`Ad spend by channel: ${known.map((r) => `${r.label} ${format(r.spend!)}`).join(", ")}`}
            centerValue={total} centerLabel={totalLabel} formatValue={format}
            items={known.map((r) => ({ key: r.channel, label: r.label, value: r.spend!, share: null, display: format(r.spend!), color: CHANNEL_COLOR[r.channel] }))}
          />
        ) : <div data-testid="spend-by-channel-empty"><GaugeCard legend={false} ariaLabel="Ad spend by channel: no known spend" centerValue="—" centerLabel="No known spend yet" formatValue={format} items={[]} /></div>}
        <ul className="mx-chspend-tiles" aria-label="Spend and platform-reported ROAS by channel">
          {rows.map((r) => (
            <li key={r.channel} data-channel={r.channel}>
              <ChannelMark channel={r.channel} size={30} />
              <span className="mx-chspend-main"><strong>{r.label} spend</strong><span className="mx-chspend-value">{r.spend === null ? unknown : format(r.spend)}</span></span>
              {r.daily && r.daily.length > 1 ? <span className="mx-chspend-spark"><Sparkline values={r.daily} height={22} color={CHANNEL_COLOR[r.channel]} /></span> : <span />}
              <span className="mx-chspend-roas"><strong>{r.roas === null ? unknown : `${r.roas.toFixed(2)}×`}</strong><span>ROAS</span></span>
              {r.note || r.detail ? <span className="mx-chspend-detail">{r.note ? <>{r.note}{r.detail ? " · " : ""}</> : null}{r.detail}</span> : null}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
