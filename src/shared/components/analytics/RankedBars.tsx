import type { ReactNode } from "react";

export type RankedBarItem = {
  label: string;
  value: number;
  displayValue: ReactNode;
  detail?: ReactNode;
  tone?: "teal" | "blue" | "purple" | "amber" | "rose";
};

export function RankedBars({ items, empty = "No ranked data is available." }: { items: RankedBarItem[]; empty?: string }) {
  const valid = items.filter((item) => Number.isFinite(item.value));
  if (!valid.length) return <p className="stride-chart-empty">{empty}</p>;
  const max = Math.max(1, ...valid.map((item) => Math.max(0, item.value)));

  return (
    <div className="stride-ranked-bars">
      {valid.map((item, index) => (
        <div className="stride-ranked-row" key={`${item.label}:${index}`}>
          <div className="stride-ranked-meta"><span>{item.label}</span><strong>{item.displayValue}</strong></div>
          <div className="stride-ranked-track"><i className={`tone-${item.tone ?? "teal"}`} style={{ width: `${Math.max(2, Math.min(100, Math.max(0, item.value) / max * 100))}%` }} /></div>
          {item.detail ? <small>{item.detail}</small> : null}
        </div>
      ))}
    </div>
  );
}
