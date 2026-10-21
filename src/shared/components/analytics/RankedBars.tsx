import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import type { ReactNode } from "react";

export function RankedBars({
  items,
  empty = "No ranked data is available.",
}: {
  items: Array<{
    label: string;
    productId?: string;
    value: number;
    displayValue?: ReactNode;
    meta?: ReactNode;
    tone?: "commerce" | "paid" | "profit" | "warning" | "danger" | "info";
  }>;
  empty?: string;
}) {
  if (!items.length) return <div className="v3-chart-empty">{empty}</div>;
  const safeValues = items.map((item) => Number.isFinite(item.value) ? Math.max(0, item.value) : 0);
  const max = Math.max(...safeValues, 1);

  return (
    <div className="v3-ranked-bars">
      {items.map((item, index) => {
        const safeValue = safeValues[index] ?? 0;
        const width = safeValue <= 0 ? 0 : Math.max(3, (safeValue / max) * 100);
        return (
          <div className="v3-ranked-row" key={`${item.label}-${index}`}>
            <div className="v3-ranked-copy">
              <span className="v3-ranked-position">{index + 1}</span>
              <div><strong>{item.productId ? <ProductIdentity productId={item.productId} title={item.label} /> : item.label}</strong>{item.meta ? <small>{item.meta}</small> : null}</div>
              <b>{item.displayValue ?? (Number.isFinite(item.value) ? item.value.toLocaleString() : "—")}</b>
            </div>
            <div className="v3-ranked-track" aria-hidden="true">
              <i className={`v3-ranked-fill v3-bar-${item.tone ?? "info"}`} style={{ width: `${width}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
