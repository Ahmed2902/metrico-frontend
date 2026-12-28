"use client";

import { demoDataOn } from "@/shared/lib/demo-guard";
import { useCallback, useEffect, useId, useState } from "react";
import { Button, Card, LoadingState } from "@/shared/design-system";
import { can } from "@/modules/team/roles";
import { getPlanning, saveOverride, saveStoreDefaults, type PlanningDefaults, type PlanningOverride, type PlanningSource } from "../planning.api";
import { daysText, overrideSummary, parseDays, parseOptionalDays } from "../planning.model";
import { useRead } from "./useRead";
import "./lead-times.css";

/* Lead time and safety days, typed by the merchant: for one product beside its stock, and for the whole store in Products > Inventory. The reorder dates and the advice are
   worked out by the server from what is saved here. Until something is saved the days are Metrico's starting values, and that is said. */
export const LEAD_TIME_HREF = "/app/business?tab=products#lead-times";
export const LEAD_LABEL = "Days for this product to arrive", SAFETY_LABEL = "Safety days";
const HELP = "Days to arrive: from the day you order to the day the stock is in your store. Safety days: extra days of stock to keep, in case it comes late or sells faster.";
const lockText = (role: string | null | undefined, demo: boolean) => (demo || demoDataOn() ? "Demo data cannot be changed. On your own store you type your days here." : can(role, "editSettings") ? null : "Only owners and admins can change this.");
const messageOf = (e: unknown) => ((e as { status?: number })?.status === 403 ? "Only owners and admins can change this." : e instanceof Error ? e.message : "Try again in a moment.");

/** Where a value comes from, in the merchant's words. */
export function sourceText(source: PlanningSource, storeConfirmed: boolean): string {
  if (source === "VARIANT") return "Set for one variant";
  if (source === "PRODUCT") return "Set for this product";
  return storeConfirmed ? "Your store default" : "Metrico's starting value, not confirmed by you";
}

function Days({ label, value, placeholder, note, locked, onChange }: { label: string; value: string; placeholder?: string; note: string; locked: boolean; onChange: (v: string) => void }) {
  const id = useId();
  return <div className="mx-lead-field"><label htmlFor={id}>{label}</label><input id={id} inputMode="numeric" autoComplete="off" disabled={locked} value={value} placeholder={placeholder} aria-describedby={`${id}-n`} onChange={(e) => onChange(e.target.value)} /><span id={`${id}-n`} className="mx-note">{note}</span></div>;
}

/** One product's own days. An empty box follows the store default. */
export function ProductLeadTimes({ storeId, productId, role, demo, variantIds, onSaved }: { storeId: string; productId: string; role: string | null | undefined; demo: boolean; /** Every variant of the product: one with its own days is not touched by a change here. */ variantIds: string[]; onSaved: () => void }) {
  const [version, setVersion] = useState(0);
  const load = useCallback(() => getPlanning(storeId, demo), [storeId, demo]);
  const read = useRead(load, version, "Could not load the days."), own = read.data?.overrides.find((o) => o.productId === productId && o.variantId === null) ?? null;
  if (read.missing) return null;
  if (!read.data) return read.error ? <p className="mx-note" role="alert">{read.error} <Button variant="ghost" onClick={read.retry}>Try again</Button></p> : <LoadingState lines={2} compact />;
  return <ProductForm key={`${own?.leadTimeDays}|${own?.safetyBufferDays}`} storeId={storeId} productId={productId} own={own} defaults={read.data.defaults} locked={lockText(role, demo)} variantsWithOwn={read.data.overrides.filter((o) => o.variantId !== null && variantIds.includes(o.variantId) && (o.leadTimeDays !== null || o.safetyBufferDays !== null)).length} saved={() => { setVersion((v) => v + 1); onSaved(); }} />;
}

