"use client";

import { demoDataOn } from "@/shared/lib/demo-guard";
import { lockedReason } from "@/modules/team/roles";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { RowSheet } from "@/shared/design-system/kit";
import { Drawer } from "@/shared/design-system/Interactive";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import {
  endCogsOverride, endCostItem, createCostItem, listCogsOverrides, listCostItems, newCostItemVersion, setCogsOverride,
  type CogsOverride, type CostBasis, type CostCategory, type CostItem, type CostItemScope,
} from "@/modules/costs/costs.api";
import { endFeeRule, listFeeGateways, listFeeRules, putFeeRule, type FeeGateway, type FeeRule } from "@/modules/costs/payment-fees.api";
import { changeFixedCost, createFixedCost, createOneOff, deleteOneOff, endFixedCost, listFixedCosts, listOneOffs, type FixedCost, type OneOffExpense } from "@/modules/costs/operating-costs.api";
import { listExpenses } from "@/modules/expenses/expenses.api";
import { getProductVariants, searchProducts, variantLabel, type ProductChoice, type VariantChoice } from "../costs-products.api";
import {
  BASIS_LABEL, CATEGORY_LABEL, CHOOSABLE_SCOPES, SCOPE_LABEL, appliesFrom, blankItem, buildCostItem, buildFeeRule, buildFixedCost, buildOneOff, buildOverride,
  failureText, itemAmountText, money, monthOf, parseAmount, startOfDay, type ItemDraft,
} from "../costs-live.model";
import { EffectiveNote, Field, FormErrors } from "./form-kit";
import { VariantCostsCard } from "./VariantCostsCard";

/* The store's real costs, read and changed through the cost endpoints. Every change is dated and applies from that date: reports for earlier dates
   keep the values they were saved with. A cost nobody entered is Unknown and is never shown or sent as 0. Only owners and admins can change anything. */

type Load<T> = { data: T | null; error: string | null; reload: () => void };
function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): Load<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  useEffect(() => {
    let cancelled = false;
    run().then((d) => { if (!cancelled) { setData(d); setError(null); } }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
  }, [run, n]);
  return { data, error, reload: () => setN((v) => v + 1) };
}

type Ctx = { storeId: string; currency: string; timeZone: string; today: string; canEdit: boolean; say: (text: string) => void; message: string | null };

function Block<T>({ title, load, money: isMoney, action, children }: { title: string; load: Load<T>; money?: boolean; /** The button that adds to the list, beside the title. */ action?: ReactNode; children: (data: T) => ReactNode }) {
  return (
    <Card title={title} money={isMoney} padded={false} actions={load.data === null ? null : action}>
      {load.error ? <EmptyState title={`Could not load ${title.toLowerCase()}`} description={load.error} action={<Button onClick={load.reload}>Try again</Button>} /> : load.data === null ? <div className="mx-card-body"><LoadingState lines={2} compact /></div> : children(load.data)}
    </Card>
  );
}

/* Each cost form opens in a side panel from a button on its card, and closes by itself when the save reports back. */
function FormDrawer({ label, title, message, ask = 0, children }: { label: string; title: string; message: string | null; ask?: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [message]);
  useEffect(() => { if (ask > 0) setOpen(true); }, [ask]);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{label}</Button>
      <Drawer open={open} onClose={() => setOpen(false)} title={title}>{children}</Drawer>
    </>
  );
}

const since = (iso: string | null | undefined, tz: string) => (iso ? formatStoreDate(iso, tz, { month: "short", day: "numeric", year: "numeric" }) : "");

/** One action button that says what failed instead of failing silently. */
function useAction(ctx: Ctx) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  async function run(task: () => Promise<unknown>, done: string, after?: () => void): Promise<boolean> {
    setBusy(true); setErrors([]);
    try { await task(); ctx.say(done); after?.(); return true; } catch (e) { setErrors([failureText(e)]); return false; } finally { setBusy(false); }
  }
  return { busy, errors, setErrors, run };
}

/* ---------- COGS overrides ---------- */

