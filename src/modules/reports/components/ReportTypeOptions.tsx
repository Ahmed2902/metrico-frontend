import { REPORT_GROUPS, isMonthReport, typeLabel } from "../report-snapshots.model";

/** The kinds of report to choose from, under the same headings as the ready-made ones. */
export function ReportTypeOptions({ withPnl = true, keep }: { /** The store has the profit and loss. */ withPnl?: boolean; /** The one that is chosen already stays. */ keep?: string }) {
  return <>{REPORT_GROUPS.map((g) => <optgroup key={g.id} label={g.label}>{g.types.filter((t) => withPnl || t === keep || !isMonthReport(t)).map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</optgroup>)}</>;
}
