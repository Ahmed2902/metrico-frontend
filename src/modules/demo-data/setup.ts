/* First-run setup checklist for a half-finished demo merchant (AHM-234). Facts that exist elsewhere in the demo
   world (cost coverage, payment methods, connections) are read from there so the checklist never disagrees with
   the screens it links to. */
import { costCoverage } from "./money";
import type { Scenario, SetupChecklistData, SetupStep } from "./types";
import { addDays, type DemoWorld } from "./world";

export const SETUP_STEP_IDS = ["shopify", "shipping", "fees", "costs", "brain", "ads", "courier", "ai"] as const;

export function buildSetupChecklist(w: DemoWorld, scenario: Scenario): SetupChecklistData {
  const bosta = scenario === "bosta";
  const cov = costCoverage(w, { from: addDays(w.today, -29), to: w.today });
  const coveragePct = "value" in cov && typeof cov.value === "number" ? Math.round(cov.value * 100) : null;
  const costsDone = coveragePct !== null && coveragePct >= 95;
  const steps: SetupStep[] = [
    { id: "shopify", title: "Connect Shopify and finish the first sync", status: "done", detail: "Connected. All orders and products are imported.", href: "/app/integrations", cta: "Open Connections", progress: 1 },
    { id: "shipping", title: "Confirm the shipping cost source", status: "done", detail: bosta ? "Using courier fees from Bosta." : "Using the Shopify shipping charge.", href: "/app/settings?tab=shipping", cta: "Open Shipping" },
    { id: "fees", title: "Add fee rules for the payment methods in your orders", status: "todo", detail: bosta ? "Cash on delivery uses actual fees from Bosta. Add a rule for Shopify Payments to replace the Estimated fee." : "Cash on delivery and Shopify Payments are using Estimated fees. Add a rule for each.", href: "/app/settings?tab=costs", cta: "Add fee rules" },
    { id: "costs", title: "Check product costs", status: costsDone ? "done" : "todo", detail: coveragePct === null ? "Cost coverage is Unknown until there are orders." : `${coveragePct}% of orders have a known product cost. Products without a cost are Estimated.`, href: "/app/settings?tab=costs", cta: "Open Costs", progress: coveragePct === null ? undefined : coveragePct / 100 },
    { id: "brain", title: "Fill in your Business Brain basics", status: bosta ? "done" : "todo", detail: bosta ? "Brand voice and target margin are set." : "Add your brand voice and target margin so the Advisor can judge results against your goals.", href: "/app/settings?tab=brain", cta: "Open Brain" },
    { id: "ads", title: "Connect an ad platform", status: "done", detail: "Meta, TikTok and Google Ads (Beta) are connected.", href: "/app/integrations", cta: "Open Connections" },
    { id: "courier", title: "Connect Bosta", optional: true, status: bosta ? "done" : "todo", detail: bosta ? "Connected. Delivery, refusal and return rates are courier-confirmed." : "Optional. Without a courier, revenue is Assumed delivered and delivery rates stay hidden.", href: "/app/integrations", cta: "Open Connections" },
    { id: "ai", title: "Connect an AI client", status: "done", detail: "Claude.ai is connected with read-only access.", href: "/app/integrations?tab=ai", cta: "Open AI clients" },
  ];
  return { steps };
}

/** Status after the merchant's own choices (skip or restore) are applied. Done steps cannot be skipped. */
export function effectiveStatus(step: SetupStep, skipped: string[]): SetupStep["status"] {
  return step.status === "todo" && skipped.includes(step.id) ? "skipped" : step.status;
}

export function setupProgress(steps: SetupStep[], skipped: string[]) {
  const statuses = steps.map((s) => effectiveStatus(s, skipped));
  const done = statuses.filter((s) => s === "done").length;
  const skippedCount = statuses.filter((s) => s === "skipped").length;
  const todo = statuses.length - done - skippedCount;
  const counted = statuses.length - skippedCount;
  return { done, skipped: skippedCount, todo, total: statuses.length, fraction: counted === 0 ? 1 : done / counted, complete: todo === 0 };
}