function ProductPicker({ ctx, productId, variantId, onChange, idPrefix }: { ctx: Ctx; productId: string; variantId: string; onChange: (productId: string, variantId: string) => void; idPrefix: string }) {
  const q = "";
  const [products, setProducts] = useState<ProductChoice[] | null>(null);
  const [variants, setVariants] = useState<VariantChoice[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => { searchProducts(ctx.storeId, q, 100).then((r) => { if (!cancelled) { setProducts(r); setError(null); } }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load products."); }); }, q ? 250 : 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [ctx.storeId, q]);
  useEffect(() => {
    let cancelled = false;
    if (!productId) { setVariants([]); return; }
    getProductVariants(ctx.storeId, productId).then((r) => { if (!cancelled) setVariants(r.variants); }).catch(() => { if (!cancelled) setVariants([]); });
    return () => { cancelled = true; };
  }, [ctx.storeId, productId]);
  const chosen = products?.find((p) => p.id === productId);
  return (
    <>
      <Field label="Product">
        <select aria-label={`${idPrefix} product`} value={productId} onChange={(e) => onChange(e.target.value, "")}>
          <option value="">{products === null ? "Loading products…" : "Choose a product"}</option>
          {chosen || !productId ? null : <option value={productId}>Selected product</option>}
          {(products ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </Field>
      <Field label="Variant" hint={variants.length > 1 ? undefined : "Applies to the whole product"}>
        <select aria-label={`${idPrefix} variant`} value={variantId} disabled={!productId || variants.length < 2} onChange={(e) => onChange(productId, e.target.value)}>
          <option value="">All variants</option>
          {variants.map((v) => <option key={v.id} value={v.id}>{variantLabel(v)}</option>)}
        </select>
      </Field>
      {error ? <p className="mx-note" role="alert">{error}</p> : null}
    </>
  );
}

function OverridesCard({ ctx }: { ctx: Ctx }) {
  const load = useLoad(() => listCogsOverrides(ctx.storeId), [ctx.storeId]);
  const names = useLoad(() => searchProducts(ctx.storeId, "", 100), [ctx.storeId]);
  const [d, setD] = useState({ productId: "", variantId: "", cost: "", effective: ctx.today, note: "" });
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  const titleOf = (o: CogsOverride) => (o.scopeType === "PRODUCT" ? names.data?.find((p) => p.id === o.scopeId)?.title : undefined) ?? (o.scopeType === "VARIANT" ? "A variant" : "A product");
  return (
    <Block title="Cost of goods per product" load={load} money action={ctx.canEdit ? (
            <FormDrawer label="New override" title="Set a product cost" message={ctx.message}>
            <form className="mx-stack" aria-label="Add a cost override" onSubmit={async (e) => {
              e.preventDefault();
              const built = buildOverride(d, ctx.currency, ctx.today, ctx.timeZone);
              setErrors(built.errors ?? []);
              if (!built.value) return;
              await act.run(() => setCogsOverride(ctx.storeId, built.value), `Cost override saved. ${appliesFrom(d.effective, ctx.today)}`, () => { setD({ productId: "", variantId: "", cost: "", effective: ctx.today, note: "" }); load.reload(); });
            }}>
              <div className="mx-row">
                <ProductPicker ctx={ctx} productId={d.productId} variantId={d.variantId} idPrefix="Override" onChange={(productId, variantId) => setD({ ...d, productId, variantId })} />
              </div>
              <div className="mx-row">
                <Field label={`Cost per unit (${ctx.currency})`}><input aria-label="Override cost" inputMode="decimal" value={d.cost} onChange={(e) => setD({ ...d, cost: e.target.value })} /></Field>
                <Field label="Applies from"><input type="date" aria-label="Override effective date" value={d.effective} onChange={(e) => setD({ ...d, effective: e.target.value })} /></Field>
                <Field label="Note (optional)"><input aria-label="Override note" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></Field>
              </div>
              <EffectiveNote text={appliesFrom(d.effective, ctx.today)} />
              <FormErrors errors={errors} />
              <div className="mx-row"><Button variant="primary" type="submit" disabled={act.busy}>{act.busy ? "Saving…" : "Save override"}</Button></div>
            </form>
            </FormDrawer>
          ) : null}>
      {({ overrides }) => (
        <div data-testid="cogs-overrides">
          <p className="mx-note mx-sheet-note">A product&apos;s cost comes from Shopify. An override here replaces it from the date you choose. A product with no cost at all is Unknown, never 0.</p>
          {overrides.length === 0 ? <p className="mx-note mx-sheet-note mx-sheet-end">No overrides yet. Every product uses its Shopify cost.</p> : (
            <RowSheet variant="costs" head={["Product", "Cost and dates"]}><ul>
              {overrides.map((o) => (
                <li key={o.id} data-override={o.id}>
                  <div className="mx-cost-row"><strong>{titleOf(o)}</strong> <span className="mx-note">{o.scopeType === "VARIANT" ? "one variant · " : ""}{money(o.amount, o.currencyCode)} per unit · from {since(o.effectiveFrom, ctx.timeZone)}{o.effectiveUntil ? ` · ended ${since(o.effectiveUntil, ctx.timeZone)}` : ""}{o.note ? ` · ${o.note}` : ""}</span>
                  {ctx.canEdit && !o.effectiveUntil ? <> <button type="button" className="mx-link-button" disabled={act.busy} aria-label={`End override for ${titleOf(o)}`} onClick={() => act.run(() => endCogsOverride(ctx.storeId, o.id), "Override ended. The product goes back to its Shopify cost.", load.reload)}>End override</button></> : null}</div>
                </li>
              ))}
            </ul></RowSheet>
          )}
          <FormErrors errors={act.errors} />
        </div>
      )}
    </Block>
  );
}

/* ---------- Custom cost items ---------- */

function ItemRow({ item, ctx, reload }: { item: CostItem; ctx: Ctx; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(item.amount));
  const [effective, setEffective] = useState(ctx.today);
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  const ended = Boolean(item.effectiveUntil) && new Date(item.effectiveUntil!).getTime() <= Date.now();
  async function change() {
    const n = parseAmount(amount);
    const errs: string[] = [];
    if (n === null) errs.push("Enter an amount of 0 or more. Use a point for decimals, like 12.50.");
    else if (item.basis === "PERCENT_OF_REVENUE" && n > 100) errs.push("A percentage cannot be more than 100.");
    setErrors(errs);
    if (errs.length || n === null) return;
    await act.run(() => newCostItemVersion(ctx.storeId, item.itemKey, { amount: n, effectiveFrom: startOfDay(effective, ctx.timeZone) }), `"${item.name}" changed. ${appliesFrom(effective, ctx.today)}`, () => { setOpen(false); reload(); });
  }
  return (
    <li data-item={item.itemKey}>
      <div className="mx-cost-row"><strong>{item.name}</strong> <span className="mx-note">{CATEGORY_LABEL[item.category]} · {itemAmountText(item, ctx.currency)} · {SCOPE_LABEL[item.scopeType]} · from {since(item.effectiveFrom, ctx.timeZone)}{item.effectiveUntil ? ` · ${ended ? "ended" : "ends"} ${since(item.effectiveUntil, ctx.timeZone)}` : ""} · version {item.version}</span>
      {ctx.canEdit && !ended ? (
        <>
          {" "}<button type="button" className="mx-link-button" aria-expanded={open} aria-label={`Change ${item.name}`} onClick={() => setOpen(!open)}>Change</button>
          {" "}<button type="button" className="mx-link-button" disabled={act.busy} aria-label={`End ${item.name}`} onClick={() => act.run(() => endCostItem(ctx.storeId, item.itemKey), `"${item.name}" ended.`, reload)}>End</button>
        </>
      ) : null}</div>
      {open ? (
        <div className="mx-stack mx-cohort-note">
          <div className="mx-row">
            <Field label={item.basis === "PERCENT_OF_REVENUE" ? "New percent" : `New amount (${ctx.currency})`}><input aria-label={`New amount for ${item.name}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="Applies from"><input type="date" aria-label={`Change date for ${item.name}`} value={effective} onChange={(e) => setEffective(e.target.value)} /></Field>
          </div>
          <EffectiveNote text={appliesFrom(effective, ctx.today)} />
          <FormErrors errors={errors} />
          <div className="mx-row"><Button variant="primary" disabled={act.busy} onClick={change} aria-label={`Save change to ${item.name}`}>Save change</Button></div>
        </div>
      ) : null}
      <FormErrors errors={act.errors} />
    </li>
  );
}

function ItemsCard({ ctx }: { ctx: Ctx }) {
  const load = useLoad(() => listCostItems(ctx.storeId), [ctx.storeId]);
  const [d, setD] = useState<ItemDraft>(blankItem(ctx.today));
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  return (
    <Block title="Custom cost items" load={load} money action={ctx.canEdit ? (
            <FormDrawer label="New custom cost" title="Add a custom cost" message={ctx.message}>
            <form className="mx-stack" aria-label="Add a custom cost" onSubmit={async (e) => {
              e.preventDefault();
              const built = buildCostItem(d, ctx.currency, ctx.today, ctx.timeZone);
              setErrors(built.errors ?? []);
              if (!built.value) return;
              await act.run(() => createCostItem(ctx.storeId, built.value), `"${d.name.trim()}" added under ${CATEGORY_LABEL[d.category]}. ${appliesFrom(d.effective, ctx.today)}`, () => { setD(blankItem(ctx.today)); load.reload(); });
            }}>
              <div className="mx-row">
                <Field label="Name"><input aria-label="Cost name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
                <Field label="Category"><select aria-label="Cost category" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value as CostCategory })}>{(Object.keys(CATEGORY_LABEL) as CostCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select></Field>
                <Field label="Charged"><select aria-label="Charge basis" value={d.basis} onChange={(e) => setD({ ...d, basis: e.target.value as CostBasis })}>{(Object.keys(BASIS_LABEL) as CostBasis[]).map((b) => <option key={b} value={b}>{BASIS_LABEL[b]}</option>)}</select></Field>
                <Field label={d.basis === "PERCENT_OF_REVENUE" ? "Percent" : `Amount (${ctx.currency})`}><input aria-label="Cost amount" inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} /></Field>
              </div>
              <div className="mx-row">
                <Field label="Applies to"><select aria-label="Cost scope" value={d.scopeType} onChange={(e) => setD({ ...d, scopeType: e.target.value as CostItemScope, productId: "", variantId: "" })}>{CHOOSABLE_SCOPES.map((s) => <option key={s} value={s}>{SCOPE_LABEL[s]}</option>)}</select></Field>
                {d.scopeType !== "ALL_PRODUCTS" ? <ProductPicker ctx={ctx} productId={d.productId} variantId={d.scopeType === "VARIANT" ? d.variantId : ""} idPrefix="Cost" onChange={(productId, variantId) => setD({ ...d, productId, variantId })} /> : null}
                <Field label="Applies from"><input type="date" aria-label="Cost effective date" value={d.effective} onChange={(e) => setD({ ...d, effective: e.target.value })} /></Field>
              </div>
              <EffectiveNote text={appliesFrom(d.effective, ctx.today)} />
              <FormErrors errors={[...errors, ...act.errors]} />
              <div className="mx-row"><Button variant="primary" type="submit" disabled={act.busy}>{act.busy ? "Saving…" : "Add cost"}</Button></div>
            </form>
            </FormDrawer>
          ) : null}>
      {({ items }) => (
        <div data-testid="cost-items">
          {items.length === 0 ? <p className="mx-note mx-sheet-note mx-sheet-end">No custom costs yet.</p> : <RowSheet variant="costs" head={["Cost", "Amount and dates"]}><ul>{items.map((i) => <ItemRow key={i.id} item={i} ctx={ctx} reload={load.reload} />)}</ul></RowSheet>}
        </div>
      )}
    </Block>
  );
}

/* ---------- Payment fee rules ---------- */

function FeesCard({ ctx }: { ctx: Ctx }) {
  const rules = useLoad(() => listFeeRules(ctx.storeId), [ctx.storeId]);
  const gateways = useLoad(() => listFeeGateways(ctx.storeId).catch(() => ({ gateways: [] as FeeGateway[] })), [ctx.storeId]);
  const [d, setD] = useState({ gatewayName: "", percent: "", fixedAmount: "", effective: ctx.today });
  const [ask, setAsk] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  const missing = (gateways.data?.gateways ?? []).filter((g) => !g.hasRule && !g.actualFeesApply && g.gatewayName);
  return (
    <Block title="Payment fee rules" load={rules} money action={ctx.canEdit ? (
            <FormDrawer label="New fee rule" title="Set a payment fee rule" message={ctx.message} ask={ask}>
            <form className="mx-stack" aria-label="Set a payment fee rule" onSubmit={async (e) => {
              e.preventDefault();
              const built = buildFeeRule(d, ctx.currency, ctx.today, ctx.timeZone);
              setErrors(built.errors ?? []);
              if (!built.value) return;
              await act.run(() => putFeeRule(ctx.storeId, built.value), `Fee rule for ${d.gatewayName.trim()} saved. ${appliesFrom(d.effective, ctx.today)}`, () => { setD({ gatewayName: "", percent: "", fixedAmount: "", effective: ctx.today }); rules.reload(); gateways.reload(); });
            }}>
              <div className="mx-row">
                <Field label="Payment method"><input aria-label="Gateway" value={d.gatewayName} onChange={(e) => setD({ ...d, gatewayName: e.target.value })} /></Field>
                <Field label="Percent of order"><input aria-label="Fee percent" inputMode="decimal" value={d.percent} onChange={(e) => setD({ ...d, percent: e.target.value })} /></Field>
                <Field label={`Fixed fee (${ctx.currency})`}><input aria-label="Fixed fee" inputMode="decimal" value={d.fixedAmount} onChange={(e) => setD({ ...d, fixedAmount: e.target.value })} /></Field>
                <Field label="Applies from"><input type="date" aria-label="Fee effective date" value={d.effective} onChange={(e) => setD({ ...d, effective: e.target.value })} /></Field>
              </div>
              <EffectiveNote text={appliesFrom(d.effective, ctx.today)} />
              <FormErrors errors={[...errors, ...act.errors]} />
              <div className="mx-row"><Button variant="primary" type="submit" disabled={act.busy}>{act.busy ? "Saving…" : "Save fee rule"}</Button></div>
            </form>
            </FormDrawer>
          ) : null}>
      {({ rules: list }) => (
        <div data-testid="fee-rules">
          <p className="mx-note mx-sheet-note">Fees Shopify Payments charged are taken from Shopify as they are. A rule here covers every other way a customer pays, and its fees are labelled Estimated. With a courier connected, cash-on-delivery fees come from the courier&apos;s own COD fee. A payment method with no rule and no fee data has an Unknown fee, never 0.</p>
          {missing.length ? (
            <div className="mx-sheet-note" data-testid="fee-gateways-missing">
              <p className="mx-note" style={{ margin: 0 }}>Payment methods your orders use that have no rule yet:</p>
              <ul className="mx-plain">{missing.map((g) => <li key={g.gatewayKey ?? g.gatewayName}>{g.gatewayName}{g.orders ? <span className="mx-note"> · {g.orders} orders</span> : null}{ctx.canEdit ? <> <button type="button" className="mx-link-button" aria-label={`Set a rule for ${g.gatewayName}`} onClick={() => { setD({ ...d, gatewayName: g.gatewayName }); setAsk((n) => n + 1); }}>Set a rule</button></> : null}</li>)}</ul>
            </div>
          ) : null}
          {list.length === 0 ? <p className="mx-note mx-sheet-note mx-sheet-end">No fee rules yet.</p> : (
            <RowSheet variant="costs" head={["Payment method", "Fee and dates"]}><ul>
              {list.map((r: FeeRule) => (
                <li key={r.gatewayKey} data-gateway={r.gatewayKey}>
                  <div className="mx-cost-row"><strong>{r.gatewayName}</strong> <span className="mx-note">{r.percent}% + {money(r.fixedAmount, r.currencyCode ?? ctx.currency)} per order · from {since(r.effectiveFrom, ctx.timeZone)}{r.effectiveUntil ? ` · ended ${since(r.effectiveUntil, ctx.timeZone)}` : ""} · Estimated</span>
                  {ctx.canEdit && !r.effectiveUntil ? <> <button type="button" className="mx-link-button" disabled={act.busy} aria-label={`End rule for ${r.gatewayName}`} onClick={() => act.run(() => endFeeRule(ctx.storeId, r.gatewayKey), `Rule for ${r.gatewayName} ended.`, () => { rules.reload(); gateways.reload(); })}>End rule</button></> : null}</div>
                </li>
              ))}
            </ul></RowSheet>
          )}
        </div>
      )}
    </Block>
  );
}

/* ---------- Fixed monthly costs and one-off expenses ---------- */

function FixedRow({ cost, ctx, reload }: { cost: FixedCost; ctx: Ctx; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(cost.amount));
  const [from, setFrom] = useState(monthOf(ctx.today));
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  const ended = cost.endMonth !== null && cost.endMonth < monthOf(ctx.today);
  async function change() {
    const n = parseAmount(amount);
    const errs: string[] = [];
    if (n === null) errs.push("Enter an amount of 0 or more. Use a point for decimals, like 12.50.");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(from)) errs.push("Use a month such as 2026-03.");
    setErrors(errs);
    if (errs.length || n === null) return;
    await act.run(() => changeFixedCost(ctx.storeId, cost.costKey, { fromMonth: from, amount: n }), `"${cost.name}" changed from ${from}. Earlier months keep what they had.`, () => { setOpen(false); reload(); });
  }
  return (
    <li data-fixed={cost.costKey}>
      <div className="mx-cost-row"><strong>{cost.name}</strong> <span className="mx-note">{money(cost.amount, cost.currencyCode ?? ctx.currency)} a month · from {cost.startMonth}{cost.endMonth ? ` to ${cost.endMonth}` : ""}</span>
      {ctx.canEdit && !ended ? (
        <>
          {" "}<button type="button" className="mx-link-button" aria-expanded={open} aria-label={`Change ${cost.name}`} onClick={() => setOpen(!open)}>Change</button>
          {" "}<button type="button" className="mx-link-button" disabled={act.busy} aria-label={`End ${cost.name}`} onClick={() => act.run(() => endFixedCost(ctx.storeId, cost.costKey, monthOf(ctx.today)), `"${cost.name}" ends after ${monthOf(ctx.today)}.`, reload)}>End after this month</button>
        </>
      ) : null}</div>
      {open ? (
        <div className="mx-stack mx-cohort-note">
          <div className="mx-row">
            <Field label={`New amount per month (${ctx.currency})`}><input aria-label={`New amount for ${cost.name}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="From month"><input aria-label={`Change month for ${cost.name}`} value={from} placeholder="2026-03" onChange={(e) => setFrom(e.target.value)} /></Field>
          </div>
          <FormErrors errors={errors} />
          <div className="mx-row"><Button variant="primary" disabled={act.busy} onClick={change} aria-label={`Save change to ${cost.name}`}>Save change</Button></div>
        </div>
      ) : null}
      <FormErrors errors={act.errors} />
    </li>
  );
}

function FixedCard({ ctx }: { ctx: Ctx }) {
  const load = useLoad(() => listFixedCosts(ctx.storeId), [ctx.storeId]);
  const [d, setD] = useState({ name: "", amount: "", startMonth: monthOf(ctx.today), endMonth: "" });
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  return (
    <Block title="Monthly fixed costs" load={load} money action={ctx.canEdit ? (
            <FormDrawer label="New monthly cost" title="Add a monthly cost" message={ctx.message}>
            <form className="mx-stack" aria-label="Add a monthly fixed cost" onSubmit={async (e) => {
              e.preventDefault();
              const built = buildFixedCost(d, ctx.currency);
              setErrors(built.errors ?? []);
              if (!built.value) return;
              await act.run(() => createFixedCost(ctx.storeId, built.value), `Monthly cost "${d.name.trim()}" saved from ${d.startMonth}.`, () => { setD({ name: "", amount: "", startMonth: monthOf(ctx.today), endMonth: "" }); load.reload(); });
            }}>
              <Field label="Name"><input aria-label="Fixed cost name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
              <Field label={`Amount per month (${ctx.currency})`}><input aria-label="Fixed cost amount" inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} /></Field>
              <Field label="First month"><input aria-label="Fixed cost start month" value={d.startMonth} placeholder="2026-03" onChange={(e) => setD({ ...d, startMonth: e.target.value })} /></Field>
              <Field label="Last month (optional)"><input aria-label="Fixed cost end month" value={d.endMonth} placeholder="2026-12" onChange={(e) => setD({ ...d, endMonth: e.target.value })} /></Field>
              <FormErrors errors={[...errors, ...act.errors]} />
              <div className="mx-row"><Button variant="primary" type="submit" disabled={act.busy}>{act.busy ? "Saving…" : "Add monthly cost"}</Button></div>
            </form>
            </FormDrawer>
          ) : null}>
      {({ costs }) => (
        <div data-testid="fixed-costs">
          {costs.length === 0 ? <p className="mx-note mx-sheet-note mx-sheet-end">No monthly costs yet.</p> : <RowSheet variant="costs" head={["Cost", "Amount and months"]}><ul>{costs.map((c) => <FixedRow key={c.costKey} cost={c} ctx={ctx} reload={load.reload} />)}</ul></RowSheet>}
        </div>
      )}
    </Block>
  );
}

function OneOffCard({ ctx }: { ctx: Ctx }) {
  const load = useLoad(() => listOneOffs(ctx.storeId), [ctx.storeId]);
  const [d, setD] = useState({ name: "", amount: "", date: ctx.today });
  const [errors, setErrors] = useState<string[]>([]);
  const act = useAction(ctx);
  return (
    <Block title="One-off expenses" load={load} money action={ctx.canEdit ? (
            <FormDrawer label="New expense" title="Add a one-off expense" message={ctx.message}>
            <form className="mx-stack" aria-label="Add a one-off expense" onSubmit={async (e) => {
              e.preventDefault();
              const built = buildOneOff(d, ctx.currency);
              setErrors(built.errors ?? []);
              if (!built.value) return;
              await act.run(() => createOneOff(ctx.storeId, built.value), `One-off expense "${d.name.trim()}" saved. It counts on ${d.date} only.`, () => { setD({ name: "", amount: "", date: ctx.today }); load.reload(); });
            }}>
              <Field label="Name"><input aria-label="One-off name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
              <Field label={`Amount (${ctx.currency})`}><input aria-label="One-off amount" inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} /></Field>
              <Field label="Date"><input type="date" aria-label="One-off date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
              <FormErrors errors={[...errors, ...act.errors]} />
              <div className="mx-row"><Button variant="primary" type="submit" disabled={act.busy}>{act.busy ? "Saving…" : "Add expense"}</Button></div>
            </form>
            </FormDrawer>
          ) : null}>
      {({ expenses }: { expenses: OneOffExpense[] }) => (
        <div data-testid="one-offs">
          {expenses.length === 0 ? <p className="mx-note mx-sheet-note mx-sheet-end">No one-off expenses yet.</p> : (
            <RowSheet variant="costs" head={["Expense", "Amount and day"]}><ul>{expenses.map((x) => (
              <li key={x.id} data-expense={x.id}><div className="mx-cost-row"><strong>{x.name}</strong> <span className="mx-note">{money(x.amount, x.currencyCode ?? ctx.currency)} on {since(x.expenseDate, ctx.timeZone)}</span>
                {ctx.canEdit ? <> <button type="button" className="mx-link-button" disabled={act.busy} aria-label={`Remove ${x.name}`} onClick={() => act.run(() => deleteOneOff(ctx.storeId, x.id), `"${x.name}" removed.`, load.reload)}>Remove</button></> : null}</div>
              </li>
            ))}</ul></RowSheet>
          )}
        </div>
      )}
    </Block>
  );
}

/** A store with the Expenses screen keeps these there, so they are not edited in two places. */
function MonthlyAndOneOff({ ctx }: { ctx: Ctx }) {
  // Only a 404 means the store does not have it. Any other failure says so: the old lists must not come back by mistake.
  const load = useLoad(() => listExpenses(ctx.storeId, { limit: 1 }).then(() => true, (e: unknown) => { if ((e as { status?: number })?.status === 404) return false; throw e; }), [ctx.storeId]);
  const there = load.data;
  if (there === null) return <Card title="Salaries, rent and other expenses" money>{load.error ? <EmptyState title="Could not load this" description={load.error} action={<Button onClick={load.reload}>Try again</Button>} /> : <LoadingState lines={2} compact />}</Card>;
  return there ? <Card title="Salaries, rent and other expenses" money><p className="mx-note" style={{ margin: 0 }} data-testid="expenses-link">These are now in one place, with their payment dates. <Link className="mx-card-link" href="/app/finance?tab=expenses&view=settings&part=all">Open Expenses</Link></p></Card>
    : <><FixedCard ctx={ctx} /><OneOffCard ctx={ctx} /></>;
}

export function LiveCostsTab({ storeId, role, currency, timeZone }: { storeId: string; role: string | null | undefined; currency: string; timeZone: string }) {
  const [message, setMessage] = useState<string | null>(null);
  // An unknown role may try: the server decides, and a refusal is shown as such.
  const canEdit = !demoDataOn() && (role == null || role === "OWNER" || role === "ADMIN");
  const ctx: Ctx = { storeId, currency, timeZone, today: storeToday(timeZone), canEdit, say: setMessage, message };
  return (
    <div className="mx-stack" data-testid="costs-live">
      <p className="mx-note" style={{ margin: 0 }}>{demoDataOn() ? "Example costs. " : "Real costs for your store. "}Every change applies from the date you choose; reports for earlier dates keep the values they were saved with.{canEdit ? "" : ` ${lockedReason("Only owners and admins can change costs.")}`}</p>
      {message ? <p className="mx-note" role="status" data-testid="costs-message">{message}</p> : null}
      <VariantCostsCard key={`v-${storeId}`} storeId={storeId} currency={currency} canEdit={canEdit} say={setMessage} timeZone={timeZone} />
      <OverridesCard key={`o-${storeId}`} ctx={ctx} />
      <ItemsCard key={`i-${storeId}`} ctx={ctx} />
      <FeesCard key={`f-${storeId}`} ctx={ctx} />
      <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))" }}>
        <MonthlyAndOneOff key={`z-${storeId}`} ctx={ctx} />
      </div>
    </div>
  );
}

/* Finance > Cost settings > All salaries and bills, for a store without the expenses switch: the monthly fixed costs and the one-off expenses, listed, added and removed through the same cost endpoints as the product costs. */
export function LiveEntries({ storeId, role, currency, timeZone }: { storeId: string; role: string | null | undefined; currency: string; timeZone: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const canEdit = !demoDataOn() && (role == null || role === "OWNER" || role === "ADMIN");
  const ctx: Ctx = { storeId, currency, timeZone, today: storeToday(timeZone), canEdit, say: setMessage, message };
  return (
    <div className="mx-stack" data-testid="finance-entries-live">
      {message ? <p className="mx-note" role="status" data-testid="entries-message">{message}</p> : null}
      <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))" }}>
        <FixedCard key={`ex-${storeId}`} ctx={ctx} />
        <OneOffCard key={`ez-${storeId}`} ctx={ctx} />
      </div>
    </div>
  );
}
