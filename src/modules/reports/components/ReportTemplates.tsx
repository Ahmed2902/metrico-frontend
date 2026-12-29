"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import Link from "next/link";
import { REPORT_GROUPS } from "../report-snapshots.model";
import { listReportTemplates, scheduleErrorText, sendTemplateSample, turnOnTemplate, updateSchedule, type ReportTemplate } from "../report-schedules.api";

const RECOMMENDED: string[] = ["WEEKLY_REVIEW", "MONTHLY_REVIEW"];
/** Often read by someone outside the store, such as the accountant. */
const TO_OUTSIDE: string[] = [...RECOMMENDED, "MONTH_END_PACK"];
/** Weekday numbers follow the schedules: 1 Monday to 7 Sunday. */
const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type Pick = { weekday: number; dayOfMonth: number; sendTime: string };
const MAX_OUTSIDE = 10;
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
/** The addresses typed in the box, or what is wrong with them. */
export function parseOutsideEmails(text: string): { emails: string[]; problem: string | null } {
  const parts = text.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const emails = [...new Set(parts.map((x) => x.toLowerCase()))];
  const bad = emails.find((x) => !EMAIL.test(x));
  if (bad) return { emails, problem: `"${bad}" is not an email address.` };
  if (emails.length > MAX_OUTSIDE) return { emails, problem: `You can add up to ${MAX_OUTSIDE} outside people.` };
  return { emails, problem: null };
}

/** Under the headings of the server, in its order; the recommended ones first in each. A server that sends no headings gives one list. */
export function templateGroups(templates: ReportTemplate[]): { id: string; label: string | null; items: ReportTemplate[] }[] {
  const first = (list: ReportTemplate[]) => [...list].sort((a, b) => Number(RECOMMENDED.includes(b.key)) - Number(RECOMMENDED.includes(a.key)) || RECOMMENDED.indexOf(a.key) - RECOMMENDED.indexOf(b.key));
  if (!templates.some((t) => t.group)) return [{ id: "all", label: null, items: first(templates) }];
  return [...new Set(templates.map((t) => t.group ?? "OTHER"))].map((id) => ({ id, label: REPORT_GROUPS.find((g) => g.id === id)?.label ?? "More", items: first(templates.filter((t) => (t.group ?? "OTHER") === id)) }));
}

