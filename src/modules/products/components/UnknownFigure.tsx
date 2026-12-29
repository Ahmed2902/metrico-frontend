import { UnknownValue } from "@/shared/design-system";
import Link from "next/link";
import { breakEvenWhy, fixedByCost, reasonText } from "../unknown-reason";

/** Break-even that is not known: the reason is the tooltip, and a rebuild is said in place like the figures beside it. */
export const UnknownBreakEven = ({ reason }: { reason: string | null }) => <UnknownFigure reason={reason === "RECALCULATING" ? reason : null} fallback={breakEvenWhy(reason)} note={false} />;

/** A figure that is not known, with its reason in sight. `note` off: the reason is already next to another figure of the same row, so it is only the tooltip. `fallback` is for a server that sends no reason. */
export function UnknownFigure({ reason, lines, fallback, note = true, addCost = false }: { reason?: string | null; lines?: number | null; fallback?: string; note?: boolean; addCost?: boolean }) {
  const text = reasonText(reason, lines) ?? fallback, again = reason === "RECALCULATING";
  return (
    <span>
      <span className="mx-unknown" data-value-state="unknown" data-reason={reason ?? undefined} title={text}>{again ? "Being recalculated" : <UnknownValue />}</span>
      {addCost && (fixedByCost(reason) || !reasonText(reason)) ? <> <Link className="mx-card-link" href="/app/settings?tab=costs">Add cost</Link></> : null}
      {note && reason === "UNREADABLE_LINES" ? <span className="mx-note" style={{ display: "block" }}>{lines ? `${lines.toLocaleString("en-US")} order ${lines === 1 ? "line" : "lines"} not readable` : "Some order lines not readable"}</span> : null}
    </span>
  );
}
