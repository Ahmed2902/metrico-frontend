"use client";

import { useState, type ReactNode } from "react";
import { DataTable } from "../Components";
import { Drawer } from "../Interactive";
import { UnknownValue } from "../ValueStates";
import { ChangeChip } from "./ChangeChip";
import { isUnknown, type Formatter, type Metric } from "./metric";

export type RankedItem = { key: string; label: ReactNode; /** Plain text for the full table. */ name: string; metric: Metric; leading?: ReactNode; /** A quiet line under the bar. */ detail?: ReactNode };

/* Top N rows, each with a bar, its value and its change. "Show all" opens the full table. Rows are in the order the API sent: nothing is re-ranked here.
   An unknown value has no bar and reads "Unknown". Clicking a row (when `onSelect` is given) opens that row's detail. */
export function RankedList({ items, format, ariaLabel, topN = 5, shareLabel, onSelect, showAllLabel = "Show all" }: { items: RankedItem[]; format: Formatter; ariaLabel: string; topN?: number; shareLabel?: string; onSelect?: (key: string) => void; showAllLabel?: string }) {
  const [all, setAll] = useState(false);
  const shown = items.slice(0, topN);
  const top = Math.max(1, ...items.map((i) => (i.metric.value ?? 0)));
  return (
    <div className="mx-ranked">
      <ol className="mx-ranked-list" aria-label={ariaLabel}>
        {shown.map((item) => {
          const row = (
            <>
              {item.leading ? <span className="mx-ranked-lead">{item.leading}</span> : null}
              <span className="mx-ranked-body">
                <span className="mx-ranked-top"><span className="mx-ranked-label">{item.label}</span><span className="mx-ranked-value">{isUnknown(item.metric) ? <UnknownValue /> : format(item.metric.value as number)}</span></span>
                <span className="mx-ranked-track" aria-hidden="true"><span style={{ inlineSize: isUnknown(item.metric) ? "0%" : `${Math.max(2, Math.min(100, ((item.metric.value as number) / top) * 100))}%` }} /></span>
                {item.detail ? <span className="mx-note">{item.detail}</span> : null}
              </span>
              <ChangeChip metric={item.metric} format={format} />
            </>
          );
          return <li key={item.key}>{onSelect ? <button type="button" className="mx-ranked-row" onClick={() => onSelect(item.key)} aria-label={`Open details for ${item.name}`}>{row}</button> : <div className="mx-ranked-row">{row}</div>}</li>;
        })}
      </ol>
      {items.length > topN ? <button type="button" className="mx-button mx-button-ghost" onClick={() => setAll(true)}>{showAllLabel} ({items.length})</button> : null}
      <Drawer open={all} onClose={() => setAll(false)} title={ariaLabel}>
        <DataTable
          caption={`${ariaLabel}, all rows`}
          rows={items}
          rowKey={(i) => i.key}
          columns={[
            { key: "n", header: "Name", render: (i) => i.name },
            { key: "v", header: "Value", align: "end", render: (i) => (isUnknown(i.metric) ? <UnknownValue /> : format(i.metric.value as number)) },
            { key: "c", header: "Change", align: "end", render: (i) => <ChangeChip metric={i.metric} format={format} showEmpty /> },
            { key: "s", header: shareLabel ? `Share of ${shareLabel}` : "Share", align: "end", render: (i) => (i.metric.share === null ? "" : `${Number(i.metric.share.toFixed(1))}%`) },
          ]}
        />
      </Drawer>
    </div>
  );
}
