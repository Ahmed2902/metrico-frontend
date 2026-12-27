"use client";

import Link from "next/link";
import { useCallback, useId, useState } from "react";
import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { Badge, Button, LoadingState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useRead } from "@/modules/products/components/useRead";
import { can } from "@/modules/team/roles";
import { getReportEmails, saveReportEmails, type ReportEmails, type ReviewEmail } from "@/modules/reports/report-emails.api";
import { scheduleErrorText } from "@/modules/reports/report-schedules.api";
import { MAX_EXTERNAL, parseEmails, resultView } from "@/modules/reports/report-schedules.model";
import { formatStoreDate } from "@/shared/lib/store-time";
import "@/modules/tracking/components/event-sharing.css";
import "./report-emails.css";

/* Report emails: type an address, choose every week, every month or both. The same two schedules as the reviews on the Reports page. A server without it draws nothing. */
export function ReportEmailsCard() {
  const { store } = useSession(), [dataSource] = useDataSource(store?.id);
  return store ? <EmailsCard key={`${store.id}|${dataSource}`} storeId={store.id} role={store.role} timeZone={store.ianaTimezone ?? "UTC"} demo={dataSource === "demo"} /> : null;
}

function EmailsCard({ storeId, role, timeZone, demo }: { storeId: string; role: string | null | undefined; timeZone: string; demo: boolean }) {
  const load = useCallback(() => getReportEmails(storeId, demo), [storeId, demo]);
  const read = useRead(load, 0, "Could not load your report emails."), [said, setSaid] = useState("");
  if (read.missing) return null;
  const locked = demo ? "Demo data cannot be changed. On your own store you type your email here." : can(role, "shareReports") ? null : "Only owners and admins can change this.";
  return (
    <ReportPanel title="Report emails">
      <div className="mx-stack mx-report-emails" data-testid="report-emails-card">
        <p>Get your weekly and monthly review by email: what happened in the store, why, and what to do next.</p>
        {!read.data ? (read.error ? <p className="mx-note" role="alert">{read.error} <Button variant="ghost" onClick={read.retry}>Try again</Button></p> : <LoadingState lines={3} compact />)
          : <EmailsForm key={JSON.stringify([read.data.emails, read.data.weekly.on, read.data.monthly.on])} data={read.data} locked={locked} timeZone={timeZone} storeId={storeId} edited={() => setSaid("")} saved={(d) => { read.update(() => d); setSaid(d.weekly.on || d.monthly.on ? "Saved." : "Saved. No report is emailed now."); }} />}
        <p role="status" className="mx-note">{said}</p>
        <p className="mx-note">Both go to the same people. <Link className="mx-card-link" href="/app/reports?tab=scheduled">See the day, the time and what was sent in Reports</Link></p>
      </div>
    </ReportPanel>
  );
}

function EmailsForm({ data, locked, timeZone, storeId, saved, edited }: { data: ReportEmails; locked: string | null; timeZone: string; storeId: string; saved: (d: ReportEmails) => void; edited: () => void }) {
  const id = useId();
  const [text, setText] = useState(data.emails.join(", ")), [weekly, setWeekly] = useState(data.weekly.on), [monthly, setMonthly] = useState(data.monthly.on);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const off = Boolean(locked) || busy;
  const same = text.trim() === data.emails.join(", ") && weekly === data.weekly.on && monthly === data.monthly.on;
  async function save() {
    const { emails, invalid } = parseEmails(text);
    // With neither report made yet there is nothing on the server to keep the address in.
    const wrong = invalid.length ? `${invalid.length === 1 ? "This is not an email address" : "These are not email addresses"}: ${invalid.join(", ")}.` : !emails.length ? "Type an email address." : emails.length > MAX_EXTERNAL ? `At most ${MAX_EXTERNAL} addresses.`
      : !weekly && !monthly && !data.weekly.scheduleId && !data.monthly.scheduleId ? "Turn on every week or every month, so there is a report to send." : "";
    if (wrong) { setError(wrong); return; }
    setBusy(true); setError("");
    try { const d = await saveReportEmails(storeId, { emails, weekly, monthly }); setBusy(false); setText(d.emails.join(", ")); saved(d); }
    catch (e) { setError(`Not saved. ${scheduleErrorText(e)}`); setBusy(false); }
  }
  const row = (label: string, on: boolean, set: (v: boolean) => void, now: ReviewEmail, name: string) => {
    const last = now.lastResult ? resultView(now.lastResult, null) : null;
    return (
      <div className="mx-report-email-row" data-testid={`report-emails-${name}`}>
        <button type="button" role="switch" aria-checked={on} aria-label={label} className="mx-switch" disabled={off} onClick={() => { edited(); set(!on); }}><span aria-hidden="true" /></button>
        <div><strong>{label}</strong><span className="mx-note">{on !== now.on ? (on ? "Will be on after you save." : "Will be off after you save.") : !on ? "Off" : !data.canSend ? "On" : now.nextSendAt ? `Next one: ${formatStoreDate(now.nextSendAt, timeZone, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}, store time` : "On"}</span></div>
        {last ? <span className="mx-report-email-last"><span className="mx-note">Last one</span> <Badge tone={last.tone}>{last.text}</Badge></span> : null}
      </div>
    );
  };
  return (
    <form className="mx-stack" aria-label="Report emails" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      {!data.canSend ? <p role="note" data-testid="report-emails-cannot-send"><Badge tone="warning">Not sending</Badge> Email sending is not set up on the server yet, so nothing goes out.{locked ? "" : " What you save here is kept."}</p> : null}
      <div className="mx-report-emails-field">
        <label htmlFor={id}>Send to</label>
        <input id={id} type="text" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} disabled={off} value={text} placeholder="you@yourstore.com" aria-describedby={`${id}-n`} aria-invalid={error ? true : undefined} onChange={(e) => { edited(); setText(e.target.value); }} />
        <span id={`${id}-n`} className="mx-note">Up to {MAX_EXTERNAL} addresses. Put a comma between them.</span>
      </div>
      {data.unsubscribed.length ? <p className="mx-note" data-testid="report-emails-unsubscribed">{data.unsubscribed.join(", ")} asked not to get these emails, so nothing is sent there.</p> : null}
      {row("Every week", weekly, setWeekly, data.weekly, "weekly")}
      {row("Every month", monthly, setMonthly, data.monthly, "monthly")}
      {error ? <p role="alert" className="mx-report-emails-error">{error}</p> : null}
      {locked ? <p className="mx-note" data-testid="report-emails-locked">{locked}</p> : <div><Button type="submit" variant="primary" disabled={busy || same}>{busy ? "Saving…" : "Save"}</Button></div>}
    </form>
  );
}
