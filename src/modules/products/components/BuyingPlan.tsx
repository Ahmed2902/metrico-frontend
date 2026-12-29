"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Card, Drawer, EmptyState, KpiTile, LoadingState, ProductImage, UnknownValue, figure } from "@/shared/design-system";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { can } from "@/modules/team/roles";
import { DEMO_READ_ONLY_TEXT } from "@/shared/lib/demo-guard";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { getBuyingPlan, getPurchases, getSuppliers, type BuyingPlan as Plan, type PlanItem, type PlanSupplier, type Purchase, type PurchaseList, type SupplierTerms } from "../buying-plan.api";
import { money, COVER_CHOICES, NO_SUPPLIER, blankDraft, draftFromGroup, draftFromPurchase, itemBadge, itemName, laterItems, knownCostText, planChoices, splitItems, termsSentence, whenText, type PurchaseDraft } from "../buying-plan.model";
import { useProductImage } from "../ProductMediaProvider";
import { CostsForm } from "./CostsForm";
import { PaymentsForm } from "./PaymentsForm";
import { PurchaseForm } from "./PurchaseForm";
import { PURCHASES_PER_PAGE, PurchasesCard, type PurchaseQuery } from "./PurchasesCard";
import { SetSupplier, SupplierTermsCard, TermsForm } from "./SupplierTerms";
import { useOnlyThis, useRead, useToday } from "./useRead";
import "./buying-plan.css";

const COSTS_HREF = "/app/settings?tab=costs";
const day = (d: string) => formatStoreDate(d, "UTC", { month: "short", day: "numeric" });
type NewPurchase = { draft: PurchaseDraft; /** The same on every retry of this form. */ requestId: string; group?: PlanSupplier; /** Its last save got no clear answer. */ retry?: boolean };
type Panel = { kind: "create" } & NewPurchase | { kind: "edit"; draft: PurchaseDraft; purchase: Purchase } | { kind: "payments"; purchase: Purchase } | { kind: "costs"; purchase: Purchase } | { kind: "terms"; supplierName: string; terms: SupplierTerms | null };
/** What an open form may tell the page. Each call does nothing once another form, or none, is open. */
export type PanelHandle = { dirty: () => void; saving: (on: boolean) => void; saved: () => void; close: () => void };

/* What to buy, from whom, when and what it costs; the purchases made from it; and each supplier's payment terms. All of it is Metrico's own record: nothing changes Shopify. */
export function BuyingPlan(props: { storeId: string; role?: string | null; demo?: boolean; timeZone: string }) {
  return (
    <MoneyGate title="What to order" what="What to order from each supplier, what it costs and when it is due.">
      <BuyingPlanSection key={`${props.storeId}:${props.demo ? "demo" : "live"}`} {...props} />
    </MoneyGate>
  );
}

const CLOSED = { id: 0, dirty: false, saving: false };

