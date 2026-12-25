/* A cash forecast as the server sends it (contract v1.3). Each week's parts add up, so the picture is honest. */
type Over = Record<string, unknown>;
const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const label = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const TODAY = "2026-12-23";
export const MESSAGE = { OK: "Your cash stays above 20,000 in every week.", BELOW_LEVEL: "Cash drops below your low level in the week of", BELOW_ZERO: "Cash runs out in the week of" };

export function forecast({ start = 62_000, suggested = false, ads = 0, level = 20_000 }: { start?: number; suggested?: boolean; ads?: number; level?: number } = {}, over: Over = {}) {
  let opening = start;
  const weeks = Array.from({ length: 13 }, (_, i) => {
    const from = i === 0 ? TODAY : add("2026-12-20", i * 7), to = add("2026-12-20", i * 7 + 6);
    const cod = [18_000, 31_000, 29_500, 33_000][i % 4]!, card = 6200, adSpend = Math.round(11_000 * (1 + ads / 100));
    const stockPayments = [
      ...(i === 1 ? [{ purchaseId: "p1", supplierName: "Nile Textiles", label: "DEPOSIT", dueDate: add(from, 2), amount: 24_000, suggested: false }] : []),
      ...(i === 3 ? [{ purchaseId: "p1", supplierName: "Nile Textiles", label: "BALANCE", dueDate: add(from, 1), amount: 56_000, suggested: false }] : []),
      ...(suggested && i === 3 ? [{ purchaseId: null, supplierName: null, label: "DEPOSIT", dueDate: add(from, 3), amount: 45_000, suggested: true }] : []),
    ];
    const stock = stockPayments.reduce((s, p) => s + p.amount, 0), out = { adSpend, stock, shippingAndFees: 7400, refunds: 1800, fixedCosts: i % 4 === 1 ? 22_000 : 0, oneOffs: i === 5 ? 9000 : 0 };
    const total = Object.values(out).reduce((s, n) => s + n, 0), net = cod + card - total, closing = opening + net;
    const week = { from, to, opening, closing, in: { cod, card, total: cod + card }, out: { ...out, total }, net, stockPayments };
    opening = closing;
    return week;
  });
  const low = weeks.reduce((a, b) => (b.closing < a.closing ? b : a)), first = weeks.find((w) => w.closing < level);
  const state = low.closing < 0 ? "BELOW_ZERO" : first ? "BELOW_LEVEL" : "OK";
  return {
    currency: "EGP", today: TODAY, balance: { amount: start, asOfDate: "2026-12-21", ageDays: 2 },
    settings: { codPayoutDelayDays: 7, cardPayoutDelayDays: 3, lowCashLevel: level }, courier: { connected: true }, weeks,
    lowest: { week: low.from, closing: low.closing },
    warning: { state, week: first?.from ?? null, shortBy: state === "OK" ? null : state === "BELOW_ZERO" ? -low.closing : level - low.closing, message: state === "OK" ? MESSAGE.OK : `${MESSAGE[state]} ${label(first!.from)}.` },
    assumptions: [{ key: "pace", text: "Coming sales, shipping and refunds follow your last 28 days." }, ...(ads ? [{ key: "ad_spend_change", text: "Changing ad spend here does not change sales: they are kept as they are." }] : [])],
    missing: [{ key: "payment_date", text: "One purchase has no arrival date, so its balance payment is left out.", fixPath: "/app/business?tab=products" }], ...over,
  };
}

/** Nothing entered yet: no balance, no payout delays. Card and cash are not known, so no total is. */
export function empty() {
  const f = forecast();
  return {
    ...f, balance: null, settings: { codPayoutDelayDays: null, cardPayoutDelayDays: null, lowCashLevel: null }, lowest: null, courier: { connected: false, note: "No courier is connected, so every sale is counted as delivered." },
    weeks: f.weeks.map((w) => ({ ...w, opening: null, closing: null, net: null, in: { cod: null, card: 6200, total: null }, stockPayments: [], out: { ...w.out, stock: 0, total: w.out.total - w.out.stock } })),
    warning: { state: "UNKNOWN", week: null, shortBy: null, message: "Enter your cash balance to see if your money lasts." },
    missing: [{ key: "cod_payout_delay", text: "Say how many days until cash on delivery is paid out.", fixPath: "/app/finance?tab=cash" }, { key: "balance", text: "Enter the cash you have today. Everything else starts from it.", fixPath: "/app/finance?tab=cash" }],
  };
}
export const balances = (items: Over[] = [
  { id: "b2", amount: 62_000, asOfDate: "2026-12-21", note: "Bank and cash box", createdAt: "2026-12-21T09:00:00Z" },
  { id: "b1", amount: -3250.5, asOfDate: "2026-11-30", note: null, createdAt: "2026-11-30T09:00:00Z" },
]) => ({ currency: "EGP", items });
/** The cash forecast is hidden unless the store's switch is on. */
export const cashOn = { "GET /v1/stores/store_test_1/feature-flags": { json: { flags: { "cash-forecast": true } } } };
export const demoMode = { mode: "DEMO", simulated: true, readOnly: true };
