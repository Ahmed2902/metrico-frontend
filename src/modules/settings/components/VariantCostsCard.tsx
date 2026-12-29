"use client";

import { lockedReason } from "@/modules/team/roles";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, DataTable, EmptyState, LoadingState } from "@/shared/design-system";
import { Drawer } from "@/shared/design-system/Interactive";
import { storeToday } from "@/shared/lib/store-time";
import { CoverageBar } from "@/shared/design-system/kit";
import { applyBulkPercent, listVariantCosts, setCogsOverride, undoBulkPercent, type BulkPercentResult, type VariantCostList, type VariantCostRow } from "@/modules/costs/costs.api";
import { appliesFrom, buildOverride, failureText, money } from "../costs-live.model";
import { EffectiveNote } from "./form-kit";
import { Field, FormErrors } from "./form-kit";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";

const PAGE = 25;
const nameOf = (v: VariantCostRow) => (v.variantTitle && v.variantTitle !== "Default Title" ? v.variantTitle : "Default");

/** What a bulk change did, in words: how many changed and why the others did not. */
export function bulkSummary(r: BulkPercentResult): string {
  const parts = [`${r.counts.applied} ${r.counts.applied === 1 ? "variant" : "variants"} changed to ${r.percent}% of price`];
  if (r.counts.skippedHasCost) parts.push(`${r.counts.skippedHasCost} already had a cost`);
  if (r.counts.skippedNoPrice) parts.push(`${r.counts.skippedNoPrice} have no price`);
  if (r.counts.skippedChangedJustNow) parts.push(`${r.counts.skippedChangedJustNow} changed just now`);
  return `${parts[0]}${parts.length > 1 ? `. Skipped: ${parts.slice(1).join(", ")}` : ""}.`;
}

/* Cost per variant on real data (AHM-313): a coverage bar with Show missing, the variants with their cost or "Not set", and a bulk change that sets a cost as a share of the price,
   with undo. A variant with no cost is Not set, never 0. Only owners and admins can change costs. */
