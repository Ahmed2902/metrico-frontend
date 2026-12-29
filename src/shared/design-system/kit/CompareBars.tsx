import { UnknownValue } from "../ValueStates";
import { ChangeChip } from "./ChangeChip";
import { isUnknown, type Metric } from "./metric";

/** Amounts side by side as bars, each with its change against the previous period (for example cost per order by part, or shipping paid against courier fees). Each bar is its own metric: nothing is worked out here. */
export function CompareBars({ rows, format, ariaLabel = "Compared amounts" }: { rows: { key: string; label: string; metric: Metric }[]; format: (n: number) => string; ariaLabel?: string }) {
  const top = Math.max(1, ...rows.map((r) => r.metric.value ?? 0));
  return (
    <ul className="mx-comparebars" aria-label={ariaLabel}>
      {rows.map((r) => (
        <li key={r.key} data-key={r.key}>
          <span className="mx-comparebars-top"><span>{r.label}</span><strong>{isUnknown(r.metric) ? <UnknownValue /> : format(r.metric.value as number)}</strong></span>
          <span className="mx-comparebars-track" aria-hidden="true"><span style={{ inlineSize: isUnknown(r.metric) ? "0%" : `${Math.max(2, ((r.metric.value as number) / top) * 100)}%` }} /></span>
          <ChangeChip metric={r.metric} format={format} />
        </li>
      ))}
    </ul>
  );
}

