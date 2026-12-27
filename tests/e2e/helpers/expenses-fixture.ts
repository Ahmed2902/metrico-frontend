import type { Request } from "@playwright/test";

/* A small stand-in for the expenses endpoints (backend docs/EXPENSES.md v1.4): it keeps what a test saves, so a page that reads again sees it. */
export const TODAY = "2027-01-10";
type Row = Record<string, unknown>;
const at = "/v1/stores/store_test_1/costs";
const egp = (amount: number) => ({ amount, currency: "EGP", storeAmount: amount, reason: null });
export const GROUPS = [
  { id: "g-sal", name: "Salaries", starterKey: "SALARIES", category: "OPERATIONS", archived: false, inUse: true },
  { id: "g-rent", name: "Rent", starterKey: "RENT", category: "OPERATIONS", archived: false, inUse: true },
  { id: "g-soft", name: "Software", starterKey: "SOFTWARE", category: "OPERATIONS", archived: false, inUse: true },
];
export const expense = (id: string, name: string, over: Row = {}) => ({
  id, name, kind: "EXPENSE", amount: 5000, currencyCode: "EGP", groupId: "g-sal", groupName: "Salaries", category: "OPERATIONS", departmentId: null, departmentName: null, paidTo: null, notes: null, repeat: "MONTHLY", payDay: 28, coversMonth: "SAME",
  startDate: "2026-10-28", endDate: null, trackPayments: true, state: "ACTIVE", nextPayment: null, nextChange: null, canRemove: true, lastPayment: null, hints: [], ...over,
});
const payment = (expenseId: string, name: string, date: string, over: Row = {}) => ({
  expenseId, name, kind: "EXPENSE", periodStart: `${date.slice(0, 7)}-01`, date, covers: { from: `${date.slice(0, 7)}-01`, to: date.startsWith("2026-12") ? "2026-12-31" : "2027-01-31" }, planned: egp(5000), paid: null, paidAssumed: false, changed: false, status: "UPCOMING", ...over,
});
const rent = payment("e-rent", "Shop rent", "2026-12-28", { planned: egp(9000), status: "LATE" });
export const expenses = () => [
  expense("e-pay", "Packing team salaries", { departmentId: "d-pack", departmentName: "Packing", payDay: 1, coversMonth: "BEFORE", startDate: "2026-11-01", nextPayment: payment("e-pay", "Packing team salaries", "2027-02-01"), nextChange: { fromDate: "2027-01-01", amount: 6000 } }),
  expense("e-rent", "Shop rent", { groupId: "g-rent", groupName: "Rent", amount: 9000, nextPayment: rent, paidTo: "Building owner" }),
  expense("e-mail", "Email tool", { groupId: "g-soft", groupName: "Software", amount: 100, currencyCode: "USD", payDay: 14, trackPayments: false, nextPayment: payment("e-mail", "Email tool", "2027-01-14") }),
  expense("e-loan", "Bank loan", { kind: "CASH_ONLY", groupId: null, groupName: null, category: null, amount: 3000, payDay: 20, nextPayment: payment("e-loan", "Bank loan", "2027-01-20", { kind: "CASH_ONLY", covers: null }) }),
];
export const payments = () => [
  rent,
  payment("e-pay", "Packing team salaries", "2027-01-01", { covers: { from: "2026-12-01", to: "2026-12-31" }, paid: { ...egp(5200), date: "2027-01-02" }, status: "PAID" }),
  payment("e-mail", "Email tool", "2027-01-14", { planned: { amount: 100, currency: "USD", storeAmount: null, reason: "NO_FX_RATE:USD->EGP" }, status: "DUE_SOON" }),
  payment("e-loan", "Bank loan", "2027-01-20", { kind: "CASH_ONLY", covers: null, planned: egp(3000) }),
  payment("e-rent", "Shop rent", "2027-01-28", { planned: egp(9000) }),
];
const part = (total: number | null, knownTotal = total ?? 0, over: Row = {}) => ({ total, knownTotal, paid: null, stillToPay: null, notConverted: total === null ? 1 : 0, ...over });
export const month = (m: string) => ({
  month: m, currency: "EGP", expenses: part(null, 14_200), cashOnly: part(3000, 3000, { paid: 0, stillToPay: 3000 }), cost: { total: null, knownTotal: 18_400, notConverted: 1 },
  groups: [{ id: "g-sal", name: "Salaries", ...part(5200) }, { id: "g-rent", name: "Rent", ...part(9000) }, { id: "g-soft", name: "Software", ...part(null, 0) }],
  departments: [{ id: "d-pack", name: "Packing", ...part(5200) }, { id: null, name: null, ...part(null, 9000) }],
});
export const older = [{ costKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Storage unit", category: "OPERATIONS", amount: 700, currency: "EGP" }];
export const PAGE = (total: number) => ({ page: 1, limit: 100, total });

export type Sent = { method: string; path: string; body: Row };
/** The routes, and every change that was sent. */
export function expensesServer({ rows = expenses(), pays = payments(), withoutPaymentDay = older, label = {} as Row } = {}) {
  const sent: Sent[] = [], groups: Row[] = GROUPS.map((g) => ({ ...g })), departments: Row[] = [{ id: "d-pack", name: "Packing", archived: false, inUse: true }];
  let list = rows as Row[], due = pays as Row[];
  const note = (r: Request) => { const body = (r.postDataJSON() ?? {}) as Row; sent.push({ method: r.method(), path: new URL(r.url()).pathname.split("/costs")[1]!, body }); return body; };
  const q = (r: Request) => new URL(r.url()).searchParams;
  const routes: Record<string, unknown> = {
    [`GET ${at}/expenses`]: (r: Request) => { const s = q(r).get("state"), items = list.filter((e) => !s || e.state === s); return { json: { ...label, currency: "EGP", today: TODAY, items: items.slice(0, Number(q(r).get("limit") ?? 100)), withoutPaymentDay, pagination: PAGE(items.length) } }; },
    [`GET ${at}/expenses/payments`]: (r: Request) => {
      const p = q(r), items = due.filter((x) => (!p.get("status") || x.status === p.get("status")) && (!p.get("expenseId") || x.expenseId === p.get("expenseId")) && (!p.get("from") || (String(x.date) >= p.get("from")! && String(x.date) <= p.get("to")!)));
      return { json: { ...label, currency: "EGP", items, pagination: PAGE(items.length) } };
    },
    [`GET ${at}/expenses/month`]: (r: Request) => ({ json: { ...label, ...month(q(r).get("month")!) } }),
    [`GET ${at}/expense-groups`]: () => ({ json: { ...label, groups } }),
    [`GET ${at}/expense-departments`]: () => ({ json: { ...label, departments } }),
    [`POST ${at}/expense-departments`]: (r: Request) => { const d = { id: `d-${departments.length}`, ...note(r), archived: false, inUse: false }; departments.push(d); return { status: 201, json: d }; },
    [`POST ${at}/expenses/preview`]: (r: Request) => { const b = r.postDataJSON() as Row; return { json: { payments: [payment("new", String(b.name), "2027-02-01", { planned: egp(Number(b.amount)), covers: { from: "2027-01-01", to: "2027-01-31" } }), payment("new", String(b.name), "2027-03-01", { planned: egp(Number(b.amount)), covers: { from: "2027-02-01", to: "2027-02-28" } })], lastPayment: null, pastMonths: { count: 0, amount: 0 }, hints: String(b.name).includes("Meta") ? ["ADS_ALREADY_COUNTED"] : [] } }; },
    [`POST ${at}/expenses`]: (r: Request) => { const b = note(r), e = expense("e-new", String(b.name), { ...b, groupName: groups.find((g) => g.id === b.groupId)?.name ?? null }); list = [...list, e]; return { status: 201, json: e }; },
    [`GET ${at}/fixed`]: { json: { costs: [] } },
    [`GET ${at}/one-offs`]: { json: { expenses: [{ id: "oo1", name: "Photo shoot", category: "MARKETING", amount: 1200, currencyCode: "EGP", expenseDate: "2026-12-02" }] } },
    [`POST ${at}/fixed/${older[0]!.costKey}/payment-day`]: (r: Request) => { const b = note(r); withoutPaymentDay = []; const e = expense("e-old", older[0]!.name, { ...b, amount: 700, nextPayment: payment("e-old", older[0]!.name, "2027-02-05") }); list = [...list, e]; return { status: 201, json: e }; },
  };
  for (const { id } of rows) {
    const one = () => list.find((e) => e.id === id)!, put = (change: Row) => { list = list.map((e) => (e.id === id ? { ...e, ...change } : e)); return { json: one() }; };
    Object.assign(routes, {
      [`GET ${at}/expenses/${id}`]: () => ({ json: { ...label, ...one(), versions: [] } }),
      [`PATCH ${at}/expenses/${id}`]: (r: Request) => put(note(r)),
      [`POST ${at}/expenses/${id}/changes`]: (r: Request) => { const b = note(r); return put({ nextChange: { fromDate: b.fromDate, amount: b.amount } }); },
      [`GET ${at}/expenses/${id}/end`]: (r: Request) => { const end = q(r).get("endDate")!, ok = end >= "2027-01-01"; return { json: { allowed: ok, earliestEndDate: "2027-01-01", lastPayment: ok ? { date: `${end.slice(0, 7)}-01`, lastCoveredMonth: end.slice(0, 7) === "2027-01" ? "2026-12" : "2027-01" } : null } }; },
      [`POST ${at}/expenses/${id}/end`]: (r: Request) => { const b = note(r); return put({ state: "ENDED", endDate: b.endDate, lastPayment: { date: "2027-02-01", lastCoveredMonth: "2027-01" } }); },
      [`GET ${at}/expenses/${id}/removal`]: () => ({ json: id === "e-pay" ? { allowed: false, reason: "PAYMENT_MARKED_PAID", pastMonths: [], restoresOldCost: null } : { allowed: true, reason: null, pastMonths: [{ month: "2026-10", amount: -1000 }, { month: "2026-11", amount: 9000 }, { month: "2026-12", amount: null }], restoresOldCost: { name: "Rent", amount: 8000, currency: "EGP" } } }),
      [`DELETE ${at}/expenses/${id}`]: (r: Request) => { note(r); return put({ state: "REMOVED" }); },
    });
  }
  for (const p of pays as Row[]) {
    const path = `${at}/expenses/${String(p.expenseId)}/payments/${String(p.periodStart)}`, same = (x: Row) => x.expenseId === p.expenseId && x.periodStart === p.periodStart;
    const put = (change: Row) => { due = due.map((x) => (same(x) ? { ...x, ...change } : x)); return { json: due.find(same) }; };
    routes[`PUT ${path}`] = (r: Request) => { const b = note(r); return put(b.skipped ? { status: "SKIPPED", changed: true } : b.reset ? { status: p.status, changed: false, planned: p.planned } : { changed: true, planned: egp(Number(b.amount)) }); };
    routes[`POST ${path}/paid`] = (r: Request) => { const b = note(r); return put(b.paidDate ? { status: "PAID", paidAssumed: false, paid: { ...egp(Number(b.amount)), date: b.paidDate } } : { status: "LATE", paid: null }); };
  }
  return { routes, sent };
}
