"use client";

import { useComparedTo, useComparisonShown } from "./comparison";
import { changeLabel, changeText, changeTone, type Formatter, type Metric } from "./metric";

/* The change against the previous period, coloured by which direction is good: green when it moved the good way, red when it moved the other way,
   grey when flat. The words and the arrow say the same thing, so colour is never the only cue. No previous period means no chip, never "0%". */
export function ChangeChip({ metric, format, showEmpty = false }: { metric: Pick<Metric, "change" | "goodWhen">; format: Formatter; showEmpty?: boolean }) {
  const shown = useComparisonShown(), against = useComparedTo(), change = metric.change;
  if (!shown) return null;
  if (!change) return showEmpty ? <span className="mx-change" data-tone="flat" data-empty="true">No previous data</span> : null;
  const tone = changeTone(metric);
  const arrow = change.absolute > 0 ? "▲" : change.absolute < 0 ? "▼" : "–";
  return (
    <span className="mx-change" data-tone={tone} aria-label={changeLabel(metric, format, against)}>
      <span aria-hidden="true">{arrow} {tone === "flat" && change.absolute === 0 ? "0%" : changeText(change, format).replace(/^[+−]/, "")}</span>
    </span>
  );
}
