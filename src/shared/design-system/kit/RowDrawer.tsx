"use client";

import type { ReactNode } from "react";
import { Drawer } from "../Interactive";
import { UnknownValue } from "../ValueStates";
import { ChangeChip } from "./ChangeChip";
import { CompareChart } from "./CompareChart";
import { isUnknown, type Formatter, type Metric } from "./metric";

/* Side drawer for one table row: its daily chart against the previous period, then that row's breakdown. Opens from a row click and closes with Escape or Close. */
export function RowDrawer({ open, onClose, title, metric, format, chartLabel, breakdown, children }: { open: boolean; onClose: () => void; title: string; metric: Metric; format: Formatter; chartLabel: string; breakdown?: { label: string; metric?: Metric; format?: Formatter; /** A plain value instead of a metric, for example a city. */ text?: string }[]; children?: ReactNode }) {
  return (
    <Drawer open={open} onClose={onClose} title={title}>
      <div className="mx-stack" data-testid="row-drawer">
        <div className="mx-rowdrawer-head">
          <strong className="mx-rowdrawer-value">{isUnknown(metric) ? <UnknownValue /> : format(metric.value as number)}</strong>
          {isUnknown(metric) ? null : <ChangeChip metric={metric} format={format} showEmpty />}
        </div>
        {metric.series ? <CompareChart series={metric.series} format={format} ariaLabel={chartLabel} /> : <p className="mx-note" style={{ margin: 0 }}>No daily figures for this row.</p>}
        {breakdown?.length ? (
          <dl className="mx-rowdrawer-breakdown">
            {breakdown.map((line) => {
              const f = line.format ?? format;
              return <div key={line.label}><dt>{line.label}</dt><dd>{line.text !== undefined ? line.text : !line.metric || isUnknown(line.metric) ? <UnknownValue /> : f(line.metric.value as number)}</dd></div>;
            })}
          </dl>
        ) : null}
        {children}
      </div>
    </Drawer>
  );
}
