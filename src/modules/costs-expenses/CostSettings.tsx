"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EmbedPage } from "@/shared/design-system";
import { financeHref, type FinancePlace } from "@/modules/business/finance-links";
import { ExpensesScreen } from "@/modules/expenses/components/ExpensesScreen";
import { ReturnsToCheck } from "@/modules/returns/ReturnsToCheck";
import { DemoTabs } from "@/modules/settings/components/SettingsHub";
import { LiveEntries } from "@/modules/settings/components/LiveCostsTab";
import { VatQuestions } from "@/modules/vat/VatQuestions";

const PARTS: { id: NonNullable<FinancePlace["part"]>; label: string }[] = [
  { id: "costs", label: "Product costs, shipping and fees" }, { id: "all", label: "All salaries and bills" }, { id: "returns", label: "Returns to check" }, { id: "vat", label: "VAT" },
];

/* The things a merchant says once, and the lists that are not about one month. */
export function CostSettings({ storeId, demo, role, currency, timeZone, part }: { storeId: string; demo: boolean; role: string | null | undefined; currency: string; timeZone: string; part: NonNullable<FinancePlace["part"]> }) {
  const params = useSearchParams();
  const href = (id: NonNullable<FinancePlace["part"]>) => { const next = new URLSearchParams(params.toString()); next.delete("month"); return financeHref({ tab: "expenses", view: "settings", part: id }, next); };
  return (
    <div className="mx-stack" data-testid="cost-settings" data-part={part}>
      <nav aria-label="Cost settings" className="mx-costs-parts">{PARTS.map((p) => <Link key={p.id} href={href(p.id)} scroll={false} aria-current={p.id === part ? "page" : undefined}>{p.label}</Link>)}</nav>
      {part === "returns" ? <ReturnsToCheck storeId={storeId} role={role} />
        : part === "vat" ? <VatQuestions storeId={storeId} demo={demo} role={role} />
        : part === "all" ? <ExpensesScreen storeId={storeId} demo={demo} role={role} older={demo ? null : <LiveEntries storeId={storeId} role={role} currency={currency} timeZone={timeZone} />} />
        : <EmbedPage pin={null}><DemoTabs tab="costs" embedded /></EmbedPage>}
    </div>
  );
}