function BuyingPlanSection({ storeId, role, demo = false, timeZone }: { storeId: string; role?: string | null; demo?: boolean; timeZone: string }) {
  const [coverDays, setCoverDays] = useState(30);
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState<PurchaseQuery>({ status: "", page: 1 });
  const [panel, setPanel] = useState<(Panel & { id: number }) | null>(null);
  /** A new purchase whose save got no clear answer. It is kept, so the list can be checked before trying again. */
  const [kept, setKept] = useState<NewPurchase | null>(null);
  const [supplierDraft, setSupplierDraft] = useState({ productId: "", name: "" });
  const [notice, setNotice] = useState("");
  const live = useRef(CLOSED), nextId = useRef(0), drawer = useRef<HTMLDivElement>(null), noticeRef = useRef<HTMLParagraphElement>(null);
  const today = useToday(timeZone);
  const now = useCallback(() => storeToday(timeZone), [timeZone]);
  const plan = useRead<Plan>(useCallback(() => getBuyingPlan(storeId, coverDays, demo), [storeId, coverDays, demo]), version, "Could not load the buying plan.");
  const suppliers = useRead(useCallback(() => getSuppliers(storeId, demo), [storeId, demo]), version, "Could not load the suppliers.");
  const purchases = useRead<PurchaseList>(useCallback(() => getPurchases(storeId, { ...query, limit: PURCHASES_PER_PAGE }, demo), [storeId, query, demo]), version, "Could not load the purchases.");
  const choices = useMemo(() => (plan.data ? planChoices(plan.data) : []), [plan.data]);
  useOnlyThis(drawer, panel !== null);

  // The keyboard goes to the saved message, unless the person is already somewhere else.
  useEffect(() => { if (notice && !live.current.id && document.activeElement === document.body) noticeRef.current?.focus(); }, [notice]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const { update } = purchases;
  const { status, page } = query;
  /** What the server saved is on screen at once, so the next change never starts from the old record. */
  const saved = useCallback((p: Purchase) => {
    update((d) => {
      const known = d.items.some((x) => x.id === p.id), fits = !status || p.status === status;
      const items = known ? d.items.flatMap((x) => (x.id !== p.id ? [x] : fits ? [p] : [])) : fits && page === 1 ? [p, ...d.items] : d.items;
      return { ...d, items, pagination: { ...d.pagination, total: d.pagination.total + (known ? (fits ? 0 : -1) : fits ? 1 : 0) } };
    });
    reload();
  }, [update, reload, status, page]);

  /** False while a save is running, or when the person wants to keep what they typed. */
  const mayLeave = useCallback(() => !live.current.saving && (!live.current.dirty || window.confirm("Close without saving what you typed?")), []);
  const show = (next: Panel) => { if (!mayLeave()) return; const id = ++nextId.current; live.current = { ...CLOSED, id }; setPanel({ ...next, id }); };
  const close = useCallback(() => { if (mayLeave()) { live.current = CLOSED; setPanel(null); } }, [mayLeave]);
  const handle = (id: number): PanelHandle => {
    const mine = () => live.current.id === id;
    return {
      dirty: () => { if (mine()) live.current.dirty = true; },
      saving: (on) => { if (mine()) live.current.saving = on; },
      saved: () => { if (mine()) live.current = { ...CLOSED, id }; },
      close: () => { if (mine()) close(); },
    };
  };
  if (plan.missing) return <EmptyState title="What to order is not available yet" description="It will show here after the next Metrico update. There is nothing for you to do." />;

  const canEdit = can(role, "editCosts");
  const p = plan.data;
  const known = suppliers.data?.suppliers ?? null;
  const editTerms = (supplierName: string, terms: SupplierTerms | null) => show({ kind: "terms", supplierName, terms });
  const create = (draft: PurchaseDraft, group?: PlanSupplier) => show({ kind: "create", draft, group, requestId: crypto.randomUUID() });
  return (
    <section id="products-buying-plan" aria-label="Buying plan" className="mx-stack mx-buy" data-testid="buying-plan">
      <Card title="What to order" money actions={
        <label className="mx-filter-field"><span>New stock should last</span>
          <select aria-label="New stock should last" value={coverDays} onChange={(e) => setCoverDays(Number(e.target.value))}>{COVER_CHOICES.map((n) => <option key={n} value={n}>{n} days</option>)}</select>
        </label>
      }>
        {!canEdit && !demo ? <p className="mx-note" data-testid="buying-readonly">Only owners and admins can change purchases and payment terms.</p> : demo ? <p className="mx-note" data-testid="buying-demo">{DEMO_READ_ONLY_TEXT}</p> : null}
        {notice ? <p className="mx-note" role="status" tabIndex={-1} ref={noticeRef} data-testid="supplier-saved">{notice}</p> : null}
        {plan.error ? <EmptyState title="Could not load the buying plan" description={plan.error} action={<Button onClick={plan.retry}>Try again</Button>} /> : !p ? <LoadingState /> : (
          <div className="mx-stack" aria-busy={plan.busy}>
            <Totals plan={p} />
            <p className="mx-note" role="status">{plan.busy ? "Updating the plan…" : `Enough stock to last ${p.coverDays} days after it arrives. Stock already coming is counted once: the larger of what Shopify expects and your open purchases.`}</p>
            {p.truncated ? <p className="mx-note" data-testid="plan-truncated">This plan covers your {p.truncated.shown.toLocaleString("en-US")} best sellers of {p.truncated.total.toLocaleString("en-US")} products and variants.</p> : null}
            {p.suppliers.length === 0 ? <EmptyState title={p.notPlanned.length ? "No product can be planned yet" : "Nothing to plan yet"} description={p.notPlanned.length ? "The reason for each one is below." : "Sync your products from Shopify first. The plan appears once they have some sales."} /> : null}
            {p.suppliers.map((g) => (
              <SupplierBlock key={g.supplierName ?? ""} group={g} currency={p.currency} today={today} canEdit={canEdit} locked={demo} stale={plan.busy}
                onCreate={() => create(draftFromGroup(g, now()), g)} onTerms={() => editTerms(g.supplierName!, g.terms)}
                setSupplier={can(role, "editSettings") ? <SetSupplier storeId={storeId} items={g.items} suppliers={(known ?? []).map((s) => s.supplierName)} locked={demo} draft={supplierDraft} onDraft={setSupplierDraft}
                  onSaved={(text) => { setSupplierDraft({ productId: "", name: "" }); setNotice(text); reload(); }} onUnsure={reload} /> : null} />
            ))}
            {p.notPlanned.length ? (
              <section aria-label="Not planned" data-testid="not-planned">
                <h3 className="mx-buy-h">Not planned ({p.notPlanned.length})</h3>
                <ul className="mx-plain mx-buy-not" tabIndex={p.notPlanned.length > 12 ? 0 : undefined} aria-label="Products not in the plan, with the reason">
                  {p.notPlanned.map((n) => <li key={n.variantId}><strong>{itemName(n)}</strong> <span className="mx-note">{n.reason}</span></li>)}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </Card>
      <PurchasesCard storeId={storeId} list={purchases} query={query} onQuery={setQuery} demo={demo} canEdit={canEdit} today={today} now={now} onSaved={saved} onUnsure={reload} formOpen={() => live.current.id > 0}
        onNew={() => create(blankDraft(now()))} onEdit={(x) => show({ kind: "edit", draft: draftFromPurchase(x), purchase: x })} onPayments={(x) => show({ kind: "payments", purchase: x })} onCosts={(x) => show({ kind: "costs", purchase: x })}
        kept={kept ? { open: () => show({ kind: "create", ...kept }), discard: () => setKept(null) } : null} />
      <SupplierTermsCard read={suppliers} canEdit={canEdit} locked={demo} onEdit={editTerms} />
      <div ref={drawer} className="mx-buy-drawer">
        <Drawer open={panel !== null} onClose={close} title={panel?.kind === "terms" ? "Payment terms" : panel?.kind === "payments" ? "Payments" : panel?.kind === "costs" ? "Costs of this order" : panel?.kind === "edit" ? "Edit purchase" : "New purchase"}>
          {panel === null ? null : panel.kind === "terms" ? <TermsForm key={panel.id} storeId={storeId} supplierName={panel.supplierName} terms={panel.terms} panel={handle(panel.id)} onSaved={reload} /> : panel.kind === "costs" ? <CostsForm key={panel.id} storeId={storeId} purchase={panel.purchase} panel={handle(panel.id)} onSaved={saved} onUnsure={reload} /> : panel.kind === "payments" ? <PaymentsForm key={panel.id} storeId={storeId} purchase={panel.purchase} panel={handle(panel.id)} onSaved={saved} onUnsure={reload} /> : (
            <PurchaseForm key={panel.id} storeId={storeId} currency={panel.kind === "edit" ? panel.purchase.currency : p?.currency ?? ""} initial={panel.draft} purchase={panel.kind === "edit" ? panel.purchase : undefined} requestId={panel.kind === "create" ? panel.requestId : undefined} retry={panel.kind === "create" && panel.retry}
              group={panel.kind === "create" ? panel.group : undefined} suppliers={known} choices={choices} now={now} panel={handle(panel.id)}
              onSaved={(x) => { if (panel.kind === "create") setKept((k) => (k?.requestId === panel.requestId ? null : k)); saved(x); }} onUnsure={reload}
              onKeep={(draft) => { if (panel.kind === "create") setKept({ draft, requestId: panel.requestId, group: panel.group, retry: true }); }} />
          )}
        </Drawer>
      </div>
    </section>
  );
}

const AddCosts = ({ children = "Add costs" }: { children?: string }) => <Link className="mx-card-link" href={COSTS_HREF}>{children}</Link>;
const Unknown = () => <UnknownValue />;

function Totals({ plan: { totals: t, currency, suppliers } }: { plan: Plan }) {
  const format = (n: number) => money(n, currency);
  return (
    <div className="mx-buy-totals" data-testid="buying-totals">
      <KpiTile label="To spend on new stock" state={t.suggestedCost === null ? { kind: "unknown" } : { kind: "number", value: t.suggestedCost }} format={format}
        hint={t.suggestedCost === null ? <>{knownCostText(t, suppliers.flatMap((g) => g.items), currency)} <AddCosts /></> : t.suggestedCost === 0 ? "Nothing to order right now" : "Everything the plan says to order"} />
      <KpiTile label="Due in the next 30 days" state={t.dueNext30Days === null ? { kind: "unknown" } : { kind: "number", value: t.dueNext30Days }} format={format}
        hint={t.dueNext30Days === null ? t.dueNext30DaysReason ?? "This cannot be worked out yet. Check the payments of your purchases below." : "All unpaid payments due by then, with overdue ones and those of received purchases"} />
      <KpiTile label="Open purchases" state={{ kind: "number", value: t.openPurchases }} hint="Planned or ordered, not received yet" />
    </div>
  );
}

function SupplierBlock({ group: g, currency, today, canEdit, locked, stale, onCreate, onTerms, setSupplier }: { group: PlanSupplier; currency: string; today: string; canEdit: boolean; locked: boolean; /** A newer plan is on its way, so nothing is bought from this one. */ stale: boolean; onCreate: () => void; onTerms: () => void; setSupplier: React.ReactNode }) {
  const { act, calm } = splitItems(g.items);
  const name = g.supplierName ?? NO_SUPPLIER;
  const late = g.orderBy !== null && g.orderBy < today;
  // All of it is on a planned purchase already: another one would order it twice.
  const planned = act.length > 0 && act.every((i) => i.suggestedUnits === 0);
  return (
    <section className="mx-buy-group" aria-label={name} data-testid="plan-supplier" data-supplier={g.supplierName ?? ""}>
      <header>
        <div>
          <h3 className="mx-buy-h">{name}</h3>
          <p>{act.length === 0 ? "Nothing to order now." : g.orderBy === null ? "No order date yet." : <>Order by <strong>{figure(day(g.orderBy))}</strong> <span className={late ? "mx-buy-late" : undefined}>({late ? `the date has passed, ${whenText(g.orderBy, today)}` : whenText(g.orderBy, today)})</span></>}</p>
          {act.length === 0 || planned ? null : <p data-testid="plan-supplier-cost">{laterItems(g).length ? "Cost, with the items to order later" : "Cost"}: {g.suggestedCost === null ? <><Unknown />. <span className="mx-note">{knownCostText(g, g.items, currency)}</span> <AddCosts /></> : <strong>{money(g.suggestedCost, currency)}</strong>}</p>}
          {g.supplierName === null ? <p className="mx-note">Payment terms belong to a supplier.{setSupplier ? " Set who you buy these products from below." : " An owner or admin can set the supplier of these products."}</p>
            : <p className="mx-note">{g.terms ? termsSentence(g.terms) : "No payment terms set."}{g.terms || !canEdit ? null : <> <button type="button" className="mx-link-button" disabled={locked} onClick={onTerms} aria-label={`Set payment terms for ${name}`}>Set payment terms</button></>}</p>}
        </div>
        {planned ? <p className="mx-note" data-testid="plan-all-planned">Nothing more to buy. See the reason for each item.</p> : canEdit ? <Button variant="primary" disabled={locked || stale} onClick={onCreate} aria-label={`Create purchase: ${name}`}>Create purchase</Button> : null}
      </header>
      {act.length ? <ItemTable caption={`To order: ${name}`} items={act} currency={currency} today={today} /> : null}
      {calm.length ? <><h4 className="mx-buy-calm-h">Enough stock for now</h4><ItemTable caption={`Enough stock: ${name}`} items={calm} currency={currency} today={today} calm /></> : null}
      {g.supplierName === null ? setSupplier : null}
    </section>
  );
}

const COLS = ["Product", "Units to order", "Order by", "Runs out", "In stock", "Already coming", "Unit cost", "Line cost"];
/** A table on a wide screen, one block per product on a narrow one. The roles are written out because a table drawn as blocks loses them. */
function ItemTable({ items, currency, today, caption, calm = false }: { items: PlanItem[]; currency: string; today: string; caption: string; calm?: boolean }) {
  const long = items.length > 12;
  return (
    <div className="mx-table-wrap mx-buy-wrap" data-long={long || undefined} tabIndex={long ? 0 : undefined} {...(long ? { role: "region", "aria-label": `${caption}, scrollable` } : {})}>
      <table className="mx-table mx-buy-table" role="table" data-calm={calm || undefined}>
        <caption className="mx-visually-hidden">{caption}</caption>
        <thead role="rowgroup"><tr role="row">{COLS.map((c, i) => <th key={c} role="columnheader" scope="col" data-align={i ? "end" : "start"}>{c}</th>)}</tr></thead>
        <tbody role="rowgroup">{items.map((i) => <ItemRow key={i.variantId} item={i} currency={currency} today={today} />)}</tbody>
      </table>
    </div>
  );
}

function ItemRow({ item: i, currency, today }: { item: PlanItem; currency: string; today: string }) {
  const src = useProductImage(i.productId);
  const s = itemBadge(i);
  const date = (d: string | null) => (d ? <>{day(d)}<small>{whenText(d, today)}</small></> : "—");
  const cells: React.ReactNode[] = [
    <span key="u"><strong>{i.suggestedUnits.toLocaleString("en-US")}</strong>{i.suggestedUnits > 0 && i.orderBy && i.orderBy > today ? <small>if ordered {day(i.orderBy)}</small> : null}</span>, date(i.orderBy), date(i.stockOutDate),
    i.available === null ? <Unknown key="a" /> : i.available.toLocaleString("en-US"),
    <span key="c">{i.incoming === null ? <Unknown /> : i.incoming.toLocaleString("en-US")} <small>in Shopify</small>{i.onOrder > 0 ? <small>{i.onOrder.toLocaleString("en-US")} on open purchases</small> : null}</span>,
    i.unitCost === null ? <span key="n"><Unknown /><small><AddCosts>Add cost</AddCosts></small></span> : money(i.unitCost, currency),
    i.lineCost === null ? <Unknown key="l" /> : <strong key="l">{money(i.lineCost, currency)}</strong>,
  ];
  return (
    <tr role="row" data-status={i.status} data-testid={`plan-item-${i.variantId}`}>
      <td role="cell">
        <div className="mx-buy-item">
          <ProductImage productId={i.productId} title={i.productTitle} src={src} size="md" />
          <div><strong>{itemName(i)}</strong> <Badge tone={s.tone}>{s.text}</Badge>{i.sku ? <small>SKU {i.sku}</small> : null}<span className="mx-note">{i.reason}</span></div>
        </div>
      </td>
      {cells.map((c, n) => <td key={COLS[n + 1]} role="cell" data-align="end"><span className="mx-buy-label" aria-hidden="true">{COLS[n + 1]}</span><span>{c}</span></td>)}
    </tr>
  );
}
