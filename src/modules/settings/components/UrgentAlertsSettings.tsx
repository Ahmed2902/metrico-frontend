"use client";

import { useEffect, useState } from "react";
import { formatDateTime } from "@/shared/lib/format";
import { getUrgentAlerts, saveUrgentAlerts, type UrgentAlert, type UrgentAlerts, type UrgentAlertSettings } from "../urgent-alerts.api";
import "./urgent-alerts.css";

const KINDS: { key: "adsNoOrders" | "adFunds" | "refusals" | "guardrails"; label: string; hint: string }[] = [
  { key: "adsNoOrders", label: "Ads spending with no orders", hint: "A campaign spent more than twice its break-even cost today and no order is credited to it." },
  { key: "adFunds", label: "Ad money running out", hint: "An ad account has less than a day of spend left, or its limit is used up." },
  { key: "refusals", label: "Many refused parcels", hint: "Refusals today are more than twice your normal day. Needs a courier." },
  { key: "guardrails", label: "A limit you set is crossed", hint: "Daily ad spend, margin or refusal rate, from Goals in Brain." },
];
const STATUS: Record<UrgentAlert["status"], string> = { SENT: "Emailed", SENDING: "Sending", PENDING: "Waiting to be sent", EXPIRED: "Not sent" };
const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Which urgent alerts are sent, when they stay quiet, and the last ones. Nothing is drawn on a server that does not have them. */
export function UrgentAlertsSettings({ storeId, on, canChange, onRead }: { storeId: string; /** The main switch. */ on: boolean; canChange: boolean; /** Told what the server answered, for the main switch on demo data. */ onRead?: (data: UrgentAlerts) => void }) {
  const [data, setData] = useState<UrgentAlerts | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    getUrgentAlerts(storeId).then((d) => { if (!off) { setData(d); setLoadError(false); onRead?.(d); } }, (e: unknown) => { if (!off) setLoadError((e as { status?: number })?.status !== 404); });
    return () => { off = true; };
  }, [storeId, attempt, onRead]);
  if (loadError) return <p role="alert" className="mx-note" style={{ margin: 0 }}>Could not read the urgent alerts. <button type="button" className="mx-link-button" onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>;
  if (!data) return null;
  const s = data.settings;
  async function save(change: Partial<UrgentAlertSettings>) {
    const before = data!;
    setBusy(true); setMessage(null); setData({ ...before, settings: { ...before.settings, ...change } });
    try { await saveUrgentAlerts(storeId, change); setMessage({ ok: true, text: "Saved." }); }
    catch (e) {
      setData(before);
      setMessage({ ok: false, text: (e as { status?: number })?.status === 403 ? "Only owners and admins can change this." : e instanceof Error ? e.message : "Could not save this." });
    } finally { setBusy(false); }
  }
  const locked = !canChange || busy;
  const picker = (key: "quietFromHour" | "quietToHour", label: string) => (
    <label className="mx-filter-field"><span>{label}</span><select aria-label={label} disabled={locked} value={s[key]} onChange={(e) => void save({ [key]: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hour(h)}</option>)}</select></label>
  );
  return (
    <section className="mx-urgent" aria-label="Urgent alerts" data-testid="urgent-alerts">
      <h3 className="mx-section-title">Urgent alerts</h3>
      <p className="mx-note">Checked every hour and emailed to owners and admins, at most once a day each.{on ? "" : " Turn on Business alerts to get them."}</p>
      <ul className="mx-plain">
        {KINDS.map((k) => (
          <li key={k.key}>
            <button type="button" role="switch" aria-checked={s[k.key]} aria-label={k.label} className="mx-switch" disabled={locked} onClick={() => void save({ [k.key]: !s[k.key] })}><span aria-hidden="true" /></button>
            <div><strong>{k.label}</strong><span className="mx-note">{k.hint}</span></div>
          </li>
        ))}
      </ul>
      <div className="mx-row mx-urgent-quiet">{picker("quietFromHour", "Quiet from")}{picker("quietToHour", "Quiet until")}<span className="mx-note" data-testid="quiet-note">{s.quietFromHour === s.quietToHour ? "No quiet time: alerts are sent at any hour." : `Nothing is sent from ${hour(s.quietFromHour)} to ${hour(s.quietToHour)}, store time. It goes out in one email after that.`}</span></div>
      <p className="mx-note">Meta and Google Ads update once a day unless you sync, so an alert about today&apos;s spend can come late.</p>
      {message ? <p role={message.ok ? "status" : "alert"} className="mx-note" style={message.ok ? undefined : { color: "var(--mx-danger)" }} data-testid="urgent-message">{message.text}</p> : null}
      <h4 className="mx-section-title">Last alerts</h4>
      {data.recent.length === 0 ? <p className="mx-note">None yet.</p> : (
        <ul className="mx-plain" data-testid="urgent-recent">
          {data.recent.map((a) => <li key={a.id}><div><strong>{a.headline}</strong>{a.detail ? <span className="mx-note">{a.detail}</span> : null}<span className="mx-note">{STATUS[a.status] ?? "Not known"} · {formatDateTime(a.sentAt ?? a.createdAt)}{a.screen ? ` · See ${a.screen}` : ""}</span></div></li>)}
        </ul>
      )}
      {data.recentRestricted ? <p className="mx-note">Alerts about money are not shown for your role.</p> : null}
    </section>
  );
}
