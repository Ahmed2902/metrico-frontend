import { Button } from "@/shared/design-system";
import { addMonths, monthName } from "../expenses.model";

/** One month at a time. An arrow stops at `first` and `last` where they are known. */
export function MonthPicker({ month, current, first, last, choose }: { month: string; current: string | null; first?: string | null; last?: string | null; choose: (m: string) => void }) {
  const arrow = (to: string, mark: string, off: boolean) => <Button aria-label={`Show ${monthName(to)}`} disabled={off} onClick={() => choose(to)}><span aria-hidden="true">{mark}</span></Button>;
  return (
    <div className="mx-exp-month" role="group" aria-label="Month">
      {arrow(addMonths(month, -1), "‹", Boolean(first && month <= first))}
      <strong aria-live="polite" data-testid="expense-month">{monthName(month)}</strong>
      {arrow(addMonths(month, 1), "›", Boolean(last && month >= last))}
      {current === null || month === current ? null : <Button variant="ghost" onClick={() => choose(current)}>This month</Button>}
    </div>
  );
}
