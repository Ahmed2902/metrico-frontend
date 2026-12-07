"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, EmptyState } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getPlanning, getPlanningHistory, getVariantPlanning, removeOverride, saveOverride, saveStoreDefaults, type PlanningHistory, type PlanningSettings, type Resolved, type VariantPlanning as VariantPlan } from "../planning.api";
import { SOURCE_LABEL, daysText, describeValues, historyScope, overrideSummary, parseDays, parseOptionalDays, parseSlowDays, parseSupplier } from "../planning.model";

type Notice = { tone: "success" | "danger"; text: string } | null;
const errText = (e: unknown, fallback: string) => ((e as { status?: number }).status === 403 ? "Only owners and admins can change this." : e instanceof Error && e.message ? e.message : fallback);

/* Lead time, safety buffer and supplier. Until you save once, the store numbers are Metrico's starting values, not your supplier terms. */
export function PlanningSettingsCard({ storeId, canEdit, timeZone }: { storeId: string; canEdit: boolean; timeZone: string }) {
  const [data, setData] = useState<PlanningSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getPlanning(storeId).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) { setData(null); setError(e instanceof Error ? e.message : "Could not load lead times."); } });
    return () => { cancelled = true; };
  }, [storeId, attempt]);
  if (error) return <Card title="Lead time and supplier"><EmptyState title="Could not load lead times" description={error} action={<Button onClick={reload}>Try again</Button>} /></Card>;
  if (!data) return <Card title="Lead time and supplier"><EmptyState title="Loading…" /></Card>;
  return (
    <Card title="Lead time, safety buffer and supplier">
      <div className="mx-stack" data-testid="planning-live">
        <p className="mx-note" style={{ margin: 0 }}>{data.resolutionOrder}</p>
        <DefaultsForm key={`${data.defaults.slowMovingDays ?? "x"}-${data.defaults.leadTimeDays}-${data.defaults.safetyBufferDays}-${data.defaults.supplierName}-${data.defaults.lowStockThreshold}-${data.defaults.merchantConfirmed}`} storeId={storeId} d={data.defaults} canEdit={canEdit} onSaved={reload} />
        <Overrides storeId={storeId} items={data.overrides} canEdit={canEdit} onChanged={reload} timeZone={timeZone} />
        <History storeId={storeId} timeZone={timeZone} version={attempt} />
      </div>
    </Card>
  );
}

