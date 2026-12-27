"use client";

import Link from "next/link";
import { useCallback, useId, useState } from "react";
import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { Badge, Button, Drawer, LoadingState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useRead } from "@/modules/products/components/useRead";
import { can } from "@/modules/team/roles";
import { getReportEmails, previewReportEmail, saveReportEmails, type ReportEmails, type ReviewEmail } from "@/modules/reports/report-emails.api";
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
  const [seen, setSeen] = useState<Which | null>(null), close = useCallback(() => setSeen(null), []);
  if (read.missing) return null;
  const locked = demo ? "Demo data cannot be changed. On your own store you type your email here." : can(role, "shareReports") ? null : "Only owners and admins can change this.";
  return (
    <ReportPanel title="Report emails">
      <div className="mx-stack mx-report-emails" data-testid="report-emails-card">
        <p>Get your weekly and monthly review by email: what happened in the store, why, and what to do next.</p>
        {!read.data ? (read.error ? <p className="mx-note" role="alert">{read.error} <Button variant="ghost" onClick={read.retry}>Try again</Button></p> : <LoadingState lines={3} compact />)
          : <EmailsForm key={JSON.stringify([read.data.emails, read.data.weekly.on, read.data.monthly.on])} data={read.data} locked={locked} timeZone={timeZone} storeId={storeId} see={can(role, "viewMoney") ? setSeen : null} edited={() => setSaid("")} saved={(d) => { read.update(() => d); setSaid(d.weekly.on || d.monthly.on ? "Saved." : "Saved. No report is emailed now."); }} />}
        <p role="status" className="mx-note">{said}</p>
        <p className="mx-note">Both go to the same people. <Link className="mx-card-link" href="/app/reports?tab=scheduled">See the day, the time and what was sent in Reports</Link></p>
      </div>
      <Drawer open={seen !== null} onClose={close} title={seen === "monthly" ? "Your monthly email" : "Your weekly email"}>{seen ? <Preview key={seen} storeId={storeId} which={seen} demo={demo} /> : null}</Drawer>
    </ReportPanel>
  );
}

type Which = "weekly" | "monthly";

/** Every link is pointed at a new window, which the closed frame does not allow, so a click does nothing instead of replacing the email. A target set on a link itself is dropped. */
const inert = (html: string) => `<base target="_blank">${html.replace(/(<a\b[^>]*?)\starget\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "$1")}`;

/** The email itself, as it would go out now. It is drawn in a closed frame: nothing in it can run or reach the page. */
function Preview({ storeId, which, demo }: { storeId: string; which: Which; demo: boolean }) {
  const load = useCallback(() => previewReportEmail(storeId, which, demo), [storeId, which, demo]);
  const read = useRead(load, 0, "Could not make the email.");
  if (read.missing) return <p className="mx-note">The email cannot be shown here yet.</p>;
  if (!read.data) return read.error ? <p className="mx-note" role="alert">{read.error} <Button variant="ghost" onClick={read.retry}>Try again</Button></p> : <LoadingState lines={6} />;
  return (
    <div className="mx-stack mx-email-preview">
      <p><span className="mx-note">Subject</span> <strong>{read.data.subject}</strong></p>
      <iframe title={read.data.subject} sandbox="" srcDoc={inert(read.data.html)} />
      <p className="mx-note">This is what would be sent now. Nothing was sent, and links do not open from here.</p>
    </div>
  );
}

function EmailsForm({ see, data, locked, timeZone, storeId, saved, edited }: { /** Opens the email; null for a role that cannot see money. */ see: ((which: Which) => void) | null; data: ReportEmails; locked: string | null; timeZone: string; storeId: string; saved: (d: ReportEmails) => void; edited: () => void }) {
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
  const row = (label: string, on: boolean, set: (v: boolean) => void, now: ReviewEmail, name: Which) => {
    const last = now.lastResult ? resultView(now.lastResult, null) : null;
    return (
      <div className="mx-report-email-row" data-testid={`report-emails-${name}`}>
        <button type="button" role="switch" aria-checked={on} aria-label={label} className="mx-switch" disabled={off} onClick={() => { edited(); set(!on); }}><span aria-hidden="true" /></button>
        <div><strong>{label}</strong><span className="mx-note">{on !== now.on ? (on ? "Will be on after you save." : "Will be off after you save.") : !on ? "Off" : !data.canSend ? "On" : now.nextSendAt ? `Next one: ${formatStoreDate(now.nextSendAt, timeZone, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}, store time` : "On"}</span></div>
        {last ? <span className="mx-report-email-last"><span className="mx-note">Last one</span> <Badge tone={last.tone}>{last.text}</Badge></span> : null}
        {see ? <Button type="button" variant="secondary" onClick={() => see(name)} aria-label={`See the ${name} email`}>See the email</Button> : null}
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