/* Ready-made scheduled reports (AHM-294): turn one on in a click, or email yourself a sample first. One that needs a courier or an ad account says so and stays off until one is connected. */
export function ReportTemplates({ storeId, canManage, onTurnedOn, demo = false }: { demo?: boolean; storeId: string; canManage: boolean; onTurnedOn?: () => void }) {
  const [templates, setTemplates] = useState<ReportTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [outside, setOutside] = useState<Record<string, string>>({});
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const load = useCallback(() => {
    setError(null);
    listReportTemplates(storeId).then((r) => setTemplates(r.templates)).catch((e: unknown) => { setTemplates(null); setError(e instanceof Error ? e.message : "Could not load the ready-made reports."); });
  }, [storeId]);
  useEffect(() => { load(); }, [load]);
  const pickOf = (t: ReportTemplate): Pick => picks[t.key] ?? { weekday: t.weekday ?? 7, dayOfMonth: t.dayOfMonth ?? 1, sendTime: t.sendTime };
  const act = async (key: string, kind: "on" | "sample") => {
    setBusy(key + kind); setNotice(null);
    try {
      if (kind === "on") {
        const t = templates?.find((x) => x.key === key);
        const typed = parseOutsideEmails(outside[key] ?? "");
        if (typed.problem) { setNotice({ tone: "danger", text: typed.problem }); return; }
        const created = await turnOnTemplate(storeId, key);
        // The server makes it with its own day and time; a different choice is saved onto the new schedule right away.
        if (t) {
          const p = pickOf(t);
          const changed = p.sendTime !== t.sendTime || (t.frequency === "WEEKLY" && p.weekday !== (t.weekday ?? 7)) || (t.frequency === "MONTHLY" && p.dayOfMonth !== (t.dayOfMonth ?? 1));
          if ((changed || typed.emails.length > 0) && created?.id) await updateSchedule(storeId, created.id, { ...(changed ? { sendTime: p.sendTime, ...(t.frequency === "WEEKLY" ? { weekday: p.weekday } : {}), ...(t.frequency === "MONTHLY" ? { dayOfMonth: p.dayOfMonth } : {}) } : {}), ...(typed.emails.length > 0 ? { externalEmails: typed.emails } : {}) });
        }
        setNotice({ tone: "success", text: "Turned on. It is now in your scheduled reports." }); onTurnedOn?.(); }
      else { await sendTemplateSample(storeId, key); setNotice({ tone: "success", text: "A sample is on its way to your email." }); }
    } catch (e) { setNotice({ tone: "danger", text: scheduleErrorText(e) }); }
    finally { setBusy(null); }
  };
  return (
    <Card title="Ready-made reports">
      <div data-testid="report-templates" className="mx-stack">
        {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} data-testid="templates-notice" style={{ margin: 0 }}>{notice.text}</p> : null}
        {error ? <EmptyState title="Could not load the ready-made reports" description={error} action={<Button onClick={load}>Try again</Button>} />
          : !templates ? <LoadingState lines={2} compact />
          : (
            templateGroups(templates).map((g) => (
              <section key={g.id} className="mx-report-group" aria-labelledby={g.label ? `templates-${g.id}` : undefined}>
                {g.label ? <h3 id={`templates-${g.id}`}>{g.label}</h3> : null}
                <ul className="mx-plain mx-report-templates" aria-label={g.label ? `Ready-made reports: ${g.label}` : "Ready-made reports"}>
                {g.items.map((t) => (
                <li key={t.key} data-template={t.key} data-recommended={RECOMMENDED.includes(t.key)} className="mx-stack">
                  <strong>{t.title} {RECOMMENDED.includes(t.key) ? <Badge tone="success">Recommended</Badge> : null}</strong>
                  <span className="mx-note">{t.description}</span>
                  {!t.available && t.unavailableReason ? <span className="mx-note" data-testid={`template-reason-${t.key}`}>{t.unavailableReason}</span> : null}
                  {!t.available && canManage && !demo && (t.needsCourier || t.needsAds) ? <span><Link className="mx-card-link" href="/app/integrations">Open Connections</Link></span> : null}
                  {canManage && t.available && t.frequency !== "DAILY" ? (() => {
                    const p = pickOf(t);
                    const set = (patch: Partial<Pick>) => setPicks({ ...picks, [t.key]: { ...p, ...patch } });
                    return (
                      <span className="mx-row" style={{ flexWrap: "wrap", gap: "var(--mx-space-3)" }} data-testid={`template-when-${t.key}`}>
                        {t.frequency === "WEEKLY" ? <label className="mx-filter-field"><span>Day</span><select aria-label={`${t.title} day`} disabled={demo} value={p.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>{WEEK.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label> : null}
                        {t.frequency === "MONTHLY" ? <label className="mx-filter-field"><span>Day of the month</span><select aria-label={`${t.title} day of the month`} disabled={demo} value={p.dayOfMonth} onChange={(e) => set({ dayOfMonth: Number(e.target.value) })}>{Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}</select></label> : null}
                        <label className="mx-filter-field"><span>Time</span><input type="time" aria-label={`${t.title} time`} disabled={demo} value={p.sendTime} onChange={(e) => set({ sendTime: e.target.value })} /></label>
                      </span>
                    );
                  })() : null}
                  {canManage && t.frequency === "WEEKLY" && RECOMMENDED.includes(t.key) ? <span className="mx-note" data-testid={`template-week-note-${t.key}`}>A week runs Sunday to Saturday, so this report is sent on Sunday, after the nightly sync.</span> : null}
                  {canManage && t.available && TO_OUTSIDE.includes(t.key) ? (
                    <label className="mx-filter-field" data-testid={`template-outside-${t.key}`}>
                      <span>Also send to people outside your team (optional)</span>
                      <input aria-label={`${t.title} outside recipients`} disabled={demo} placeholder="accountant@example.com, agency@example.com" value={outside[t.key] ?? ""} onChange={(e) => setOutside({ ...outside, [t.key]: e.target.value })} />
                      <span className="mx-note">Up to {MAX_OUTSIDE}. Each gets an unsubscribe link in every email.</span>
                    </label>
                  ) : null}
                  {canManage ? (
                    <span style={{ display: "flex", gap: "var(--mx-space-2)", flexWrap: "wrap" }}>
                      <Button variant="primary" disabled={demo || !t.available || busy !== null} onClick={() => act(t.key, "on")}>Turn on</Button>
                      <Button disabled={demo || busy !== null} onClick={() => act(t.key, "sample")}>Email me a sample</Button>
                    </span>
                  ) : null}
                </li>
                ))}
                </ul>
              </section>
            ))
          )}
        {demo && canManage ? <p className="mx-note" style={{ margin: 0 }}>Demo data cannot be changed.</p> : null}
        {!canManage ? <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can turn these on.</p> : null}
      </div>
    </Card>
  );
}