export function VariantCostsCard({ storeId, currency, canEdit, say, timeZone = "UTC" }: { storeId: string; currency: string; canEdit: boolean; say: (text: string) => void; timeZone?: string }) {
  const today = storeToday(timeZone);
  const [editing, setEditing] = useState<VariantCostRow | null>(null);
  const [draft, setDraft] = useState({ cost: "", effective: today, note: "", scope: "variant" as "variant" | "product" });
  const [editErrors, setEditErrors] = useState<string[]>([]);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<VariantCostList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const [percent, setPercent] = useState("");
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [last, setLast] = useState<BulkPercentResult | null>(null);
  const reload = useCallback(() => setN((v) => v + 1), []);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      listVariantCosts(storeId, { onlyMissing, search, page, limit: PAGE })
        .then((d) => { if (!cancelled) { setData(d); setError(null); } })
        .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    }, search ? 250 : 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [storeId, onlyMissing, search, page, n]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1;
  const pctValue = Number(percent);
  const validPercent = percent.trim() !== "" && Number.isFinite(pctValue) && pctValue > 0 && pctValue <= 100;
  const scopeText = onlyMissing ? "every variant without a cost" : replace ? "every variant in this list" : "every variant in this list that has no cost";

  async function apply() {
    if (!validPercent) { setErrors(["Enter a percentage above 0 and up to 100."]); return; }
    setBusy(true); setErrors([]);
    try {
      const result = await applyBulkPercent(storeId, { filter: { onlyMissing: onlyMissing || !replace, search: search.trim() || undefined }, percent: pctValue, replaceExisting: replace });
      setLast(result); say(bulkSummary(result)); reload();
    } catch (e) { setErrors([failureText(e)]); } finally { setBusy(false); }
  }
  async function saveEdit() {
    if (!editing) return;
    const built = buildOverride({ productId: editing.productId, variantId: draft.scope === "variant" ? editing.variantId : "", cost: draft.cost, effective: draft.effective, note: draft.note }, currency, today, timeZone);
    setEditErrors(built.errors ?? []);
    if (!built.value) return;
    setBusy(true);
    try {
      await setCogsOverride(storeId, built.value);
      say(`Cost saved for ${editing.productTitle}${draft.scope === "product" ? ", all its variants" : ""}. ${appliesFrom(draft.effective, today)}`);
      setEditing(null); reload();
    } catch (e) { setEditErrors([failureText(e)]); } finally { setBusy(false); }
  }
  async function undo() {
    if (!last) return;
    setBusy(true); setErrors([]);
    try {
      const r = await undoBulkPercent(storeId, last.batchId);
      say(`Undone: ${r.restored} ${r.restored === 1 ? "variant" : "variants"} restored${r.changedSince ? `, ${r.changedSince} left as they are because they changed since` : ""}.`);
      setLast(null); reload();
    } catch (e) { setErrors([failureText(e)]); } finally { setBusy(false); }
  }

  return (
    <Card title="Cost per variant" padded={false} money>
      <div className="mx-variant-costs" data-testid="variant-costs">
        {error ? <EmptyState title="Could not load variant costs" description={error} action={<Button onClick={reload}>Try again</Button>} /> : !data ? <LoadingState lines={2} compact /> : (
          <>
            <div data-testid="variant-coverage">
              <CoverageBar coverage={{ known: data.coverage.known, total: data.coverage.total }} noun="variants have a cost" actionLabel={onlyMissing ? "Show all" : "Show missing"} onAction={() => { setOnlyMissing((v) => !v); setPage(1); }} />
            </div>
            <div className="mx-row" style={{ flexWrap: "wrap", gap: 8 }}>
              <input type="search" aria-label="Search variants" placeholder="Search product, variant or SKU" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              <span className="mx-filter-meta" data-testid="variant-count">{data.total} {data.total === 1 ? "variant" : "variants"}{onlyMissing ? " without a cost" : ""}</span>
            </div>
            <DataTable
              caption="Cost per variant"
              rows={data.variants}
              rowKey={(v) => v.variantId}
              empty={<EmptyState title={onlyMissing ? "Every variant has a cost" : "No variants match"} />}
              columns={[
                { key: "p", header: "Product", render: (v) => <ProductIdentity productId={v.productId} title={v.productTitle} /> },
                { key: "v", header: "Variant", render: (v) => <span>{nameOf(v)}{v.sku ? <span className="mx-note"> · {v.sku}</span> : null}</span> },
                { key: "pr", header: "Price", align: "end", render: (v) => (v.price === null ? "—" : money(v.price, currency)) },
                { key: "c", header: "Cost per unit", align: "end", render: (v) => (v.unitCost === null || !v.hasCost ? <span className="mx-unknown" data-value-state="unknown" data-testid="cost-not-set">Not set</span> : <span>{money(v.unitCost, currency)}{v.setAsPercentOfPrice !== null ? <span className="mx-note" data-testid="cost-as-percent"> · {Number(v.setAsPercentOfPrice.toFixed(1))}% of price</span> : null}{v.source === "STOCK_ORDER" ? <span className="mx-note" style={{ display: "block" }} data-testid="cost-from-order">Stock order</span> : null}{v.costInProfit != null && v.costInProfit !== v.unitCost ? <span className="mx-note" style={{ display: "block" }} data-testid="cost-in-profit">{money(v.costInProfit, currency)} in profit, by your VAT answers</span> : null}</span>) },
                ...(canEdit ? [{ key: "edit", header: "", align: "end" as const, render: (v: VariantCostRow) => <button type="button" className="mx-icon-button" aria-label={`Edit the cost of ${v.productTitle} ${nameOf(v)}`} title="Edit cost" onClick={() => { setEditing(v); setDraft({ cost: v.unitCost === null ? "" : String(v.unitCost), effective: today, note: "", scope: "variant" }); setEditErrors([]); }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button> }] : []),
              ]}
            />
            <div className="mx-row mx-pager">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="mx-note" data-testid="variant-page">Page {page} of {pages}</span>
              <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
            {data.truncated ? <p className="mx-note" style={{ margin: 0 }}>Only the first variants are listed. Narrow the search to find the rest.</p> : null}
            {canEdit ? (
              <form className="mx-stack" aria-label="Set costs as a share of price" onSubmit={(e) => { e.preventDefault(); void apply(); }}>
                <div className="mx-row" style={{ alignItems: "flex-end", flexWrap: "wrap", gap: 12 }}>
                  <Field label="Cost as a share of price (%)"><input aria-label="Cost as a percentage of price" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} placeholder="For example 40" /></Field>
                  <label className="mx-note" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace costs that are already set</label>
                  <Button type="submit" disabled={busy}>Apply to {scopeText}</Button>
                </div>
                <p className="mx-note" style={{ margin: 0 }}>A variant with no price is skipped. The costs you set here apply from now on, and you can undo the whole change.</p>
                <FormErrors errors={errors} />
              </form>
            ) : <p className="mx-note" style={{ margin: 0 }}>{lockedReason("Only owners and admins can change costs.")}</p>}
            {last ? (
              <p className="mx-note" role="status" data-testid="bulk-result" style={{ margin: 0 }}>{bulkSummary(last)} <button type="button" className="mx-link-button" disabled={busy} onClick={() => void undo()}>Undo this change</button></p>
            ) : null}
          </>
        )}
      </div>
      <Drawer open={editing !== null} onClose={() => setEditing(null)} title="Edit the cost">
        {editing ? (
          <form className="mx-stack" aria-label="Edit the cost of a variant" onSubmit={(e) => { e.preventDefault(); void saveEdit(); }}>
            <p style={{ margin: 0 }}><strong>{editing.productTitle}</strong> <span className="mx-note">{nameOf(editing)}</span></p>
            <Field label="Applies to">
              <select aria-label="Applies to" value={draft.scope} onChange={(e) => setDraft({ ...draft, scope: e.target.value as "variant" | "product" })}>
                <option value="variant">This variant only ({nameOf(editing)})</option>
                <option value="product">All variants of {editing.productTitle} (the cost is shared)</option>
              </select>
            </Field>
            <div className="mx-row">
              <Field label={`Cost per unit (${currency})`}><input aria-label="Cost per unit" inputMode="decimal" value={draft.cost} onChange={(e) => setDraft({ ...draft, cost: e.target.value })} /></Field>
              <Field label="Applies from"><input type="date" aria-label="Applies from" value={draft.effective} onChange={(e) => setDraft({ ...draft, effective: e.target.value })} /></Field>
            </div>
            <Field label="Note (optional)"><input aria-label="Note" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></Field>
            <EffectiveNote text={appliesFrom(draft.effective, today)} />
            {editing.source === "STOCK_ORDER" ? <p className="mx-note" style={{ margin: 0 }} data-testid="corrects-order">This cost comes from a stock order. What you set here corrects it from that day, until the next stock order arrives.</p> : null}
            <FormErrors errors={editErrors} />
            <div className="mx-row"><Button variant="primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save cost"}</Button></div>
          </form>
        ) : null}
      </Drawer>
    </Card>
  );
}
