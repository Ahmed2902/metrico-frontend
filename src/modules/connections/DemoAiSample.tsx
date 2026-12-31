"use client";

import { getMoneyStatement } from "@/modules/business-performance/money-statement.api";
import { MONEY_QUESTION, moneySummaryAnswer } from "@/modules/demo-data/mcp-sample";
import { RestrictedValue } from "@/shared/design-system";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { useApiResource } from "@/shared/hooks/useApiResource";

/** One question a connected assistant asked and its answer, from the demo store's own money statement for the days the other pages open on. */
export function DemoAiSample({ storeId, client }: { storeId: string; client: string }) {
  const { filters } = useSharedFilters();
  const money = useCanViewMoney();
  const res = useApiResource(money ? `demo-ai-sample:${storeId}:${filters.from}:${filters.to}` : null, () => getMoneyStatement(storeId, { from: filters.from, to: filters.to, groupBy: "day" }));
  return (
    <figure className="mx-ai-sample" data-testid="ai-sample" aria-label={`A question ${client} asked, shown with sample data`}>
      <figcaption className="mx-note">Last question · read-only tool <code>{MONEY_QUESTION.tool}</code></figcaption>
      <p style={{ margin: 0 }}><strong>“{MONEY_QUESTION.question}”</strong></p>
      {!money ? <p className="mx-note" style={{ margin: 0 }}><RestrictedValue /></p>
        : res.data ? <pre className="mx-code" tabIndex={0} aria-label="Answer, sample data">{moneySummaryAnswer(res.data).join("\n")}</pre>
        : <p className="mx-note" role="status" style={{ margin: 0 }}>{res.error ? "The answer could not be loaded." : "Loading the answer…"}</p>}
    </figure>
  );
}
