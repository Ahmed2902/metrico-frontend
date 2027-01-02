import Link from "next/link";
import type { FixLine } from "./ReportPage";

/* Under a graph that is drawn from what is known: that it is not complete, what is missing, and where to add it. Renders nothing when nothing is missing. */
export function IncompleteNote({ items, effect, links = true, testId = "incomplete-note" }: { items: FixLine[]; /** What the gaps do to the figure, for example "So the real net profit is lower." */ effect?: string | null; links?: boolean; testId?: string }) {
  if (items.length === 0) return null;
  return (
    <div className="mx-incomplete" role="note" data-testid={testId}>
      <p><strong>This graph is not complete.</strong> It shows what is known so far.{effect ? ` ${effect}` : ""}</p>
      <p>Missing:</p>
      <ul>{items.map((i) => <li key={i.id}>{i.text} {links && i.fix ? <Link className="mx-card-link" href={i.fix.href}>{i.fix.label}</Link> : null}</li>)}</ul>
    </div>
  );
}