function DefaultsForm({ storeId, d, canEdit, onSaved }: { storeId: string; d: PlanningSettings["defaults"]; canEdit: boolean; onSaved: () => void }) {
  const [lead, setLead] = useState(String(d.leadTimeDays));
  const [buffer, setBuffer] = useState(String(d.safetyBufferDays));
  const [supplier, setSupplier] = useState(d.supplierName ?? "");
  const [threshold, setThreshold] = useState(String(d.lowStockThreshold));
  const [slow, setSlow] = useState(d.slowMovingDays === undefined ? "" : String(d.slowMovingDays));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [forbidden, setForbidden] = useState(false);
  const readOnly = !canEdit || forbidden;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const l = parseDays(lead, "Lead time"), b = parseDays(buffer, "Safety buffer"), s = parseSupplier(supplier);
    const t = /^\d+$/.test(threshold.trim()) && Number(threshold) <= 1_000_000 ? Number(threshold) : null;
    const sl = d.slowMovingDays === undefined ? null : parseSlowDays(slow);
    const errs = [l.ok ? null : l.error, b.ok ? null : b.error, s.ok ? null : s.error, sl && !sl.ok ? sl.error : null, t === null ? "Low-stock threshold must be a whole number of units from 0 to 1,000,000." : null].filter((x): x is string => x !== null);
    setErrors(errs);
    if (errs.length || !l.ok || !b.ok || !s.ok || t === null) return;
    setBusy(true); setNotice(null);
    try {
      await saveStoreDefaults(storeId, { restockLeadTimeDays: l.value, lowStockThreshold: t, safetyBufferDays: b.value, supplierName: s.value, ...(sl && sl.ok ? { slowMovingDays: sl.value } : {}) });
      setNotice({ tone: "success", text: "Saved. These are now your numbers." });
      onSaved();
    } catch (err) {
      if ((err as { status?: number }).status === 403) setForbidden(true);
      setNotice({ tone: "danger", text: errText(err, "Could not save.") });
    } finally { setBusy(false); }
  };
  return (
    <form className="mx-stack" onSubmit={submit} data-testid="planning-defaults" data-confirmed={d.merchantConfirmed} aria-label="Store defaults">
      <div className="mx-row"><h3 className="mx-section-title" style={{ margin: 0 }}>Store defaults</h3>{d.merchantConfirmed ? <Badge tone="success">Set by you</Badge> : <Badge tone="warning">Not set by you yet</Badge>}</div>
      {!d.merchantConfirmed ? <p className="mx-note" style={{ margin: 0 }} data-testid="planning-starting">These are Metrico starting values ({daysText(d.leadTimeDays)} lead time, {daysText(d.safetyBufferDays)} safety buffer), not your supplier terms. Save once to make them yours.</p> : d.reviewedAt ? <p className="mx-note" style={{ margin: 0 }}>Last saved {formatStoreDate(d.reviewedAt, "UTC", { month: "short", day: "numeric", year: "numeric" })}.</p> : null}
      <div className="mx-row">
        <label className="mx-filter-field"><span>Lead time (days)</span><input aria-label="Store lead time days" inputMode="numeric" value={lead} onChange={(e) => setLead(e.target.value)} disabled={readOnly || busy} /></label>
        <label className="mx-filter-field"><span>Safety buffer (days)</span><input aria-label="Store safety buffer days" inputMode="numeric" value={buffer} onChange={(e) => setBuffer(e.target.value)} disabled={readOnly || busy} /></label>
        <label className="mx-filter-field"><span>Default supplier</span><input aria-label="Default supplier" value={supplier} maxLength={120} onChange={(e) => setSupplier(e.target.value)} disabled={readOnly || busy} placeholder="Optional" /></label>
        <label className="mx-filter-field"><span>Low-stock threshold (units)</span><input aria-label="Low-stock threshold" inputMode="numeric" value={threshold} onChange={(e) => setThreshold(e.target.value)} disabled={readOnly || busy} /></label>
        {d.slowMovingDays !== undefined ? <label className="mx-filter-field"><span>Slow-moving after (days of cover)</span><input aria-label="Slow-moving days" inputMode="numeric" value={slow} onChange={(e) => setSlow(e.target.value)} disabled={readOnly || busy} /></label> : null}
      </div>
      <p className="mx-note" style={{ margin: 0 }}>Reorder cover = lead time plus safety buffer: {Number.isFinite(Number(lead) + Number(buffer)) ? daysText(Number(lead) + Number(buffer)) : "Unknown"} of sales.</p>
      {errors.length ? <ul className="mx-plain" role="alert" data-testid="planning-errors">{errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
      {readOnly ? <p className="mx-note" style={{ margin: 0 }} data-testid="planning-readonly">Only owners and admins can change this.</p> : <div><Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save defaults"}</Button></div>}
      {notice ? <p role="status" data-tone={notice.tone} className="mx-note" style={{ margin: 0 }} data-testid="planning-notice">{notice.text}</p> : null}
    </form>
  );
}

function Overrides({ storeId, items, canEdit, onChanged, timeZone }: { storeId: string; items: PlanningSettings["overrides"]; canEdit: boolean; onChanged: () => void; timeZone: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const remove = async (id: string, name: string) => {
    setBusy(id); setNotice(null);
    try { await removeOverride(storeId, id); setNotice({ tone: "success", text: `${name} now follows the level above.` }); onChanged(); }
    catch (e) { setNotice({ tone: "danger", text: errText(e, "Could not remove this override.") }); }
    finally { setBusy(null); }
  };
  return (
    <section aria-label="Overrides" data-testid="planning-overrides">
      <h3 className="mx-section-title" style={{ margin: 0 }}>Products and variants with their own numbers</h3>
      {items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>None. Every product follows the store default. Open a variant in the stock table to set its own lead time or supplier.</p> : (
        <ul className="mx-evidence">
          {items.map((o) => {
            const name = o.scope === "VARIANT" ? `${o.productTitle ?? "Product"}${o.variantTitle && o.variantTitle !== "Default Title" ? ` · ${o.variantTitle}` : ""}` : (o.productTitle ?? "Product");
            const sets = overrideSummary(o);
            return (
              <li key={o.id} data-testid={`override-${o.id}`}>
                <span className="mx-evidence-label"><strong>{name}</strong> <Badge tone="neutral">{o.scope === "VARIANT" ? "Variant" : "Product"}</Badge></span>
                <span>{sets.length ? sets.join(" · ") : "Follows the level above"}</span>
                <span className="mx-note">Updated {formatStoreDate(o.updatedAt, timeZone, { month: "short", day: "numeric", year: "numeric" })}. Anything not listed follows the level above.</span>
                {canEdit ? <div><Button variant="ghost" disabled={busy === o.id} onClick={() => void remove(o.id, name)} aria-label={`Remove override for ${name}`}>Follow the level above</Button></div> : null}
              </li>
            );
          })}
        </ul>
      )}
      {notice ? <p role="status" data-tone={notice.tone} className="mx-note" style={{ margin: 0 }} data-testid="override-notice">{notice.text}</p> : null}
    </section>
  );
}

function History({ storeId, timeZone, version }: { storeId: string; timeZone: string; version: number }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PlanningHistory | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    getPlanningHistory(storeId, page, 10).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the history."); });
    return () => { cancelled = true; };
  }, [storeId, page, open, version]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  return (
    <section aria-label="History" data-testid="planning-history">
      <div className="mx-row"><h3 className="mx-section-title" style={{ margin: 0 }}>Who changed what</h3><Button variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide history" : "Show history"}</Button></div>
      {open ? (error ? <p className="mx-note" role="alert">{error}</p> : !data ? <p className="mx-note">Loading…</p> : data.items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No changes yet.</p> : (
        <>
          <DataTable caption="Planning history" rows={data.items} rowKey={(h) => h.id ?? `${h.changedAt}-${h.scope}-${h.variantId ?? h.productId ?? "s"}`} columns={[
            { key: "w", header: "When", render: (h) => formatStoreDate(h.changedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) },
            { key: "s", header: "What", render: (h) => historyScope(h) },
            { key: "b", header: "Before", render: (h) => describeValues(h.before) },
            { key: "a", header: "After", render: (h) => describeValues(h.after) },
            { key: "u", header: "Changed by", render: (h) => (h.changedByUserId ? `User ${h.changedByUserId.slice(0, 8)}` : "Not recorded") },
          ]} />
          {pages > 1 ? <div className="mx-row mx-pager"><Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span className="mx-note">Page {data.page} of {pages}</span><Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div> : null}
        </>
      )) : null}
    </section>
  );
}

const Field = ({ label, r, fmt }: { label: string; r: Resolved<number | string | null>; fmt?: (v: number) => string }) => (
  <div data-source={r.source}><dt>{label}</dt><dd>{r.value === null ? <span className="mx-note">None set</span> : typeof r.value === "number" ? (fmt ? fmt(r.value) : r.value) : r.value} <Badge tone={r.source === "VARIANT" ? "info" : "neutral"}>{SOURCE_LABEL[r.source]}</Badge>{!r.merchantConfirmed && r.source !== "NONE" ? <> <Badge tone="warning">Not set by you yet</Badge></> : null}</dd></div>
);

/** What applies to one variant and where each value comes from, with a form to give it its own numbers. */
export function VariantPlanning({ storeId, variantId, canEdit }: { storeId: string; variantId: string; canEdit: boolean }) {
  const [d, setD] = useState<VariantPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getVariantPlanning(storeId, variantId).then((r) => { if (!cancelled) setD(r); }).catch((e: unknown) => { if (!cancelled) { setD(null); setError(e instanceof Error ? e.message : "Could not load lead time."); } });
    return () => { cancelled = true; };
  }, [storeId, variantId, attempt]);
  return (
    <section aria-label="Lead time and supplier" data-testid="variant-planning">
      <h3 className="mx-section-title">Lead time and supplier</h3>
      {error ? <div><p className="mx-note" role="alert" style={{ margin: 0 }}>{error}</p><Button onClick={() => setAttempt(attempt + 1)}>Try again</Button></div> : !d ? <p className="mx-note" style={{ margin: 0 }}>Loading…</p> : (
        <div className="mx-stack">
          <dl className="mx-finding-meta">
            <Field label="Lead time" r={d.planning.leadTimeDays} fmt={daysText} />
            <Field label="Safety buffer" r={d.planning.safetyBufferDays} fmt={daysText} />
            <Field label="Supplier" r={d.planning.supplierName} />
            <div><dt>Reorder cover</dt><dd>{daysText(d.planning.coverDays)} of sales</dd></div>
          </dl>
          <p className="mx-note" style={{ margin: 0 }}>{d.resolutionOrder}</p>
          {canEdit ? (editing ? <VariantForm storeId={storeId} variantId={variantId} plan={d} onDone={() => { setEditing(false); setAttempt(attempt + 1); }} onCancel={() => setEditing(false)} /> : <div><Button onClick={() => setEditing(true)}>Set this variant&apos;s own numbers</Button></div>) : <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can change this.</p>}
        </div>
      )}
    </section>
  );
}

