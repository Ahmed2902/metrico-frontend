"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge, Button, Card } from "@/shared/design-system";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { effectiveStatus, setupProgress } from "@/modules/demo-data/setup";
import type { SetupChecklistData } from "@/modules/demo-data/types";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useLocalState } from "@/shared/hooks/useLocalState";

/** First-run setup (AHM-234). Collapsible, hidden once every step is done or skipped. Skips live in the browser session. */
export function SetupChecklist() {
  const params = useSearchParams();
  const { data, scenario } = useAreaData<SetupChecklistData>("home", (c) => c.setupChecklist());
  const [skipped, setSkipped] = useLocalState<string[]>(`metrico:setup-skipped:${scenario}`, []);
  const [open, setOpen] = useLocalState<boolean>("metrico:setup-open", false);
  if (!data) return null;
  const progress = setupProgress(data.steps, skipped);
  if (progress.complete) return null;
  const pct = Math.round(progress.fraction * 100);
  const bodyId = "setup-checklist-body";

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
        {!open ? (() => {
          const next = data.steps.find((st) => effectiveStatus(st, skipped) === "todo");
          return next ? <p className="mx-setup-next">Next: <Link className="mx-card-link" href={carryFilters(next.href, params)}>{next.title}</Link></p> : null;
        })() : null}
        {open ? (
          <ol id={bodyId} className="mx-setup-list">
            {data.steps.map((step) => {
              const status = effectiveStatus(step, skipped);
              return (
                <li key={step.id} className="mx-setup-step" data-status={status} data-step={step.id}>
                  <Badge tone={status === "done" ? "success" : status === "skipped" ? "neutral" : "warning"}>{status === "done" ? "Done" : status === "skipped" ? "Skipped" : "To do"}</Badge>
                  <div className="mx-setup-text">
                    <strong>{step.title}{step.optional ? " (optional)" : ""}</strong>
                    <p>{step.detail}</p>
                  </div>
                  <div className="mx-setup-actions">
                    <Link className="mx-card-link" href={carryFilters(step.href, params)}>{step.cta}</Link>
                    {status === "todo" ? <Button type="button" variant="ghost" onClick={() => setSkipped((s) => [...s, step.id])} aria-label={`Skip: ${step.title}`}>Skip</Button> : null}
                    {status === "skipped" ? <Button type="button" variant="ghost" onClick={() => setSkipped((s) => s.filter((id) => id !== step.id))} aria-label={`Restore: ${step.title}`}>Undo skip</Button> : null}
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
