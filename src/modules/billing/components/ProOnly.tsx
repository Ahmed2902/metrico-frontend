"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBillingAccess, type Entitlement } from "../BillingAccess";
import { useCanViewMoney } from "@/shared/components/MoneyGate";

/* A part of a page that only some plans include (ad-level reads, creatives, Product × Ads, cross-channel findings). It asks the plan before the page calls the server,
   so Essentials gets a plain "included in Pro" note instead of an error. While the plan is not known, or when the plan check failed, the page shows as normal and the server still
   decides. A role that cannot see money gets no upgrade pitch. */
export function ProOnly({ feature = "productAds", what, children }: { feature?: Entitlement; /** What the part is, for the note: "Ads and creatives". */ what: string; children: ReactNode }) {
  const access = useBillingAccess();
  const money = useCanViewMoney();
  if (access.entitled(feature) !== false) return <>{children}</>;
  if (!money) return null;
  return (
    <div className="mx-note mx-pro-only" role="note" data-testid="pro-only" data-feature={feature}>
      <strong>{what} are included in Pro.</strong> Essentials covers your money statement, stock, campaign-level ad decisions and storefront tracking. <Link className="mx-card-link" href="/app/billing">See plans</Link>
    </div>
  );
}
