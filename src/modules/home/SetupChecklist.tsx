"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge, Button, Card } from "@/shared/design-system";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { effectiveStatus } from "@/modules/demo-data/setup";
import type { SetupChecklistData } from "@/modules/demo-data/types";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { STATUS_BADGE, summarize, type SetupViewStep } from "./setup-checklist.model";

/** First-run setup. The demo store and the real store render through this one view: collapsible, hidden once every step is done or skipped. */
export function SetupChecklistView({ steps, onSkip, onUndo, notice, busy }: { steps: SetupViewStep[]; onSkip: (id: string) => void; onUndo: (id: string) => void; notice?: { tone: "danger" | "success"; text: string } | null; busy?: boolean }) {
  const params = useSearchParams();
  const [open, setOpen] = useLocalState<boolean>("metrico:setup-open", false);
  const progress = summarize(steps);
  if (progress.complete) return null;
  const pct = Math.round(progress.fraction * 100);
  const bodyId = "setup-checklist-body";
  const next = steps.find((st) => st.status === "todo") ?? steps.find((st) => st.status === "waiting");

  return (
    <Card
      title="Finish setting up"
      actions={<Button type="button" variant="ghost" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>{open ? "Hide checklist" : "Show checklist"}</Button>}
    >
      <div data-testid="setup-checklist">
        <p className="mx-setup-summary">
          <strong>{progress.done} of {progress.total - progress.skipped} steps done.</strong> Each step makes your numbers more accurate.
        </p>
        <div className="mx-setup-bar" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct}% complete`}>
          <span style={{ inlineSize: `${pct}%` }} />
        </div>
        {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-testid="setup-notice" style={{ margin: 0 }}>{notice.text}</p> : null}
        {!open && next ? <p className="mx-setup-next">Next: <Link className="mx-card-link" href={carryFilters(next.href, params)}>{next.title}</Link></p> : null}
        {open ? (
          <ol id={bodyId} className="mx-setup-list">
            {steps.map((step) => {
              const badge = STATUS_BADGE[step.status];
              return (
                <li key={step.id} className="mx-setup-step" data-status={step.status} data-step={step.id}>
                  <Badge tone={badge.tone}>{badge.text}</Badge>
                  <div className="mx-setup-text">
                    <strong>{step.title}{step.optional ? " (optional)" : ""}{step.progressText ? <span className="mx-note"> · {step.progressText}</span> : null}</strong>
                    <p>{step.detail}</p>
                  </div>
                  <div className="mx-setup-actions">
                    <Link className="mx-card-link" href={carryFilters(step.href, params)}>{step.cta}</Link>
                    {step.canSkip && step.status !== "skipped" ? <Button type="button" variant="ghost" disabled={busy} onClick={() => onSkip(step.id)} aria-label={`Skip: ${step.title}`}>Skip</Button> : null}
                    {step.canSkip && step.status === "skipped" ? <Button type="button" variant="ghost" disabled={busy} onClick={() => onUndo(step.id)} aria-label={`Restore: ${step.title}`}>Undo skip</Button> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : null}
      </div>
    </Card>
  );
}

/** The demo store's checklist. Skips live in the browser session. */
export function SetupChecklist() {
  const { data, scenario } = useAreaData<SetupChecklistData>("home", (c) => c.setupChecklist());
  const [skipped, setSkipped] = useLocalState<string[]>(`metrico:setup-skipped:${scenario}`, []);
  if (!data) return null;
  const steps: SetupViewStep[] = data.steps.map((s) => {
    const status = effectiveStatus(s, skipped);
    return { id: s.id, title: s.title, detail: s.detail, status, href: s.href, cta: s.cta, optional: s.optional, canSkip: s.status === "todo" };
  });
  return <SetupChecklistView steps={steps} onSkip={(id) => setSkipped((s) => [...s, id])} onUndo={(id) => setSkipped((s) => s.filter((x) => x !== id))} />;
}
