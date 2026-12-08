import type { SetupResponse, SetupStep } from "./setup-status.api";
import { summarize, type SetupView, type SetupViewStatus, type SetupViewStep } from "./setup-checklist.model";

/** Where a step is done, from the server's stable `target` key. */
export const TARGETS: Record<string, { href: string; cta: string }> = {
  "connections.shopify": { href: "/app/integrations", cta: "Open Connections" },
  "settings.shipping": { href: "/app/settings?tab=shipping", cta: "Open shipping cost" },
  "settings.payment-fees": { href: "/app/settings?tab=costs", cta: "Open payment fees" },
  "settings.costs": { href: "/app/settings?tab=costs", cta: "Open product costs" },
  brain: { href: "/app/settings?tab=brain", cta: "Open Business Brain" },
  "connections.ads": { href: "/app/integrations", cta: "Open Connections" },
  "connections.courier": { href: "/app/integrations#bosta", cta: "Open Bosta" },
  "connections.ai": { href: "/app/integrations?tab=ai", cta: "Open AI clients" },
};
const FALLBACK = { href: "/app/integrations", cta: "Open Connections" };
const STATUS: Record<SetupStep["status"], SetupViewStatus> = { DONE: "done", TODO: "todo", WAITING: "waiting", SKIPPED: "skipped" };

export const progressText = (p: SetupStep["progress"]) => (p && p.total > 0 ? `${p.have} of ${p.total}` : undefined);

/** The server's text is shown as it is: a waiting step says why it cannot be judged yet, never 0 and never done. */
export function stepView(s: SetupStep, canChange: boolean): SetupViewStep {
  const t = TARGETS[s.target] ?? FALLBACK;
  const detail = s.reason ? `${s.description} ${s.reason}` : s.description;
  return { id: s.id, title: s.title, detail, status: STATUS[s.status], href: t.href, cta: t.cta, optional: !s.required, progressText: progressText(s.progress), canSkip: canChange && s.skippable && (s.status === "TODO" || s.status === "WAITING" || s.status === "SKIPPED") };
}

export function setupView(r: SetupResponse, canChange: boolean): SetupView & { serverComplete: boolean } {
  const steps = r.steps.map((s) => stepView(s, canChange));
  return { steps, ...summarize(steps), serverComplete: r.complete };
}

export const SKIP_FORBIDDEN = "Only owners and admins can skip a step.";
export const NOT_SKIPPABLE = "This step cannot be skipped.";