function ProductForm({ storeId, productId, own, defaults, locked, variantsWithOwn, saved }: { storeId: string; productId: string; own: PlanningOverride | null; defaults: PlanningDefaults; locked: string | null; variantsWithOwn: number; saved: () => void }) {
  const start = { lead: own?.leadTimeDays?.toString() ?? "", safety: own?.safetyBufferDays?.toString() ?? "" };
  const [d, setD] = useState(start), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const note = (value: number | null, fallback: number) => (value !== null ? sourceText("PRODUCT", true) : `${sourceText("STORE", defaults.merchantConfirmed)}: ${daysText(fallback)}`);
  async function save(next: typeof d) {
    const lead = parseOptionalDays(next.lead, "Days to arrive"), safety = parseOptionalDays(next.safety, "Safety days");
    if (!lead.ok || !safety.ok) { setError(!lead.ok ? lead.error : !safety.ok ? safety.error : ""); return; }
    // Only what changed is sent, so an untouched box is left as it is.
    const change = { ...(lead.value !== (own?.leadTimeDays ?? null) ? { leadTimeDays: lead.value } : {}), ...(safety.value !== (own?.safetyBufferDays ?? null) ? { safetyBufferDays: safety.value } : {}) };
    if (!Object.keys(change).length) { setError("Nothing changed."); return; }
    setBusy(true); setError("");
    try { await saveOverride(storeId, { productId, ...change }); saved(); }
    catch (e) { setError(`Not saved. ${messageOf(e)}`); setBusy(false); }
  }
  return (
    <form className="mx-lead" aria-label="Days for this product" data-testid="product-lead-times" noValidate onSubmit={(e) => { e.preventDefault(); void save(d); }}>
      <div className="mx-lead-row">
        <Days label={LEAD_LABEL} value={d.lead} placeholder={String(defaults.leadTimeDays)} note={note(own?.leadTimeDays ?? null, defaults.leadTimeDays)} locked={Boolean(locked) || busy} onChange={(lead) => setD({ ...d, lead })} />
        <Days label={SAFETY_LABEL} value={d.safety} placeholder={String(defaults.safetyBufferDays)} note={note(own?.safetyBufferDays ?? null, defaults.safetyBufferDays)} locked={Boolean(locked) || busy} onChange={(safety) => setD({ ...d, safety })} />
        {locked ? null : <div className="mx-lead-acts"><Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save days"}</Button>{own && (own.leadTimeDays !== null || own.safetyBufferDays !== null) ? <Button type="button" variant="ghost" disabled={busy} onClick={() => { setD({ lead: "", safety: "" }); void save({ lead: "", safety: "" }); }}>Use the store default</Button> : null}</div>}
      </div>
      {error ? <p role="alert" className="mx-lead-error">{error}</p> : null}
      <p className="mx-note">{HELP} {locked ?? "An empty box follows your store default."}</p>
      {variantsWithOwn > 0 ? <p className="mx-note" data-testid="variants-own-days">{variantsWithOwn === 1 ? "One variant has its own days and keeps them." : `${variantsWithOwn} variants have their own days and keep them.`}</p> : null}
    </form>
  );
}

/** The days every product follows until it has its own, and the products that do. */
export function StoreLeadTimes({ storeId, role, demo = false, onSaved }: { storeId: string; role: string | null | undefined; demo?: boolean; onSaved?: () => void }) {
  const [version, setVersion] = useState(0), [said, setSaid] = useState("");
  const load = useCallback(() => getPlanning(storeId, demo), [storeId, demo]);
  const read = useRead(load, version, "Could not load your days.");
  const ready = Boolean(read.data);
  // Links from a product and from the Brain land here. The parts above load after it, so it is brought back into view until they have, or until the merchant scrolls.
  useEffect(() => {
    if (!ready || window.location.hash !== "#lead-times") return;
    const go = () => document.getElementById("lead-times")?.scrollIntoView({ block: "start", behavior: "instant" });
    const grown = new ResizeObserver(go), stops = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const stop = () => { grown.disconnect(); window.clearTimeout(end); stops.forEach((e) => window.removeEventListener(e, stop)); };
    const end = window.setTimeout(stop, 8000);
    grown.observe(document.body);
    stops.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return stop;
  }, [ready]);
  if (read.missing) return null;
  const products = read.data?.overrides.filter((o) => o.leadTimeDays !== null || o.safetyBufferDays !== null) ?? [];
  return (
    <div id="lead-times" className="mx-lead-anchor">
      <Card title="How long new stock takes to arrive">
        <div className="mx-stack" data-testid="store-lead-times">
          {!read.data ? (read.error ? <p className="mx-note" role="alert">{read.error} <Button variant="ghost" onClick={read.retry}>Try again</Button></p> : <LoadingState lines={2} compact />)
            : <DefaultsForm key={`${read.data.defaults.leadTimeDays}|${read.data.defaults.safetyBufferDays}|${read.data.defaults.merchantConfirmed}`} storeId={storeId} defaults={read.data.defaults} locked={lockText(role, demo)} saved={(text) => { setSaid(text); setVersion((v) => v + 1); onSaved?.(); }} />}
          <p role="status" className="mx-note mx-lead-said">{said}</p>
          {products.length ? (
            <div data-testid="own-lead-times">
              <h3 className="mx-section-title">Products with their own days</h3>
              <ul className="mx-plain">{products.map((o) => <li key={o.id}><strong>{[o.productTitle, o.variantTitle].filter(Boolean).join(", ") || "A product"}</strong> <span className="mx-note">{overrideSummary({ ...o, supplierName: null }).join(" · ")}</span></li>)}</ul>
              <p className="mx-note">Open a product to change its days.</p>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

function DefaultsForm({ storeId, defaults, locked, saved }: { storeId: string; defaults: PlanningDefaults; locked: string | null; saved: (text: string) => void }) {
  const [d, setD] = useState({ lead: String(defaults.leadTimeDays), safety: String(defaults.safetyBufferDays) }), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const note = sourceText("STORE", defaults.merchantConfirmed), same = d.lead.trim() === String(defaults.leadTimeDays) && d.safety.trim() === String(defaults.safetyBufferDays);
  async function save() {
    const lead = parseDays(d.lead, "Days to arrive"), safety = parseDays(d.safety, "Safety days");
    if (!lead.ok || !safety.ok) { setError(!lead.ok ? lead.error : !safety.ok ? safety.error : ""); return; }
    setBusy(true); setError("");
    // The low stock level is asked for with every change, so the saved one is sent back as it is.
    try { await saveStoreDefaults(storeId, { restockLeadTimeDays: lead.value, safetyBufferDays: safety.value, lowStockThreshold: defaults.lowStockThreshold }); saved("Saved. The reorder dates now use these days."); }
    catch (e) { setError(`Not saved. ${messageOf(e)}`); setBusy(false); }
  }
  return (
    <form className="mx-lead" aria-label="Days for every product" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="mx-lead-row">
        <Days label="Days for stock to arrive" value={d.lead} note={note} locked={Boolean(locked) || busy} onChange={(lead) => setD({ ...d, lead })} />
        <Days label={SAFETY_LABEL} value={d.safety} note={note} locked={Boolean(locked) || busy} onChange={(safety) => setD({ ...d, safety })} />
        {locked ? null : <div className="mx-lead-acts"><Button type="submit" variant="primary" disabled={busy || (same && defaults.merchantConfirmed)}>{busy ? "Saving…" : same && !defaults.merchantConfirmed ? "These are right" : "Save days"}</Button></div>}
      </div>
      {error ? <p role="alert" className="mx-lead-error">{error}</p> : null}
      <p className="mx-note">{HELP} Used for every product without its own days.{locked ? ` ${locked}` : ""}</p>
    </form>
  );
}
