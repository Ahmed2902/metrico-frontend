import { contributionOf, courierFeesOf, ordersIn, recognised, revenueOf, shippingChargedOf } from "./aggregate";
import type { EvidenceRow, Finding, Num, Range } from "./types";
import { REGIONS, addDays, regionOf, type DemoWorld } from "./world";

const est = (value: number): Num => ({ kind: "estimated", value: Math.round(value) });
const impactRank = (f: Finding) => ("value" in f.impact && typeof f.impact.value === "number" ? f.impact.value : 0);

/** Deterministic findings with evidence. Advice only; nothing here acts on an external platform. */
export function buildAdvisor(w: DemoWorld): Finding[] {
  const bosta = w.scenario === "bosta";
  const last30: Range = { from: addDays(w.today, -29), to: w.today };
  const fresh = `${w.today}T09:00:00Z`;
  const spendOf = (campaignId: string) => w.adDays.filter((d) => d.date >= last30.from && d.campaignId === campaignId).reduce((s, d) => s + d.spend, 0);
  const fatigued = w.creatives.filter((c) => c.frequency >= 3.5 && c.ctrChangePct <= -25);
  const fatiguedSpend = fatigued.reduce((s, c) => s + spendOf(c.campaignId) * c.share, 0);
  const roasOf = (id: string) => { const rows = w.adDays.filter((d) => d.date >= last30.from && d.campaignId === id); const sp = rows.reduce((s, d) => s + d.spend, 0); return sp ? rows.reduce((s, d) => s + d.reportedRevenue, 0) / sp : 0; };
  const prospecting = roasOf("c-meta-prospecting");
  const retarget = roasOf("c-meta-retarget");
  const prospectingSpend = spendOf("c-meta-prospecting");
  const lowStock = w.products.filter((p) => p.stock !== null && p.stock < 20);
  const orders30 = recognised(w, last30);
  const unitsLast30 = (id: string) => orders30.reduce((s, o) => s + o.lines.filter((l) => l.productId === id).reduce((t, l) => t + l.qty, 0), 0);
  const stockImpact = lowStock.reduce((s, p) => s + Math.max(0, (unitsLast30(p.id) / 30) * 14 - (p.stock ?? 0)) * p.price, 0);
  const titleOf = (id: string) => w.products.find((p) => p.id === id)?.title ?? "Product";
  const creativeVisual = (c: (typeof w.creatives)[number]) => ({ id: c.id, name: c.name, channel: c.channel, productId: c.productId, productTitle: titleOf(c.productId), video: c.video });
  const row = (label: string, value: Num, unit: EvidenceRow["unit"], source: EvidenceRow["source"], sourceLabel?: string): EvidenceRow => ({ label, value, unit, source, sourceLabel });
  const num = (value: number, source?: "shopify" | "bosta" | "manual" | "estimated"): Num => ({ kind: "number", value, source });

  const list: Finding[] = [
    {
      id: "fatigue", area: "ads", group: "Ads", severity: "high",
      title: `${fatigued.length} creatives look fatigued`,
      why: "Audiences have seen these ads too often, so click-through is falling while you keep paying for them.",
      evidence: `${fatigued.map((c) => c.name).join(", ")}: frequency above 3.5 and click-through down 25% or more.`,
      suggestion: "Move budget toward the creatives that are still improving, and refresh these.",
      nextCheck: "Open Ads and compare these creatives with the ones whose click-through is still rising.",
      impact: est(fatiguedSpend * 0.3), confidence: "high", freshness: fresh,
      evidenceRows: [
        row("Spend on fatigued creatives, last 30 days", num(Math.round(fatiguedSpend)), "egp", null, "Meta, TikTok"),
        row("Fatigued creatives", num(fatigued.length), "count", null, "Ad platforms"),
        row("Highest frequency", num(Math.max(...fatigued.map((c) => c.frequency))), "ratio", null, "Ad platforms"),
        row("Worst click-through change", num(Math.min(...fatigued.map((c) => c.ctrChangePct)) / 100), "pct", null, "Ad platforms"),
      ],
      visual: { creatives: fatigued.map(creativeVisual) },
      href: "/app/ads?tab=creatives", linkLabel: "Open Ads",
    },
    {
      id: "budget-mix", area: "ads", group: "Ads", severity: "medium",
      title: "Retargeting returns more than prospecting",
      why: "The same spend on retargeting is bringing back more reported sales, but its audience is small and can saturate.",
      evidence: `Reported ROAS ${retarget.toFixed(1)}x on Meta retargeting against ${prospecting.toFixed(1)}x on prospecting.`,
      suggestion: "Consider testing a small budget shift to retargeting and watch the frequency.",
      nextCheck: "Check retargeting frequency in Ads before changing any budget yourself.",
      impact: est(prospectingSpend * 0.1 * (retarget - prospecting)), confidence: "medium", freshness: fresh,
      evidenceRows: [
        row("Retargeting reported ROAS", num(retarget), "ratio", null, "Meta"),
        row("Prospecting reported ROAS", num(prospecting), "ratio", null, "Meta"),
        row("Prospecting spend, last 30 days", num(prospectingSpend), "egp", null, "Meta"),
      ],
      href: "/app/ads?tab=campaigns", linkLabel: "Open Ads",
    },
    {
      id: "stock", area: "products", group: "Products", severity: "medium",
      title: "Sun hat and Wool scarf are close to selling out",
      why: "Running out loses sales you already paid to attract.",
      evidence: "Under 20 units left against the last 30 days of sales.",
      suggestion: "Reorder now: supplier lead time is 14 to 21 days.",
      nextCheck: "Confirm the stock count in Shopify and the supplier lead time in the Brain.",
      impact: est(stockImpact), confidence: "medium", freshness: fresh,
      evidenceRows: lowStock.flatMap((p) => [
        row(`${p.title}: units in stock`, num(p.stock ?? 0, "shopify"), "units", "shopify"),
        row(`${p.title}: units sold, last 30 days`, num(unitsLast30(p.id), "shopify"), "units", "shopify"),
      ]),
      visual: { products: lowStock.map((p) => ({ id: p.id, title: p.title })) },
      href: "/app/products", linkLabel: "Open Products",
    },
    {
      id: "money-fees", area: "money", group: "Money", severity: bosta ? "medium" : "medium",
      title: bosta ? "Shipping costs more than customers pay" : "Cash-on-delivery fees are an estimate",
      why: bosta ? "Each parcel loses money when the courier fee is above the shipping charge." : "Without a courier, the COD fee comes from a rule you set, not from actual charges.",
      evidence: bosta
        ? `Customers paid ${shippingChargedOf(w, last30).toLocaleString("en-US")} EGP for shipping; Bosta charged ${courierFeesOf(w, last30).toLocaleString("en-US")} EGP.`
        : "The 1% COD rule is labelled Estimated everywhere it is used.",
      suggestion: bosta ? "Review the free-shipping threshold or add a shipping rule per governorate." : "Check the rule against a recent settlement from your payment provider.",
      nextCheck: bosta ? "Open Money and compare shipping profit or loss by month." : "Open Settings and review the payment fee rules.",
      impact: bosta ? est(Math.max(0, courierFeesOf(w, last30) - shippingChargedOf(w, last30))) : est(orders30.filter((o) => o.gateway === "cod").reduce((s, o) => s + o.total * 0.005, 0)),
      confidence: bosta ? "high" : "low", freshness: fresh,
      evidenceRows: bosta
        ? [row("Shipping charged to customers", num(shippingChargedOf(w, last30), "shopify"), "egp", "shopify"), row("Courier fees", num(courierFeesOf(w, last30), "bosta"), "egp", "bosta")]
        : [row("COD orders, last 30 days", num(orders30.filter((o) => o.gateway === "cod").length, "shopify"), "count", "shopify"), row("COD fee rule", { kind: "estimated", value: 0.01 }, "pct", "estimated")],
      href: "/app/money", linkLabel: "Open Money",
    },
    {
      id: "repeat", area: "customers", group: "Customers", severity: "low",
      title: "Most orders come from first-time customers",
      why: "Repeat buyers cost less to win than new ones, so a low repeat share makes profit depend on ad spend.",
      evidence: "About two in three orders in the last 30 days came from customers buying for the first time.",
      suggestion: "Check what your repeat buyers purchase first, and what brings them back.",
      nextCheck: "Open Customers and read the cohort table for the strongest first-order month.",
      impact: est(contributionOf(w, last30) * 0.04), confidence: "low", freshness: fresh,
      evidenceRows: [row("Orders, last 30 days", num(orders30.length, "shopify"), "count", "shopify"), row("Contribution after ads", { kind: "number", value: Math.round(contributionOf(w, last30)) }, "egp", null, "Metrico")],
      href: "/app/customers", linkLabel: "Open Customers",
    },
    {
      id: "tracking", area: "tracking", group: "Data quality", severity: "medium",
      title: "TikTok purchase events are failing more than other platforms",
      why: "Failed events mean TikTok cannot see some purchases, so its optimisation and reporting are off.",
      evidence: "7% of TikTok events failed to deliver, against 2% on Meta.",
      suggestion: "Check the TikTok pixel connection in Connections.",
      nextCheck: "Open Tracking and look at the failed events by day.",
      impact: est(spendOf("c-tiktok-ugc") * 0.07), confidence: "medium", freshness: fresh,
      evidenceRows: [row("TikTok events failed", num(0.07), "pct", null, "Metrico tracking"), row("Meta events failed", num(0.02), "pct", null, "Metrico tracking")],
      href: "/app/behavior/sessions", linkLabel: "Open Tracking",
    },
    {
      id: "unknown-stock", area: "products", group: "Data quality", severity: "low",
      title: "Silk scarf has no tracked inventory",
      why: "Without stock the days of cover are Unknown, so a stock-out would not be flagged.",
      evidence: "Stock is Unknown, so days of cover cannot be calculated.",
      suggestion: "Turn on inventory tracking in Shopify for this product.",
      nextCheck: "Open the product in Shopify and enable Track quantity.",
      impact: { kind: "unknown" }, confidence: "high", freshness: fresh,
      visual: { products: [{ id: "p-silk-scarf", title: "Silk scarf" }] },
      evidenceRows: [row("Silk scarf: units in stock", { kind: "unknown" }, "units", "shopify"), row("Silk scarf: days of cover", { kind: "unknown" }, "days", null)],
      href: "/app/products", linkLabel: "Open Products",
    },
  ];

  if (bosta) {
    const settled = ordersIn(w, last30).filter((o) => ["delivered", "refused", "returned"].includes(o.delivery));
    const refusedAll = settled.filter((o) => o.delivery === "refused").length / (settled.length || 1);
    const regions = REGIONS.map((region) => {
      const mine = settled.filter((o) => regionOf(o.customer) === region);
      const refused = mine.filter((o) => o.delivery === "refused").length;
      return { region, orders: mine.length, rate: mine.length ? refused / mine.length : 0, refused };
    }).sort((a, b) => b.rate - a.rate);
    const worst = regions[0]!;
    const avgOrder = settled.length ? revenueOf(w, last30) / (recognised(w, last30).length || 1) : 0;
    list.push(
      {
        id: "refusals", area: "orders", group: "Delivery", severity: "high",
        title: `Refusals are highest in ${worst.region}`,
        why: "A refused parcel costs the courier fee both ways and the sale.",
        evidence: `Courier-confirmed: ${(worst.rate * 100).toFixed(1)}% of ${worst.region} parcels were refused, against ${(refusedAll * 100).toFixed(1)}% overall.`,
        suggestion: "Consider a confirmation call before dispatch for large cash-on-delivery orders in this region.",
        nextCheck: "Open Orders and filter delivery outcomes to this region.",
        impact: est(Math.max(0, worst.rate - refusedAll) * worst.orders * (avgOrder + 100)), confidence: "medium", freshness: fresh,
        evidenceRows: [
          row(`${worst.region}: refusal rate`, { kind: "courier-confirmed", value: worst.rate }, "pct", "bosta"),
          row("Overall refusal rate", { kind: "courier-confirmed", value: refusedAll }, "pct", "bosta"),
          row(`${worst.region}: parcels, last 30 days`, { kind: "courier-confirmed", value: worst.orders }, "count", "bosta"),
        ],
        href: "/app/orders", linkLabel: "Open Orders",
      },
      {
        id: "bosta-unverified", area: "connections", group: "Data quality", severity: "low",
        title: "Bosta data is Unverified",
        why: "Courier numbers drive revenue here, so a wrong response would move your profit.",
        evidence: "Responses are built from the public docs; no test account has confirmed them.",
        suggestion: "Treat courier numbers as provisional until verified.",
        nextCheck: "Compare one week of Bosta outcomes with the Bosta dashboard.",
        impact: { kind: "unknown" }, confidence: "high", freshness: fresh,
        evidenceRows: [row("Bosta connection", { kind: "unknown" }, "count", "bosta")],
        href: "/app/integrations", linkLabel: "Open Connections",
      },
    );
  } else {
    list.push({
      id: "connect-courier", area: "connections", group: "Delivery", severity: "high",
      title: "Delivery and refusal rates are hidden until a courier is connected",
      why: "Without a courier, Shopify cannot tell us what customers refused, so revenue is assumed delivered.",
      evidence: `Revenue of ${revenueOf(w, last30).toLocaleString("en-US")} EGP is Assumed delivered.`,
      suggestion: "Connect a courier to replace the assumption with confirmed outcomes.",
      nextCheck: "Open Connections and connect Bosta.",
      impact: est(revenueOf(w, last30) * 0.05), confidence: "low", freshness: fresh,
      evidenceRows: [row("Revenue, last 30 days", { kind: "assumed", value: Math.round(revenueOf(w, last30)) }, "egp", null, "Shopify"), row("Delivery rate", { kind: "connect-courier" }, "pct", null)],
      href: "/app/integrations", linkLabel: "Open Connections",
    });
  }
  const order = { high: 0, medium: 1, low: 2 } as const;
  return list.sort((a, b) => order[a.severity] - order[b.severity] || impactRank(b) - impactRank(a));
}
