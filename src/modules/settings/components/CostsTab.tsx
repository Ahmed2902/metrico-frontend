"use client";

import { useEffect, useState } from "react";
import { Button, Card, Drawer, ProductImage, SourceLabel, Value } from "@/shared/design-system";
import { CoverageBar, RowSheet } from "@/shared/design-system/kit";
import type { CostItem, FeeRule, SettingsDetail } from "@/modules/demo-data/types";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { BASES, CATEGORIES, SCOPES, effectiveDateNote, validateCostItem, validateFeeRule, validateOverride, type Basis, type Category } from "../settings-tools";
import { EffectiveNote, Field, FormErrors } from "./form-kit";
import { egp } from "@/shared/lib/display-currency";

type FormType = "product" | "custom" | "fee" | "fixed" | "oneoff";
const FORM_LABEL: Record<FormType, string> = { product: "Product cost", custom: "Custom cost item", fee: "Payment fee rule", fixed: "Monthly fixed cost", oneoff: "One-off expense" };
type Override = { id: string; productId: string; title: string; variant: string; cost: number; effective: string };
type Local = { overrides: Override[]; items: CostItem[]; fees: FeeRule[]; fixed: SettingsDetail["fixedCosts"]; oneOffs: SettingsDetail["oneOffs"] };
const EMPTY: Local = { overrides: [], items: [], fees: [], fixed: [], oneOffs: [] };

