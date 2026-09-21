import type { ReactNode } from "react";

export function RankedBars({
  items,
  empty = "No ranked data is available.",
}: {
  items: Array<{
    label: string;
    value: number;
    displayValue?: ReactNode;
    meta?: ReactNode;
    tone?: "commerce" | "paid" | "profit" | "warning" | "danger" | "info";
  }>;
  empty?: string;
}) {
  if (!items.length) return <div className="v3-chart-empty">{empty}</div>;
  const max = Math.max(...items.map((item) => Math.max(0, item.value)), 1);

  return (
    <div className="v3-ranked-bars">
      {items.map((item, index) => (
        <div className="v3-ranked-row" key={`${item.label}-${index}`}>
          <div className="v3-ranked-copy">
            <span className="v3-ranked-position">{index + 1}</span>
            <div><strong>{item.label}</strong>{item.meta ? <small>{item.meta}</small> : null}</div>
            <b>{item.displayValue ?? item.value.toLocaleString()}</b>
          </div>
          <div className="v3-ranked-track"><i className={`v3-ranked-fill v3-bar-${item.tone ?? "info"}`} style={{ width: `${Math.max(3, (Math.max(0, item.value) / max) * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}
