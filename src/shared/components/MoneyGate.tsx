"use client";

import type { ReactNode } from "react";
import { DsPageHeader, RestrictedState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";

/** True when the signed-in role may see money (revenue, costs, profit, ad spend, valuation). Viewers may not. */
export function useCanViewMoney() {
  const { store } = useSession();
  return can(store?.role, "viewMoney");
}

/** A block of money content (a card, a chart, a tab). Roles that may not see money get a plain "Not available for your role" state instead of a number or an error. */
export function MoneyGate({ title, what, children }: { title: string; what?: ReactNode; children: ReactNode }) {
  const allowed = useCanViewMoney();
  return allowed ? <>{children}</> : <RestrictedState title={title} what={what} />;
}

/** A whole screen that is about money. */
export function MoneyScreenGate({ title, description, what, children }: { title: string; description: string; what: ReactNode; children: ReactNode }) {
  const allowed = useCanViewMoney();
  if (allowed) return <>{children}</>;
  return (
    <div className="mx-page" data-testid="money-restricted-screen">
      <DsPageHeader title={title} description={description} />
      <RestrictedState title={title} what={what} />
    </div>
  );
}
