"use client";

import { plainMessage } from "@/shared/lib/plain-message";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { formatStoreDate, timezoneLabel } from "@/shared/lib/store-time";
import {
  createSchedule, deleteSchedule, listDeliveries, listSchedules, listStoreMembers, runScheduleNow, scheduleErrorText, updateSchedule,
  type Delivery, type Schedule, type StoreMember,
} from "../report-schedules.api";
import { FORMAT_LABEL, FREQUENCY_LABEL, MAX_EXTERNAL, PERIOD_NOTE, WEEKDAYS, attemptsText, deliveryStatus, emptyForm, formOf, inputOf, isViewer, VIEWER_SKIPPED, parseEmails, recipientLabel, recipientSummary, resultView, validateForm, whenText, type FormState } from "../report-schedules.model";
import { ReportTemplates } from "./ReportTemplates";
import { MONTH_REPORT, TYPE_LABEL, periodText, typeLabel } from "../report-snapshots.model";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { PROFIT_AND_LOSS_FLAG } from "@/modules/shell/route-map";

/* Reports emailed on a schedule. Anyone in the store can read; owners and admins change. Send time is store time. A partial report is still sent and says
   what is missing; if nothing can be made, nobody is emailed and the owners are told. */
export function LiveReportSchedules({ storeId, canManage, timeZone, demo = false }: { demo?: boolean; storeId: string; canManage: boolean; timeZone: string }) {
  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Schedule | "new" | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState<{ id: string; rows: Delivery[] | null; error: string | null } | null>(null);

  const load = useCallback(() => {
    setError(null);
    listSchedules(storeId).then((r) => setSchedules(r.schedules)).catch((e: unknown) => { setSchedules(null); setError(e instanceof Error ? e.message : "Could not load scheduled reports."); });
  }, [storeId]);
  useEffect(() => { load(); }, [load]);

  const act = async (id: string, label: string, run: () => Promise<unknown>, done: string) => {
    setBusy(id + label); setNotice(null);
    try { await run(); setNotice({ tone: "success", text: done }); load(); }
    catch (e) { setNotice({ tone: "danger", text: scheduleErrorText(e) }); }
    finally { setBusy(null); }
  };
  const showHistory = async (s: Schedule) => {
    if (history?.id === s.id) { setHistory(null); return; }
    setHistory({ id: s.id, rows: null, error: null });
    try { setHistory({ id: s.id, rows: (await listDeliveries(storeId, s.id)).deliveries, error: null }); }
    catch (e) { setHistory({ id: s.id, rows: null, error: e instanceof Error ? e.message : "Could not load the history." }); }
  };
  const tz = timezoneLabel(timeZone);
  // Who is a Viewer is known from the team list. When that cannot be read, nothing is said about anyone.
  const [viewers, setViewers] = useState<ReadonlySet<string>>(new Set());
  // The demo store has no team.
  useEffect(() => { if (demo) return; let off = false; listStoreMembers(storeId).then((m) => { if (!off && m) setViewers(new Set(m.filter((x) => isViewer(x.role)).map((x) => x.userId))); }).catch(() => undefined); return () => { off = true; }; }, [storeId, demo]);

  return (
    <div className="mx-stack" data-testid="schedules-live">
      <ReportTemplates storeId={storeId} demo={demo} canManage={canManage} onTurnedOn={load} />
      <Card title="Scheduled reports" actions={canManage ? <Button variant="primary" disabled={demo} onClick={() => { setNotice(null); setEditing("new"); }}>New schedule</Button> : undefined} padded={false}>
        <div style={{ padding: "var(--mx-space-3) var(--mx-space-4)" }}>
          <p className="mx-note" style={{ margin: 0 }}>Reports are emailed on a schedule, made from whole finished days in store time ({tz}). A partial report is still sent and says what is missing. If nothing can be made, nobody is emailed and the owners are told why.</p>
          {demo && canManage ? <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }}>Demo data cannot be changed.</p> : null}
          {!canManage ? <p className="mx-note" data-testid="schedules-readonly" style={{ margin: "var(--mx-space-2) 0 0" }}>Only owners and admins can add or change schedules.</p> : null}
          {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} data-testid="schedules-notice" style={{ margin: "var(--mx-space-2) 0 0" }}>{notice.text}</p> : null}
        </div>
        {error ? <div role="alert" style={{ padding: "var(--mx-space-4)" }}>{error} <Button variant="ghost" onClick={load}>Try again</Button></div>
          : !schedules ? <LoadingState lines={2} compact />
          : schedules.length === 0 ? <EmptyState title="No scheduled reports" description={canManage ? "Choose New schedule to email a report every day, week or month." : "Nothing is scheduled yet."} />
          : (
            <ul className="mx-finding-list" data-testid="schedule-list">
              {schedules.map((s) => {
                const r = resultView(s.lastResult, plainMessage(s.lastError, "") || null);
                return (
                  <li key={s.id} data-testid={`schedule-${s.id}`} data-enabled={s.enabled} className="mx-report-row">
                    <div style={{ flex: 1, minInlineSize: 0 }}>
                      <div className="mx-finding-head">
                        <strong>{s.title}</strong>
                        <span className="mx-row" style={{ gap: "var(--mx-space-2)" }}>
                          {!s.enabled ? <Badge tone="neutral">Paused</Badge> : null}
                          <span data-testid={`result-${s.id}`}><Badge tone={r.tone}>{r.text}</Badge></span>
                        </span>
                      </div>
                      <p style={{ margin: 0 }}>{whenText(s)} · {FORMAT_LABEL[s.format]}</p>
                      <p className="mx-note" style={{ margin: 0 }}>{PERIOD_NOTE[s.frequency]} To: {recipientSummary(s.recipients)}.</p>
                      <p className="mx-note" style={{ margin: 0 }} data-testid={`next-${s.id}`}>{s.enabled ? (s.nextSendAt ? `Next send ${formatStoreDate(s.nextSendAt, timeZone, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} store time` : "Next send Unknown") : "Paused: nothing will be sent until it is resumed."}</p>
                      {s.lastRunAt ? <p className="mx-note" style={{ margin: 0 }}>Last run {formatStoreDate(s.lastRunAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p> : null}
                      {r.detail ? <p role={r.tone === "danger" ? "alert" : undefined} data-testid={`result-detail-${s.id}`} className="mx-note" style={{ margin: 0, color: r.tone === "danger" ? "var(--mx-danger, inherit)" : undefined }}>{r.detail}</p> : null}
                      <ul className="mx-plain" aria-label={`Recipients of ${s.title}`} style={{ margin: "var(--mx-space-1) 0" }}>{s.recipients.map((x) => <li key={x.id} className="mx-note" data-unsubscribed={x.unsubscribed}>{recipientLabel(x)}{x.userId && viewers.has(x.userId) ? ` · ${VIEWER_SKIPPED}` : ""}</li>)}</ul>
                      <div className="mx-row">
                        {canManage ? (
                          <>
                            <Button disabled={demo} onClick={() => { setNotice(null); setEditing(s); }}>Edit</Button>
                            <Button onClick={() => void act(s.id, "toggle", () => updateSchedule(storeId, s.id, { enabled: !s.enabled }), s.enabled ? "Paused. Nothing will be sent until you resume it." : "Resumed.")} disabled={demo || busy !== null}>{s.enabled ? "Pause" : "Resume"}</Button>
                            <Button onClick={() => void act(s.id, "run", () => runScheduleNow(storeId, s.id), "Queued. It is sent in a moment and appears in the history.")} disabled={demo || busy !== null} aria-label={`Send ${s.title} now`}>Send now</Button>
                            <Button variant="ghost" onClick={() => { if (window.confirm(`Delete the scheduled ${s.title}? Its history and outside addresses are removed.`)) void act(s.id, "delete", () => deleteSchedule(storeId, s.id), "Deleted."); }} disabled={demo || busy !== null} aria-label={`Delete ${s.title}`}>Delete</Button>
                          </>
                        ) : null}
                        <Button variant="ghost" onClick={() => void showHistory(s)} aria-expanded={history?.id === s.id}>{history?.id === s.id ? "Hide history" : "History"}</Button>
                      </div>
                      {history?.id === s.id ? (
                        <div data-testid="schedule-history" className="mx-stack" style={{ marginBlockStart: "var(--mx-space-2)" }}>
                          {history.error ? <p role="alert" style={{ margin: 0 }}>{history.error}</p> : !history.rows ? <LoadingState lines={2} compact /> : history.rows.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing has been sent yet.</p> : (
                            <ul className="mx-plain">{history.rows.map((d) => {
                              const dr = d.result ? resultView(d.result, plainMessage(d.lastError, "") || null) : null;
                              return (
                                <li key={d.id} data-testid={`delivery-${d.id}`} className="mx-note">
                                  {formatStoreDate(d.dueAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {deliveryStatus(d)}{dr ? ` · ${dr.text}` : ""} · {attemptsText(d.attempts)}
                                  {d.periodFrom && d.periodTo ? ` · covers ${periodText({ from: d.periodFrom, to: d.periodTo })}` : ""}
                                  {d.lastError ? ` · ${plainMessage(d.lastError, "The reason was not recorded.")}` : ""}
                                </li>
                              );
                            })}</ul>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      </Card>
      {canManage && editing ? (
        <ScheduleForm
          key={editing === "new" ? "new" : editing.id}
          storeId={storeId}
          initial={editing === "new" ? null : editing}
          timeZoneLabel={tz}
          onCancel={() => setEditing(null)}
          onSaved={(text) => { setEditing(null); setNotice({ tone: "success", text }); load(); }}
        />
      ) : null}
    </div>
  );
}

function ScheduleForm({ storeId, initial, timeZoneLabel, onSaved, onCancel }: { storeId: string; initial: Schedule | null; timeZoneLabel: string; onSaved: (text: string) => void; onCancel: () => void }) {
  const [f, setF] = useState<FormState>(initial ? formOf(initial) : emptyForm());
  const [members, setMembers] = useState<StoreMember[] | null | "loading">("loading");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let c = false; listStoreMembers(storeId).then((m) => { if (!c) setMembers(m); }).catch(() => { if (!c) setMembers(null); }); return () => { c = true; }; }, [storeId]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const withPnl = useStoreFlag(PROFIT_AND_LOSS_FLAG), monthly = f.reportType === MONTH_REPORT;
  const toggle = (id: string) => set("memberUserIds", f.memberUserIds.includes(id) ? f.memberUserIds.filter((x) => x !== id) : [...f.memberUserIds, id]);
  // Members already on the schedule stay listed even when the member list cannot be loaded, so editing never drops them by accident.
  const known = initial ? initial.recipients.filter((r) => r.kind === "MEMBER" && r.userId).map((r) => ({ userId: r.userId as string, name: r.name, email: r.email ?? "" })) : [];
  const pickable: { userId: string; name: string | null; email: string; role?: string }[] = Array.isArray(members) ? members : known;
  const outside = parseEmails(f.emailsText).emails.length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateForm(f);
    setProblem(found);
    if (found) return;
    setBusy(true);
    try {
      if (initial) await updateSchedule(storeId, initial.id, inputOf(f)); else await createSchedule(storeId, inputOf(f));
      onSaved(initial ? "Schedule saved." : "Schedule created.");
    } catch (err) { setProblem(scheduleErrorText(err)); setBusy(false); }
  };

  return (
    <Card title={initial ? "Edit schedule" : "New schedule"}>
      <form className="mx-stack" onSubmit={(e) => void submit(e)} data-testid="schedule-form">
        <div className="mx-row">
          <label className="mx-filter-field"><span>Report</span><select aria-label="Schedule report" value={f.reportType} onChange={(e) => { const reportType = e.target.value; setF((cur) => ({ ...cur, reportType, frequency: reportType === MONTH_REPORT ? "MONTHLY" : cur.frequency })); }}>{Object.keys(TYPE_LABEL).filter((k) => k !== MONTH_REPORT || withPnl || k === f.reportType).map((k) => <option key={k} value={k}>{typeLabel(k)}</option>)}</select></label>
          <label className="mx-filter-field"><span>How often</span><select aria-label="Frequency" value={f.frequency} onChange={(e) => set("frequency", e.target.value as FormState["frequency"])}>{(Object.keys(FREQUENCY_LABEL) as (keyof typeof FREQUENCY_LABEL)[]).filter((k) => !monthly || k === "MONTHLY").map((k) => <option key={k} value={k}>{FREQUENCY_LABEL[k]}</option>)}</select></label>
          {f.frequency === "WEEKLY" ? <label className="mx-filter-field"><span>Weekday</span><select aria-label="Weekday" value={f.weekday} onChange={(e) => set("weekday", Number(e.target.value))}>{WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label> : null}
          {f.frequency === "MONTHLY" ? <label className="mx-filter-field"><span>Day of month</span><input type="number" aria-label="Day of month" min={1} max={31} value={f.dayOfMonth} onChange={(e) => set("dayOfMonth", Math.min(31, Math.max(1, Number(e.target.value) || 1)))} /></label> : null}
          <label className="mx-filter-field"><span>Time ({timeZoneLabel})</span><input type="time" aria-label="Send time" value={f.sendTime} onChange={(e) => set("sendTime", e.target.value)} /></label>
        </div>
        {f.frequency === "MONTHLY" && f.dayOfMonth > 28 ? <p className="mx-note" style={{ margin: 0 }}>In shorter months it is sent on the last day.</p> : null}
        <p className="mx-note" style={{ margin: 0 }}>{PERIOD_NOTE[f.frequency]}</p>
        <fieldset className="mx-stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>What to send</legend>
          {(Object.keys(FORMAT_LABEL) as (keyof typeof FORMAT_LABEL)[]).map((k) => <label key={k} className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="radio" name="format" checked={f.format === k} onChange={() => set("format", k)} /> {FORMAT_LABEL[k]}</label>)}
        </fieldset>
        <fieldset className="mx-stack" style={{ border: 0, padding: 0, margin: 0 }} data-testid="member-picker">
          <legend>Team members</legend>
          {members === "loading" ? <p className="mx-note" style={{ margin: 0 }}>Loading the team…</p> : null}
          {members === null ? <p className="mx-note" style={{ margin: 0 }} data-testid="members-unavailable">The team list could not be loaded, so members cannot be added now. {known.length ? "The members already on this schedule are kept." : "You can still add outside addresses below."}</p> : null}
          {pickable.length === 0 && members !== "loading" && members !== null ? <p className="mx-note" style={{ margin: 0 }}>No other team members.</p> : null}
          {/* A Viewer cannot be picked. One already on the schedule can still be taken off. */}
          {pickable.map((m) => { const on = f.memberUserIds.includes(m.userId), viewer = isViewer(m.role); return <label key={m.userId} className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={on} disabled={viewer && !on} onChange={() => toggle(m.userId)} /> <span>{m.name ? `${m.name} (${m.email})` : m.email}{viewer ? <span className="mx-note"> {on ? VIEWER_SKIPPED : "Viewers can't see money"}</span> : null}</span></label>; })}
        </fieldset>
        <label className="mx-filter-field"><span>Outside addresses ({outside} of {MAX_EXTERNAL})</span><textarea aria-label="Outside email addresses" rows={3} placeholder="name@example.com, other@example.com" value={f.emailsText} onChange={(e) => set("emailsText", e.target.value)} style={{ inlineSize: "100%" }} /></label>
        <p className="mx-note" style={{ margin: 0 }}>Outside addresses get an unsubscribe link in every email. Once someone unsubscribes they get nothing more, even if the list is edited.</p>
        {problem ? <p role="alert" data-testid="schedule-problem" style={{ margin: 0 }}>{problem}</p> : null}
        <div className="mx-row"><Button variant="primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save schedule"}</Button><Button onClick={onCancel} disabled={busy}>Cancel</Button></div>
      </form>
    </Card>
  );
}
