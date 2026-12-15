import Link from "next/link";
import type { ReactNode } from "react";
import { RestrictedValue } from "../Restricted";
import { ConnectCourierPrompt, StateBadge, UnknownValue } from "../ValueStates";
import { Sparkline } from "../Visuals";
import { moneyAllowed } from "@/shared/lib/money-access";
import { ChangeChip } from "./ChangeChip";
import { SourceMarks } from "./SourceMarks";
import { isUnknown, knownPoints, STATE_LABEL, STATE_TONE, type Formatter, type Metric } from "./metric";

export type MetricCardProps = {
  label: string;
  metric: Metric;
  format: Formatter;
  /** What the share is a share of, for the line "78.1% of sales". */
  shareLabel?: string;
  /** Why the number is not known, in plain words. Shown under "Unknown". */
  unknownReason?: ReactNode;
  /** A number that only exists with a courier. Without one, the card says so inside itself instead of disappearing. */
  courierOnly?: boolean;
  courierConnected?: boolean;
  /** The card is about money: roles that may not see money get one plain state and nothing else. */
  money?: boolean;
  href?: string;
  /** False when the comparison is switched off: no change chip, no previous value. Default true. */
  comparison?: boolean;
  /** Larger value and sparkline, for the hero row. */
  size?: "default" | "hero";
};

/* KPI card, compact: label, value, state badge, the change chip coloured by goodWhen and a sparkline. The secondary detail (the previous value, the share, the source
   marks) is not extra text on the card: it appears on hover or keyboard focus, and is always there for assistive technology.
   An unknown value reads "Unknown" with the reason, never 0. Nothing is calculated here: it all comes from the metric. */
export function MetricCard({ label, metric, format, shareLabel, unknownReason, courierOnly = false, courierConnected = true, money = false, href, comparison = true, size = "default" }: MetricCardProps) {
  if (money && !moneyAllowed()) {
    return <div className="mx-metric" data-restricted="true"><span className="mx-metric-label">{label}</span><strong className="mx-metric-value"><RestrictedValue /></strong></div>;
  }
  const needsCourier = courierOnly && !courierConnected;
  const unknown = isUnknown(metric);
  const stateKey = metric.state === "MEASURED" || metric.state === "UNKNOWN" ? null : metric.state;
  const points = metric.series ? knownPoints(metric.series.current) : [];
  const hasMore = !needsCourier && !unknown && ((comparison && metric.previous !== null) || metric.share !== null || metric.sources.length > 0);
  const body = (
    <>
      <span className="mx-metric-head">
        <span className="mx-metric-label">{label}</span>
        {!needsCourier && stateKey ? <StateBadge tone={STATE_TONE[stateKey]}>{STATE_LABEL[stateKey]}</StateBadge> : null}
        {!needsCourier ? <SourceMarks sources={metric.sources} /> : null}
      </span>
      {needsCourier ? (
        <strong className="mx-metric-value" data-value-state="connect-courier"><ConnectCourierPrompt /></strong>
      ) : unknown ? (
        <>
          <strong className="mx-metric-value"><UnknownValue /></strong>
          {metric.knownValue !== null ? <span className="mx-metric-sub" data-testid="metric-known">At least {format(metric.knownValue)}</span> : null}
          {unknownReason ? <span className="mx-metric-sub" data-testid="metric-reason">{unknownReason}</span> : null}
        </>
      ) : (
        <>
          <strong className="mx-metric-value">{format(metric.value as number)}</strong>
          {comparison ? <ChangeChip metric={metric} format={format} showEmpty /> : null}
          {points.length > 1 ? <span className="mx-metric-spark"><Sparkline values={points} height={size === "hero" ? 36 : 24} /></span> : null}
          {hasMore ? (
            <span className="mx-metric-more">
              {comparison && metric.previous !== null ? <span>Previous {format(metric.previous)}</span> : null}
              {metric.share !== null ? <span data-testid="metric-share">{`${Number(metric.share.toFixed(1))}%`}{shareLabel ? ` of ${shareLabel}` : ""}</span> : null}
            </span>
          ) : null}
        </>
      )}
    </>
  );
  const props = { className: "mx-metric", "data-size": size, "data-unknown": unknown || needsCourier || undefined, "data-more": hasMore || undefined } as const;
  return href && !needsCourier ? <Link {...props} href={href}>{body}</Link> : <div {...props} tabIndex={hasMore ? 0 : undefined}>{body}</div>;
}
