/* One view model for the Home setup checklist. The demo store and the real store both build it and hand it to the same component. */

export type SetupViewStatus = "done" | "todo" | "skipped" | "waiting";
export type SetupViewStep = {
  id: string; title: string; detail: string; status: SetupViewStatus; href: string; cta: string;
  optional?: boolean;
  /** "1 of 2" for a step with something to count; never a percentage of nothing. */
  progressText?: string;
  /** Whether this step can be skipped (or a skip undone) right now. */
  canSkip: boolean;
};

export type SetupView = {
  steps: SetupViewStep[];
  done: number; skipped: number; total: number; fraction: number; complete: boolean;
};

/** Steps skipped do not count against progress. A step that is waiting is not done. */
export function summarize(steps: SetupViewStep[]): Omit<SetupView, "steps"> {
  const done = steps.filter((s) => s.status === "done").length;
  const skipped = steps.filter((s) => s.status === "skipped").length;
  const counted = steps.length - skipped;
  const open = steps.filter((s) => s.status === "todo" || s.status === "waiting").length;
  return { done, skipped, total: steps.length, fraction: counted === 0 ? 1 : done / counted, complete: open === 0 };
}

export const STATUS_BADGE: Record<SetupViewStatus, { text: string; tone: "success" | "neutral" | "warning" | "info" }> = {
  done: { text: "Done", tone: "success" }, skipped: { text: "Skipped", tone: "neutral" }, todo: { text: "To do", tone: "warning" }, waiting: { text: "Waiting", tone: "info" },
};
