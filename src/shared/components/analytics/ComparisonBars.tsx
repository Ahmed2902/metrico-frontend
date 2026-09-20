import type { ReactNode } from "react";

export type ComparisonBarItem = {
  label: string;
  current: number;
  previous: number;
  currentLabel: ReactNode;
  previousLabel: ReactNode;
  tone?: "teal" | "blue" | "purple" | "amber" | "rose";
};

export function ComparisonBars({ items }: { items: ComparisonBarItem[] }) {
  const max = Math.max(1, ...items.flatMap((item) => [Math.abs(item.current), Math.abs(item.previous)]));
  return (
    <div className="stride-comparison-bars">
      {items.map((item) => (
        <div className="stride-comparison-row" key={item.label}>
          <div className="stride-comparison-label"><strong>{item.label}</strong><span>Current vs previous period</span></div>
          <div className="stride-comparison-track-wrap">
            <div className="stride-comparison-track"><i className={`current tone-${item.tone ?? "teal"}`} style={{ width: `${Math.max(2, Math.min(100, Math.abs(item.current) / max * 100))}%` }} /></div>
            <div className="stride-comparison-track previous"><i style={{ width: `${Math.max(2, Math.min(100, Math.abs(item.previous) / max * 100))}%` }} /></div>
          </div>
          <div className="stride-comparison-values"><strong>{item.currentLabel}</strong><span>{item.previousLabel}</span></div>
        </div>
      ))}
    </div>
  );
}