function VariantForm({ storeId, variantId, plan, onDone, onCancel }: { storeId: string; variantId: string; plan: VariantPlan; onDone: () => void; onCancel: () => void }) {
  const own = (r: Resolved<unknown>) => r.source === "VARIANT";
  const [lead, setLead] = useState(own(plan.planning.leadTimeDays) ? String(plan.planning.leadTimeDays.value) : "");
  const [buffer, setBuffer] = useState(own(plan.planning.safetyBufferDays) ? String(plan.planning.safetyBufferDays.value) : "");
  const [supplier, setSupplier] = useState(own(plan.planning.supplierName) ? (plan.planning.supplierName.value ?? "") : "");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const l = parseOptionalDays(lead, "Lead time"), b = parseOptionalDays(buffer, "Safety buffer"), s = parseSupplier(supplier);
    const errs = [l.ok ? null : l.error, b.ok ? null : b.error, s.ok ? null : s.error].filter((x): x is string => x !== null);
    setErrors(errs);
    if (errs.length || !l.ok || !b.ok || !s.ok) return;
    setBusy(true); setFailure(null);
    try { await saveOverride(storeId, { variantId, leadTimeDays: l.value, safetyBufferDays: b.value, supplierName: s.value }); onDone(); }
    catch (err) { setFailure(errText(err, "Could not save.")); }
    finally { setBusy(false); }
  };
  return (
    <form className="mx-stack" onSubmit={submit} aria-label="Variant planning" data-testid="variant-planning-form">
      <p className="mx-note" style={{ margin: 0 }}>Leave a box empty to follow its product or the store default.</p>
      <div className="mx-row">
        <label className="mx-filter-field"><span>Lead time (days)</span><input aria-label="Variant lead time days" inputMode="numeric" value={lead} onChange={(e) => setLead(e.target.value)} disabled={busy} /></label>
        <label className="mx-filter-field"><span>Safety buffer (days)</span><input aria-label="Variant safety buffer days" inputMode="numeric" value={buffer} onChange={(e) => setBuffer(e.target.value)} disabled={busy} /></label>
        <label className="mx-filter-field"><span>Supplier</span><input aria-label="Variant supplier" value={supplier} maxLength={120} onChange={(e) => setSupplier(e.target.value)} disabled={busy} /></label>
      </div>
      {errors.length ? <ul className="mx-plain" role="alert">{errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
      {failure ? <p role="alert" className="mx-note" style={{ margin: 0 }}>{failure}</p> : null}
      <div className="mx-row"><Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save"}</Button><Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button></div>
    </form>
  );
}
