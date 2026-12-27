import { useAnimatedNumber } from "../useAnimatedNumber";
import Link from "next/link";
import type { ReactNode } from "react";
import { RestrictedValue } from "../Restricted";
import { ConnectCourierPrompt, UnknownValue } from "../ValueStates";
import { Sparkline } from "../Visuals";
import { moneyAllowed } from "@/shared/lib/money-access";
import { ChangeChip } from "./ChangeChip";
import { useComparisonShown } from "./comparison";
import { SourceMarks } from "./SourceMarks";
import { isUnknown, knownPoints, type Formatter, type Metric } from "./metric";

export type MetricCardProps = {
  label: string;
  metric: Metric;
  format: Formatter;
  /** What the share is a share of, for the line "78.1% of sales". */
  shareLabel?: string;
  /** Why the number is not known, in plain words. Shown under "Unknown". */
  unknownReason?: ReactNode;
  /** A short line that must always be readable with the number, such as what it counts. */
  note?: ReactNode;
  /** A number that only exists with a courier. Without one, the card says so inside itself instead of disappearing. */
  courierOnly?: boolean;
  courierConnected?: boolean;
  /** The card is about money: roles that may not see money get one plain state and nothing else. */
  money?: boolean;
  href?: string;
  /** False when the comparison is switched off: no change chip, no previous value. Default true. */
  comparison?: boolean;
  /** A small picture for the number, on its own tile. Decoration: the label says what it is. */
  icon?: ReactNode;
  /** Larger value and sparkline, for the hero row. */
  size?: "default" | "hero";
};

/* KPI card, compact: label, value, the change chip coloured by goodWhen and a sparkline. The secondary detail (the previous value, the share, the source
   marks) is not extra text on the card: it appears on hover or keyboard focus, and is always there for assistive technology.
   An unknown value reads "Unknown" with the reason, never 0. The metric's state is part of the API contract and is not drawn: no Estimated, Assumed or Courier-confirmed badge, and no "At least". Nothing is calculated here: it all comes from the metric. */
/** The figure, gliding to its new value when the range changes. */
function AnimatedValue({ value, format }: { value: number; format: (n: number) => string }) {
  return <>{format(useAnimatedNumber(value))}</>;
}

export function MetricCard({ label, metric, format, shareLabel, unknownReason, note, courierOnly = false, courierConnected = true, money = false, href, comparison: wanted = true, icon, size = "default" }: MetricCardProps) {
  const comparison = useComparisonShown() && wanted;
  if (money && !moneyAllowed()) {
    return <div className="mx-metric" data-restricted="true">{icon ? <span className="mx-metric-icon" aria-hidden="true">{icon}</span> : null}<span className="mx-metric-label">{label}</span><strong className="mx-metric-value"><RestrictedValue /></strong></div>;
  }
  const needsCourier = courierOnly && !courierConnected;
  const unknown = isUnknown(metric);
  const points = metric.series ? knownPoints(metric.series.current) : [];
  const hasMore = !needsCourier && !unknown && ((comparison && metric.previous !== null) || metric.share !== null || metric.sources.length > 0);
  const body = (
    <>
      {icon ? <span className="mx-metric-icon" aria-hidden="true">{icon}</span> : null}
      <span className="mx-metric-head">
        <span className="mx-metric-label">{label}</span>
        {!needsCourier ? <SourceMarks sources={metric.sources} /> : null}
      </span>
      {needsCourier ? (
        <strong className="mx-metric-value" data-value-state="connect-courier"><ConnectCourierPrompt /></strong>
      ) : unknown ? (
        <>
          <strong className="mx-metric-value"><UnknownValue /></strong>
          {unknownReason ? <span className="mx-metric-sub" data-testid="metric-reason">{unknownReason}</span> : null}
        </>
      ) : (
        <>
          <span className="mx-metric-line"><strong className="mx-metric-value"><AnimatedValue value={metric.value as number} format={format} /></strong>
          {comparison ? <ChangeChip metric={metric} format={format} showEmpty /> : null}</span>
          {points.length > 1 ? <span className="mx-metric-spark"><Sparkline values={points} height={size === "hero" ? 36 : 24} /></span> : null}
          {hasMore ? (
            <span className="mx-metric-more">
              {comparison && metric.previous !== null ? <span>Previous {format(metric.previous)}</span> : null}
              {metric.share !== null ? <span data-testid="metric-share">{`${Number(metric.share.toFixed(1))}%`}{shareLabel ? ` of ${shareLabel}` : ""}</span> : null}
            </span>
          ) : null}
        </>
      )}
      {note && !needsCourier ? <span className="mx-metric-sub" data-testid="metric-note">{note}</span> : null}
    </>
  );
  const props = { className: "mx-metric", "data-size": size, "data-unknown": unknown || needsCourier || undefined, "data-more": hasMore || undefined } as const;
  return href && !needsCourier ? <Link {...props} href={href}>{body}</Link> : <div {...props} tabIndex={hasMore ? 0 : undefined}>{body}</div>;
}
