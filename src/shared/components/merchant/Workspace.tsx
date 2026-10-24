"use client";
import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  ANALYTICS_PERIOD_OPTIONS,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
export function useReportPeriod(live = false) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { store } = useSession();
  const timeZone = store?.ianaTimezone ?? "UTC";
  const parsedValue = analyticsPeriodFromSearchParams(params, timeZone);
  const preset = ANALYTICS_PERIOD_OPTIONS.find(
    (p) => p.key === params.get("period"),
  );
  const parsed =
    preset && preset.key !== "CUSTOM"
      ? { ...parsedValue, key: preset.key, label: preset.label }
      : parsedValue;
  const period =
    live && !params.get("from") && !params.get("to")
      ? { ...parsed, range: pixelLiveRange(timeZone, parsed.range.days ?? 30) }
      : parsed;
  const key = `${period.range.from}:${period.range.to}:${period.range.days}`;
  function change(next: AnalyticsPeriodSelection) {
    const query = applyAnalyticsPeriodToParams(
      new URLSearchParams(params.toString()),
      next,
    );
    query.set("period", next.key);
    query.delete("page");
    router.replace(`${pathname}?${query}`, { scroll: false });
  }
  return {
    period,
    key,
    range: period.range,
    control: (
      <AnalyticsPeriodSelect
        value={period}
        timeZone={timeZone}
        onChange={change}
      />
    ),
  };
}
export function WorkspacePage({
  title,
  description,
  actions,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`feature-page merchant-page workspace-page ${className}`}>
      <header className="workspace-heading">
        <div>
          <h1>{title}</h1>
          {description ? <p>{description}</p> : null}
        </div>
        {actions ? <div className="workspace-controls">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}
export function ReportPanel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`report-panel ${className}`} aria-label={title}>
      <header>
        <div>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
export type SummaryMetric = {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "neutral" | "info" | "warning" | "danger" | "success";
};
export function MetricStrip({ items }: { items: SummaryMetric[] }) {
  return (
    <dl
      className="metric-strip"
      style={{ "--metric-count": items.length } as React.CSSProperties}
    >
      {items.map((item) => (
        <div key={item.label} data-tone={item.tone ?? "neutral"}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
          {item.detail ? <small>{item.detail}</small> : null}
        </div>
      ))}
    </dl>
  );
}
export function ReportGrid({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`report-grid ${className}`}>{children}</div>;
}
export function PaginationControls({
  page,
  pages,
  total,
  busy,
  onChange,
}: {
  page: number;
  pages: number;
  total: number;
  busy?: boolean;
  onChange(page: number): void;
}) {
  return (
    <footer className="report-pagination">
      <span>
        {total} results · Page {page} of {Math.max(1, pages)}
      </span>
      <div>
        <button
          className="secondary-button"
          disabled={busy || page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </button>
        <button
          className="secondary-button"
          disabled={busy || page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Next
        </button>
      </div>
    </footer>
  );
}