export function CostsTab({ detail, storeKey, today, courierConnected }: { detail: SettingsDetail; storeKey: string; today: string; courierConnected: boolean }) {
  const [local, setLocal] = useLocalState<Local>(`metrico:costs:${storeKey}`, EMPTY);
  const [message, setMessage] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<FormType | null>(null);
  useEffect(() => { if (message) setDrawer(null); }, [message]);
  const openEditor = (type: FormType, productId = "") => { if (type === "product") setOv((o) => ({ ...o, product: productId, variant: "All variants" })); setDrawer(type); };
  const [onlyMissing, setOnlyMissing] = useState(false);
  const shownProducts = onlyMissing ? detail.products.filter((p) => p.shopifyCost.kind === "unknown") : detail.products;

  // COGS override
  const [ov, setOv] = useState({ product: "", variant: "All variants", cost: "", effective: today });
  const [ovErrors, setOvErrors] = useState<string[]>([]);
  const product = detail.products.find((p) => p.id === ov.product);
  // Custom cost item
  const blank = { name: "", category: "COGS", basis: "per order", amount: "", scope: "all products", scopeValue: "", effective: today };
  const [item, setItem] = useState(blank);
  const [itemErrors, setItemErrors] = useState<string[]>([]);
  // Fee rule
  const [fee, setFee] = useState({ gateway: "", percent: "", fixed: "0", effective: today });
  const [feeErrors, setFeeErrors] = useState<string[]>([]);
  // Fixed and one-off
  const [fx, setFx] = useState({ name: "", amount: "", effective: today });
  const [oo, setOo] = useState({ name: "", amount: "", effective: today });
  const [fxErrors, setFxErrors] = useState<string[]>([]);
  const [ooErrors, setOoErrors] = useState<string[]>([]);

  const simple = (f: { name: string; amount: string; effective: string }, today: string) => {
    const errors: string[] = [];
    if (!f.name.trim()) errors.push("Give it a name.");
    if (f.amount.trim() === "" || !Number.isFinite(Number(f.amount)) || Number(f.amount) < 0) errors.push("Enter an amount of 0 or more.");
    return [...errors, ...validateOverride({ product: "x", cost: "0", effective: f.effective }, today)];
  };

  const forms: Record<FormType, React.ReactNode> = {
    product: (
      <form className="mx-stack mx-cohort-note" aria-label="Add a cost override" onSubmit={(e) => {
          e.preventDefault();
          const errors = validateOverride({ product: ov.product, cost: ov.cost, effective: ov.effective }, today);
          setOvErrors(errors);
          if (errors.length) return;
          setLocal((c) => ({ ...c, overrides: [...c.overrides, { id: `ov-${c.overrides.length + 1}-${ov.product}-${ov.variant}`, productId: ov.product, title: product!.title, variant: ov.variant, cost: Number(ov.cost), effective: ov.effective }] }));
          setMessage(`Cost override saved for ${product!.title}. ${effectiveDateNote(ov.effective, today)}`);
          setOv({ product: "", variant: "All variants", cost: "", effective: today });
        }}>
          <div className="mx-row">
            <Field label="Product"><select aria-label="Override product" value={ov.product} onChange={(e) => setOv({ ...ov, product: e.target.value, variant: "All variants" })}><option value="">Choose a product</option>{detail.products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></Field>
            <Field label="Variant"><select aria-label="Override variant" value={ov.variant} onChange={(e) => setOv({ ...ov, variant: e.target.value })}><option>All variants</option>{(product?.variants ?? []).map((v) => <option key={v}>{v}</option>)}</select></Field>
            <Field label="Cost per unit (EGP)"><input aria-label="Override cost" inputMode="decimal" value={ov.cost} onChange={(e) => setOv({ ...ov, cost: e.target.value })} /></Field>
            <Field label="Applies from"><input type="date" aria-label="Override effective date" value={ov.effective} onChange={(e) => setOv({ ...ov, effective: e.target.value })} /></Field>
          </div>
          <EffectiveNote text={effectiveDateNote(ov.effective, today)} />
          <FormErrors errors={ovErrors} />
          <div className="mx-row"><Button variant="primary" type="submit">Save override</Button></div>
        </form>
    ),
    custom: (
      <form className="mx-stack mx-cohort-note" aria-label="Add a custom cost" onSubmit={(e) => {
          e.preventDefault();
          const errors = validateCostItem(item, today);
          setItemErrors(errors);
          if (errors.length) return;
          setLocal((c) => ({ ...c, items: [...c.items, { id: `ci-new-${c.items.length + 1}`, name: item.name.trim(), category: item.category as Category, basis: item.basis as Basis, amount: Number(item.amount), scope: item.scope === "all products" ? "all products" : `${item.scope}: ${item.scopeValue.trim()}`, effective: item.effective, source: "manual" }] }));
          setMessage(`"${item.name.trim()}" added under ${item.category}. ${effectiveDateNote(item.effective, today)}`);
          setItem(blank);
        }}>
          <div className="mx-row">
            <Field label="Name"><input aria-label="Cost name" value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} /></Field>
            <Field label="Category"><select aria-label="Cost category" value={item.category} onChange={(e) => setItem({ ...item, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Charged"><select aria-label="Charge basis" value={item.basis} onChange={(e) => setItem({ ...item, basis: e.target.value })}>{BASES.map((b) => <option key={b}>{b}</option>)}</select></Field>
            <Field label={item.basis === "% of revenue" ? "Percent" : "Amount (EGP)"}><input aria-label="Cost amount" inputMode="decimal" value={item.amount} onChange={(e) => setItem({ ...item, amount: e.target.value })} /></Field>
          </div>
          <div className="mx-row">
            <Field label="Applies to"><select aria-label="Cost scope" value={item.scope} onChange={(e) => setItem({ ...item, scope: e.target.value })}>{SCOPES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            {item.scope === "product" || item.scope === "variant" ? <Field label="Which product"><select aria-label="Scope name" value={item.scopeValue} onChange={(e) => setItem({ ...item, scopeValue: e.target.value })}><option value="">Choose a product</option>{detail.products.map((p) => <option key={p.id} value={p.title}>{p.title}</option>)}</select></Field> : item.scope !== "all products" ? <Field label={`Which ${item.scope}`}><input aria-label="Scope name" value={item.scopeValue} onChange={(e) => setItem({ ...item, scopeValue: e.target.value })} /></Field> : null}
            <Field label="Applies from"><input type="date" aria-label="Cost effective date" value={item.effective} onChange={(e) => setItem({ ...item, effective: e.target.value })} /></Field>
          </div>
          <EffectiveNote text={effectiveDateNote(item.effective, today)} />
          <FormErrors errors={itemErrors} />
          <div className="mx-row"><Button variant="primary" type="submit">Add cost</Button></div>
        </form>
    ),
    fee: (
      <form className="mx-stack mx-cohort-note" aria-label="Add a payment fee rule" onSubmit={(e) => {
          e.preventDefault();
          const errors = validateFeeRule(fee, today);
          setFeeErrors(errors);
          if (errors.length) return;
          setLocal((c) => ({ ...c, fees: [...c.fees, { id: `fee-new-${c.fees.length + 1}`, gateway: fee.gateway.trim(), percent: Number(fee.percent), fixed: Number(fee.fixed), effective: fee.effective, actual: false }] }));
          setMessage(`Fee rule for ${fee.gateway.trim()} saved. ${effectiveDateNote(fee.effective, today)}`);
          setFee({ gateway: "", percent: "", fixed: "0", effective: today });
        }}>
          <div className="mx-row">
            <Field label="Gateway"><input aria-label="Gateway" value={fee.gateway} onChange={(e) => setFee({ ...fee, gateway: e.target.value })} /></Field>
            <Field label="Percent of order"><input aria-label="Fee percent" inputMode="decimal" value={fee.percent} onChange={(e) => setFee({ ...fee, percent: e.target.value })} /></Field>
            <Field label="Fixed fee (EGP)"><input aria-label="Fixed fee" inputMode="decimal" value={fee.fixed} onChange={(e) => setFee({ ...fee, fixed: e.target.value })} /></Field>
            <Field label="Applies from"><input type="date" aria-label="Fee effective date" value={fee.effective} onChange={(e) => setFee({ ...fee, effective: e.target.value })} /></Field>
          </div>
          <EffectiveNote text={effectiveDateNote(fee.effective, today)} />
          <FormErrors errors={feeErrors} />
          <div className="mx-row"><Button variant="primary" type="submit">Save fee rule</Button></div>
        </form>
    ),
    fixed: (
      <form className="mx-stack" aria-label="Add a monthly fixed cost" onSubmit={(e) => { e.preventDefault(); const errors = simple(fx, today); setFxErrors(errors); if (errors.length) return; setLocal((c) => ({ ...c, fixed: [...c.fixed, { id: `fx-new-${c.fixed.length + 1}`, name: fx.name.trim(), amount: Number(fx.amount), effective: fx.effective }] })); setMessage(`Monthly cost "${fx.name.trim()}" saved. ${effectiveDateNote(fx.effective, today)}`); setFx({ name: "", amount: "", effective: today }); }}>
            <Field label="Name"><input aria-label="Fixed cost name" value={fx.name} onChange={(e) => setFx({ ...fx, name: e.target.value })} /></Field>
            <Field label="Amount per month (EGP)"><input aria-label="Fixed cost amount" inputMode="decimal" value={fx.amount} onChange={(e) => setFx({ ...fx, amount: e.target.value })} /></Field>
            <Field label="Applies from"><input type="date" aria-label="Fixed cost effective date" value={fx.effective} onChange={(e) => setFx({ ...fx, effective: e.target.value })} /></Field>
            <EffectiveNote text={effectiveDateNote(fx.effective, today)} />
            <FormErrors errors={fxErrors} />
            <div className="mx-row"><Button variant="primary" type="submit">Add monthly cost</Button></div>
          </form>
    ),
    oneoff: (
      <form className="mx-stack" aria-label="Add a one-off expense" onSubmit={(e) => { e.preventDefault(); const errors = simple(oo, today); setOoErrors(errors); if (errors.length) return; setLocal((c) => ({ ...c, oneOffs: [...c.oneOffs, { id: `oo-new-${c.oneOffs.length + 1}`, name: oo.name.trim(), amount: Number(oo.amount), date: oo.effective }] })); setMessage(`One-off expense "${oo.name.trim()}" saved. It counts on ${oo.effective} only; past reports keep their old values.`); setOo({ name: "", amount: "", effective: today }); }}>
            <Field label="Name"><input aria-label="One-off name" value={oo.name} onChange={(e) => setOo({ ...oo, name: e.target.value })} /></Field>
            <Field label="Amount (EGP)"><input aria-label="One-off amount" inputMode="decimal" value={oo.amount} onChange={(e) => setOo({ ...oo, amount: e.target.value })} /></Field>
            <Field label="Date"><input type="date" aria-label="One-off date" value={oo.effective} onChange={(e) => setOo({ ...oo, effective: e.target.value })} /></Field>
            <FormErrors errors={ooErrors} />
            <div className="mx-row"><Button variant="primary" type="submit">Add expense</Button></div>
          </form>
    ),
  };

  return (
    <div className="mx-stack" data-testid="costs-tab">
      {message ? <p className="mx-note" role="status" data-testid="costs-message">{message}</p> : null}

      <Card title="Cost of goods per product" padded={false} money actions={<Button onClick={() => openEditor("product")}>Add a cost</Button>}>
        {detail.costCoverage ? (
          <div className="mx-cohort-note" data-testid="cost-coverage">
            <CoverageBar coverage={detail.costCoverage} noun="products have a cost" actionLabel={onlyMissing ? "Show all" : "Show missing"} onAction={() => setOnlyMissing((v) => !v)} />
          </div>
        ) : null}
        <div className="mx-table-wrap">
          <table className="mx-table mx-table-numeric">
            <caption className="mx-table-caption">Shopify cost, with your override and when it applies from</caption>
            <thead><tr><th scope="col">Product</th><th scope="col" data-align="end">Shopify cost</th><th scope="col">Your override</th><th scope="col" data-align="end"><span className="mx-visually-hidden">Edit</span></th></tr></thead>
            <tbody>
              {shownProducts.map((p) => {
                const mine = local.overrides.filter((o) => o.productId === p.id);
                return (
                  <tr key={p.id} data-product={p.id}>
                    <th scope="row"><span className="mx-pcell"><ProductImage productId={p.id} title={p.title} size="sm" /><span>{p.title}{p.variants.length ? <span className="mx-note"> · {p.variants.length} variants</span> : null}</span></span></th>
                    <td data-align="end">{p.shopifyCost.kind === "unknown" ? <span className="mx-unknown" data-value-state="unknown" data-testid="cost-not-set">Not set</span> : <Value state={p.shopifyCost} format={egp} />}</td>
                    <td>{mine.length ? mine.map((o) => <div key={o.id}>{o.variant}: {egp(o.cost)} from {o.effective} <button type="button" className="mx-link-button" onClick={() => setLocal((c) => ({ ...c, overrides: c.overrides.filter((x) => x.id !== o.id) }))} aria-label={`Remove override for ${p.title} ${o.variant}`}>Remove</button></div>) : <span className="mx-note">Using Shopify cost</span>}</td>
                    <td data-align="end"><button type="button" className="mx-icon-button" aria-label={`Edit the cost of ${p.title}`} title="Edit cost" onClick={() => openEditor("product", p.id)}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
      </Card>

      <Card title="Custom cost items" padded={false} money actions={<Button onClick={() => openEditor("custom")}>Add a cost</Button>}>
        <RowSheet variant="costs" head={["Cost", "Amount and dates"]}><ul data-testid="cost-items">
          {[...detail.costItems, ...local.items].map((c) => (
            <li key={c.id} data-item={c.id}>
              <div className="mx-cost-row"><strong>{c.name}</strong> <span className="mx-note">{c.category} · {c.basis === "% of revenue" ? `${c.amount}% of revenue` : `${egp(c.amount)} ${c.basis}`} · {c.scope} · from {c.effective}</span> <SourceLabel source={c.source} />
              {local.items.some((x) => x.id === c.id) ? <button type="button" className="mx-link-button" onClick={() => setLocal((l) => ({ ...l, items: l.items.filter((x) => x.id !== c.id) }))} aria-label={`Remove ${c.name}`}> Remove</button> : null}</div>
            </li>
          ))}
        </ul></RowSheet>
        
      </Card>

      <Card title="Payment fee rules" padded={false} actions={<Button onClick={() => openEditor("fee")}>Add a rule</Button>}>
        <RowSheet variant="costs" head={["Payment method", "Fee and dates"]}><ul data-testid="fee-rules">
          {[...detail.feeRules, ...local.fees].map((f) => (
            <li key={f.id} data-gateway={f.gateway}>
              <div className="mx-cost-row"><strong>{f.gateway}</strong>{" "}
              {f.actual ? <span>{f.note}</span> : <span>{f.percent}% + {egp(f.fixed ?? 0)} per order</span>}{" "}
              {f.actual ? <SourceLabel source={f.gateway.includes("Shopify") ? "shopify" : "bosta"} /> : <SourceLabel source="estimated" />}
              <span className="mx-note">from {f.effective}</span></div>
            </li>
          ))}
        </ul></RowSheet>
        {!courierConnected ? <p className="mx-note mx-sheet-note">Without a courier, cash-on-delivery fees come from this rule and are labelled Estimated. With Bosta connected they are actual.</p> : null}
        
      </Card>

      <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))" }}>
        <Card title="Monthly fixed costs" padded={false} money actions={<Button onClick={() => openEditor("fixed")}>Add</Button>}>
          <RowSheet variant="costs" head={["Cost", "Amount and dates"]}><ul>{[...detail.fixedCosts, ...local.fixed].map((c) => <li key={c.id}><div className="mx-cost-row"><strong>{c.name}</strong> <span className="mx-note">{egp(c.amount)} a month from {c.effective}</span></div></li>)}</ul></RowSheet>
          
        </Card>
        <Card title="One-off expenses" padded={false} actions={<Button onClick={() => openEditor("oneoff")}>Add</Button>}>
          <RowSheet variant="costs" head={["Expense", "Amount and day"]}><ul>{[...detail.oneOffs, ...local.oneOffs].map((c) => <li key={c.id}><div className="mx-cost-row"><strong>{c.name}</strong> <span className="mx-note">{egp(c.amount)} on {c.date}</span></div></li>)}</ul></RowSheet>
          
        </Card>
      </div>

      <Drawer open={drawer !== null} onClose={() => setDrawer(null)} title="Add a cost">
        <div className="mx-stack" data-testid="cost-editor">
          <Field label="What kind of cost"><select aria-label="Kind of cost" value={drawer ?? "product"} onChange={(e) => setDrawer(e.target.value as FormType)}>{(Object.keys(FORM_LABEL) as FormType[]).map((k) => <option key={k} value={k}>{FORM_LABEL[k]}</option>)}</select></Field>
          {drawer ? forms[drawer] : null}
        </div>
      </Drawer>
    </div>
  );
}
