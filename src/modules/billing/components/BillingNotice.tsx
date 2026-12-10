"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataChoice } from "@/modules/demo-data/scenario";
import { useBillingAccess } from "../BillingAccess";
import { billingNotice } from "../billing-tab.model";

/* A line across the workspace when the subscription needs the merchant's attention: not active (declined or ended), payment due, ending, or a trial nearly over.
   Real data only, and not on the Billing page or the Billing tab in Settings, which say the same in full. Says nothing while the plan is loading or could not be read: the server still decides access. */
export function BillingNotice() {
  const { store } = useSession();
  const [choice] = useDataChoice(store?.id);
  const pathname = usePathname();
  const params = useSearchParams();
  const { billing } = useBillingAccess();
  if (!store || choice !== "real" || !billing || pathname.startsWith("/app/billing") || (pathname.startsWith("/app/settings") && params.get("tab") === "billing")) return null;
  const notice = billingNotice(billing, Date.now());
  if (!notice) return null;
  return (
    <div className={`workspace-notice ${notice.tone === "info" ? "workspace-notice-gold" : "workspace-notice-warn"}`} role="status" data-testid="billing-notice" data-tone={notice.tone}>
      <div>
        <span>Billing · {notice.label}</span>
        <strong>{notice.text}</strong>
      </div>
      <Link className="secondary-button" href="/app/settings?tab=billing">{notice.tone === "danger" ? "Choose a plan" : "Open billing"}</Link>
    </div>
  );
}
