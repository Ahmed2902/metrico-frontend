import type { ReactNode } from "react";
import { RESTRICTED_TEXT, RESTRICTED_WHY } from "@/shared/lib/money-access";

/** A value the viewer's role may not see, inline in a table cell or tile. It reads as text and carries the reason. */
export function RestrictedValue() {
  return <span className="mx-restricted" data-restricted="true" title={RESTRICTED_WHY}>{RESTRICTED_TEXT}</span>;
}

/** A whole block (card, chart, tab) the viewer's role may not see, with what it holds and why. */
export function RestrictedState({ title, what, action }: { title: string; what?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-restricted-state" role="status" data-restricted="true" data-testid="restricted-state">
      <strong>{title}</strong>
      <span data-testid="restricted-text">{RESTRICTED_TEXT}</span>
      {what ? <p className="mx-note" style={{ margin: 0 }}>{what}</p> : null}
      <p className="mx-note" style={{ margin: 0 }}>{RESTRICTED_WHY}</p>
      {action}
    </div>
  );
}
