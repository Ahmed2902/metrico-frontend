"use client";

import { guardMoney } from "@/shared/lib/money-access";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, DsPageHeader, EmptyState, ScoreRing, StackedBar, Tabs, Value } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDataSource } from "@/modules/demo-data/scenario";
import { LiveDataQuality } from "./LiveDataQuality";
import { LiveReportLibrary } from "./LiveReportLibrary";
import { LiveReportSchedules } from "./LiveReportSchedules";
import { can } from "@/modules/team/roles";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { DataQualityGap, ReportItem, SavedView, ScheduleRow } from "@/modules/demo-data/types";
import { nextSend } from "@/modules/demo-data/reports";
import { useSession } from "@/modules/session/SessionProvider";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { carryFilters } from "@/shared/filters/shared-filters";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { parseRecipients, reportCsv, shareToken, shareUrl, validateSchedule } from "../report-tools";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const TABS = ["library", "views", "scheduled", "quality"] as const;
/** Decorative page preview for a report card: header, three number blocks and a trend, drawn from the report id so it is stable. */
function ReportPreview({ id, state }: { id: string; state: "complete" | "partial" | "estimated" }) {
  let seed = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const color = state === "complete" ? "var(--mx-accent)" : state === "partial" ? "var(--mx-chart-2)" : "var(--mx-chart-4)";
  const pts = Array.from({ length: 14 }, (_, i) => [12 + i * 15.5, 88 - (4 + rnd() * 22 + i * 0.9)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const bars = Array.from({ length: 3 }, () => 0.4 + rnd() * 0.55);
  return (
    <svg className="mx-report-preview" viewBox="0 0 240 110" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="110" fill="var(--mx-surface-subtle)" />
      <rect x="12" y="10" width="64" height="7" rx="3.5" fill="var(--mx-text)" opacity=".75" />
      <rect x="12" y="21" width="98" height="4" rx="2" fill="var(--mx-text-muted)" opacity=".5" />
      {bars.map((b, i) => (
        <g key={i}>
          <rect x={12 + i * 76} y="32" width="68" height="20" rx="5" fill="var(--mx-surface)" stroke="var(--mx-border)" />
          <rect x={18 + i * 76} y="38" width={36 * b} height="7" rx="3.5" fill={color} opacity=".9" />
        </g>
      ))}
      <polygon points={`12,92 ${line} 224,92`} fill={color} opacity=".12" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <line x1="12" x2="228" y1="94" y2="94" stroke="var(--mx-border)" />
    </svg>
  );
}

const COMPLETENESS = { complete: "success", partial: "warning", estimated: "warning" } as const;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ReportsHubScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  const { timeZone } = useSharedFilters();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "library";
  const library = useAreaData<ReportItem[]>("reports", (c) => c.reportLibrary());
  const views = useAreaData<SavedView[]>("reports", (c) => c.savedViews());
  const schedules = useAreaData<ScheduleRow[]>("reports", (c) => c.schedules());
  const quality = useAreaData<DataQualityGap[]>("reports", (c) => c.dataQuality());
  const key = `${store?.id ?? "none"}:${library.scenario}`;
  const [links, setLinks] = useLocalState<Record<string, string>>(`metrico:report-links:${key}`, {});
  const [myViews, setMyViews] = useLocalState<SavedView[]>(`metrico:report-views:${key}`, []);
  const [mySchedules, setMySchedules] = useLocalState<ScheduleRow[]>(`metrico:report-schedules:${key}`, []);
  const [removed, setRemoved] = useLocalState<string[]>(`metrico:report-removed:${key}`, []);
  const [message, setMessage] = useState<string | null>(null);
  const [versionsOpen, setVersionsOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<ScheduleRow | "new" | null>(null);
  const link = (href: string) => carryFilters(href, params);
  const today = storeToday(timeZone);

  const setTab = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "library") next.delete("tab"); else next.set("tab", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  function download(report: ReportItem) {
    const blob = new Blob([reportCsv(report)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${report.id}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    setMessage(`Downloaded ${report.name} as CSV.`);
  }

  const allViews = [...(views.data ?? []), ...myViews];
  const allSchedules = [...(schedules.data ?? []).filter((s) => !removed.includes(s.id)), ...mySchedules];

  return (
    <div className="mx-page" data-testid="reports-screen">
      <DsPageHeader title="Reports" description="Saved reports, saved views, scheduled emails and the data gaps that affect them." preview={!(dataSource === "live" && (tab === "quality" || tab === "library" || tab === "scheduled" || tab === "views"))} actions={<ScenarioSwitch live />} />
      {message ? <p className="mx-note" role="status" data-testid="reports-message">{message}</p> : null}
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          {
            id: "library", label: "Library",
            content: dataSource === "live" && store?.id ? <LiveReportLibrary key={store.id} storeId={store.id} canCreate={can(store.role, "createReports")} canShare={can(store.role, "shareReports")} timeZone={timeZone} /> : !library.data ? <EmptyState title="Loading…" /> : (
              <Card title="Saved reports" padded={false}>
                <ul className="mx-report-grid">
                  {library.data.map((r) => (
                    <li key={r.id} data-testid={`report-${r.id}`} className="mx-report-card">
                      <ReportPreview id={r.id} state={r.completeness} />
                      <div className="mx-report-card-body">
                        <div className="mx-finding-head">
                          <strong className="mx-report-name">{r.name}</strong>
                          <Badge tone={COMPLETENESS[r.completeness]}>{r.completeness === "complete" ? "Complete" : r.completeness === "partial" ? "Partial" : "Estimated"}</Badge>
                          <span className="mx-note">v{r.versions.at(-1)!.version}</span>
                        </div>
                        <p className="mx-report-period">{formatStoreDate(r.period.from, timeZone)} to {formatStoreDate(r.period.to, timeZone)}</p>
                        <p className="mx-report-figures"><span className="mx-report-revenue">Revenue <Value state={r.revenue} format={egp} /></span><span>{r.orders} orders</span></p>
                        {r.completenessNote ? <p className="mx-note mx-report-note">{r.completenessNote}</p> : null}
                        <div className="mx-row mx-report-actions">
                          <Button onClick={() => download(r)}>Export CSV</Button>
                          <Button onClick={() => setMessage(`Excel export of ${r.name} is not generated in Preview data.`)}>Export Excel</Button>
                          <Button onClick={() => setMessage(`PDF export of ${r.name} is not generated in Preview data.`)}>Export PDF</Button>
                          <Button variant="ghost" aria-expanded={versionsOpen === r.id} onClick={() => setVersionsOpen(versionsOpen === r.id ? null : r.id)}>{r.versions.length} {r.versions.length === 1 ? "version" : "versions"}</Button>
                        </div>
                        {versionsOpen === r.id ? (
                          <ol className="mx-timeline" aria-label={`Versions of ${r.name}`}>
                            {r.versions.map((v) => <li key={v.version}><strong>Version {v.version}</strong> <span className="mx-note">{formatStoreDate(v.date, timeZone)}</span> {v.note}</li>)}
                          </ol>
                        ) : null}
                        <div className="mx-row">
                          {links[r.id] ? (
                            <>
                              <input readOnly aria-label={`Public link for ${r.name}`} className="mx-link-input" value={links[r.id]} />
                              <Button onClick={() => { void navigator.clipboard?.writeText(links[r.id]!).catch(() => undefined); setMessage("Link copied."); }}>Copy link</Button>
                              <Button variant="ghost" onClick={() => { setLinks((c) => { const n = { ...c }; delete n[r.id]; return n; }); setMessage(`Public link for ${r.name} revoked.`); }}>Revoke link</Button>
                            </>
                          ) : (
                            <Button onClick={() => { setLinks((c) => ({ ...c, [r.id]: shareUrl(shareToken(r.id, Object.keys(c).length + 7)) })); setMessage(`Public link created for ${r.name}. It shows totals only: no orders or customers.`); }}>Create public link</Button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ),
          },
          {
            id: "views", label: "Saved views",
            content: dataSource === "live" && store?.id ? (
              // Real data: views are saved from each screen's own Views menu (the server keeps them), so there is no sample list here.
              <div className="mx-stack" data-testid="reports-views-live">
                <EmptyState title="Your saved views are on each screen" description="Use the Saved views button at the top of Money, Ads, Products, Orders, Customers, Tracking or Reports to save the filters you have set, and to open or share a view. A saved view keeps the filters, never the numbers, so it always shows today's data." />
              </div>
            ) : (
              <div className="mx-stack">
                {(["personal", "team"] as const).map((scope) => (
                  <Card key={scope} title={scope === "personal" ? "Personal views" : "Team views"} padded={false}>
                    <ul className="mx-finding-list">
                      {allViews.filter((v) => v.scope === scope).map((v) => (
                        <li key={v.id} className="mx-report-row"><span className="mx-report-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 12s3.5-6.5 9-6.5S21 12 21 12s-3.5 6.5-9 6.5S3 12 3 12Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></span><div className="mx-report-body"><Link className="mx-card-link mx-report-name" href={link(v.href)}>{v.name}</Link> <span className="mx-note">· {v.owner}</span>
                          {myViews.some((m) => m.id === v.id) ? <Button variant="ghost" onClick={() => setMyViews((c) => c.filter((m) => m.id !== v.id))}>Remove</Button> : null}
                        </div></li>
                      ))}
                    </ul>
                  </Card>
                ))}
                <Card title="Save the current filters as a view">
                  <SaveView onSave={(name, scope) => { setMyViews((c) => [...c, { id: `mine-${c.length + 1}-${name}`, name, scope, href: `/app/overview${window.location.search}`, owner: "You" }]); setMessage(`Saved view "${name}".`); }} />
                </Card>
              </div>
            ),
          },
          {
            id: "scheduled", label: "Scheduled",
            content: dataSource === "live" && store?.id ? <LiveReportSchedules key={store.id} storeId={store.id} canManage={can(store.role, "shareReports")} timeZone={timeZone} /> : (
              <div className="mx-stack">
                <Card title="Scheduled reports" actions={<Button variant="primary" onClick={() => setEditing("new")}>New schedule</Button>} padded={false}>
                  {allSchedules.length === 0 ? <EmptyState title="No schedules" /> : (
                    <ul className="mx-finding-list">
                      {allSchedules.map((s) => {
                        const next = nextSend(s.frequency, s.day, s.hour, today);
                        return (
                          <li key={s.id} data-testid={`schedule-${s.id}`} className="mx-report-row" data-severity={s.lastResult.status === "failed" ? "high" : undefined}><span className="mx-report-icon" data-state={s.lastResult.status === "sent" ? "complete" : "partial"} aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></span><div className="mx-report-body">
                            <div className="mx-finding-head"><strong>{s.name}</strong><Badge tone={s.lastResult.status === "sent" ? "success" : "danger"}>Last: {s.lastResult.status === "sent" ? "Sent" : "Failed"}</Badge></div>
                            <p>{s.frequency === "daily" ? "Every day" : s.frequency === "weekly" ? `Every ${WEEKDAYS[s.day]}` : `Monthly on day ${s.day}`} at {String(s.hour).padStart(2, "0")}:00 · {s.recipients.join(", ")}</p>
                            {s.lastResult.reason ? <p className="mx-note">{s.lastResult.reason}</p> : null}
                            <p className="mx-note">Next send {formatStoreDate(next.date, timeZone)} at {String(next.hour).padStart(2, "0")}:00 store time</p>
                            <div className="mx-row"><Button onClick={() => setEditing(s)}>Edit</Button><Button variant="ghost" onClick={() => { if (mySchedules.some((m) => m.id === s.id)) setMySchedules((c) => c.filter((m) => m.id !== s.id)); else setRemoved((c) => [...c, s.id]); }}>Delete</Button></div>
                          </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card>
                {editing ? (
                  <ScheduleForm
                    key={editing === "new" ? "new" : editing.id}
                    initial={editing === "new" ? null : editing}
                    reports={library.data ?? []}
                    onCancel={() => setEditing(null)}
                    onSave={(row) => {
                      const base = (schedules.data ?? []).some((s) => s.id === row.id);
                      if (base) { setRemoved((c) => [...c, row.id]); row = { ...row, id: `${row.id}-edited` }; }
                      setMySchedules((c) => [...c.filter((m) => m.id !== row.id), row]);
                      setEditing(null);
                      setMessage(`Schedule "${row.name}" saved.`);
                    }}
                  />
                ) : null}
              </div>
            ),
          },
          {
            id: "quality", label: "Data quality",
            content: dataSource === "live" && store?.id ? <LiveDataQuality key={store.id} storeId={store.id} /> : !quality.data ? <EmptyState title="Loading…" /> : (
              <div className="mx-stack">
              <Card title="Data health">
                <div className="mx-quality-summary">
                  <ScoreRing value={Math.max(0, 100 - quality.data.filter((g) => g.severity === "high").length * 18 - quality.data.filter((g) => g.severity === "medium").length * 8 - quality.data.filter((g) => g.severity === "low").length * 3)} label="health" tone={quality.data.some((g) => g.severity === "high") ? "warning" : "success"} size={104} />
                  <div style={{ flex: 1, minInlineSize: 220 }}>
                    <StackedBar
                      ariaLabel={`Data gaps by severity: ${["high", "medium", "low"].map((sv) => `${quality.data!.filter((g) => g.severity === sv).length} ${sv}`).join(", ")}`}
                      segments={[
                        { label: "High", value: quality.data.filter((g) => g.severity === "high").length, color: "var(--mx-danger)", display: String(quality.data.filter((g) => g.severity === "high").length) },
                        { label: "Medium", value: quality.data.filter((g) => g.severity === "medium").length, color: "var(--mx-chart-2)", display: String(quality.data.filter((g) => g.severity === "medium").length) },
                        { label: "Low", value: quality.data.filter((g) => g.severity === "low").length, color: "#98a2b3", display: String(quality.data.filter((g) => g.severity === "low").length) },
                      ]}
                    />
                  </div>
                </div>
              </Card>
              <Card title={`${quality.data.length} data gaps`} padded={false}>
                <ul className="mx-finding-list" data-testid="quality-list">
                  {quality.data.map((g) => (
                    <li key={g.id} data-testid={`gap-${g.id}`} data-severity={g.severity}>
                      <div className="mx-finding-head"><Badge tone={g.severity === "high" ? "danger" : g.severity === "medium" ? "warning" : "neutral"}>{g.kind}</Badge><strong>{g.title}</strong></div>
                      <p>{g.detail}</p>
                      <Link className="mx-card-link" href={link(g.fixHref)}>{g.fixLabel}</Link>
                    </li>
                  ))}
                </ul>
              </Card>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

function SaveView({ onSave }: { onSave: (name: string, scope: "personal" | "team") => void }) {
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"personal" | "team">("personal");
  return (
    <div className="mx-row">
      <label className="mx-filter-field"><span>Name</span><input aria-label="View name" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="mx-filter-field"><span>Share with</span><select aria-label="View scope" value={scope} onChange={(e) => setScope(e.target.value as "personal" | "team")}><option value="personal">Only me</option><option value="team">The team</option></select></label>
      <Button variant="primary" disabled={!name.trim()} onClick={() => { onSave(name.trim(), scope); setName(""); }}>Save view</Button>
    </div>
  );
}

function ScheduleForm({ initial, reports, onSave, onCancel }: { initial: ScheduleRow | null; reports: ReportItem[]; onSave: (row: ScheduleRow) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [reportId, setReportId] = useState(initial?.reportId ?? reports[0]?.id ?? "");
  const [recipients, setRecipients] = useState(initial?.recipients.join(", ") ?? "");
  const [frequency, setFrequency] = useState<ScheduleRow["frequency"]>(initial?.frequency ?? "weekly");
  const [day, setDay] = useState(initial?.day ?? 1);
  const [hour, setHour] = useState(initial?.hour ?? 9);
  const [errors, setErrors] = useState<string[]>([]);
  return (
    <Card title={initial ? "Edit schedule" : "New schedule"}>
      <form className="mx-stack" onSubmit={(e) => {
        e.preventDefault();
        const found = validateSchedule({ name, recipients, frequency, day, hour });
        setErrors(found);
        if (found.length) return;
        onSave({ id: initial?.id ?? `new-${Date.now()}`, name: name.trim(), reportId, recipients: parseRecipients(recipients).emails, frequency, day, hour, lastResult: initial?.lastResult ?? { status: "sent", at: new Date().toISOString().slice(0, 10) } });
      }}>
        <div className="mx-row">
          <label className="mx-filter-field"><span>Name</span><input aria-label="Schedule name" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="mx-filter-field"><span>Report</span><select aria-label="Report" value={reportId} onChange={(e) => setReportId(e.target.value)}>{reports.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        </div>
        <label className="mx-filter-field"><span>Recipients</span><input aria-label="Recipients" style={{ minInlineSize: 320 }} placeholder="name@example.test, other@example.test" value={recipients} onChange={(e) => setRecipients(e.target.value)} /></label>
        <div className="mx-row">
          <label className="mx-filter-field"><span>How often</span><select aria-label="Frequency" value={frequency} onChange={(e) => { const f = e.target.value as ScheduleRow["frequency"]; setFrequency(f); setDay(f === "weekly" ? 1 : f === "monthly" ? 1 : 0); }}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
          {frequency === "weekly" ? <label className="mx-filter-field"><span>Weekday</span><select aria-label="Weekday" value={day} onChange={(e) => setDay(Number(e.target.value))}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label> : null}
          {frequency === "monthly" ? <label className="mx-filter-field"><span>Day of month</span><input type="number" aria-label="Day of month" min={1} max={28} value={day} onChange={(e) => setDay(Number(e.target.value))} /></label> : null}
          <label className="mx-filter-field"><span>Hour (store time)</span><input type="number" aria-label="Hour" min={0} max={23} value={hour} onChange={(e) => setHour(Number(e.target.value))} /></label>
        </div>
        {errors.length ? <ul role="alert" className="mx-form-errors">{errors.map((er) => <li key={er}>{er}</li>)}</ul> : null}
        <div className="mx-row"><Button variant="primary" type="submit">Save schedule</Button><Button onClick={onCancel}>Cancel</Button></div>
      </form>
    </Card>
  );
}
