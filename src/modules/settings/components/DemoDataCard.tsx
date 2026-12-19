"use client";

import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { useSession } from "@/modules/session/SessionProvider";
import { useDemoAllowed } from "@/modules/demo-data/dev-store";

/* Demo data is chosen in the app header, next to the store name: Demo data with no courier, Demo data with a courier, or Real data. */
export function DemoDataCard() {
  const { store } = useSession();
  // Only development stores have demo data; a real store has nothing to explain here.
  if (!useDemoAllowed(store?.id)) return null;
  return (
    <ReportPanel title="Demo data">
      <div className="report-body" data-testid="demo-data-card">
        <p>Metrico shows your store&apos;s real data. To show someone the app without your numbers, use the data menu in the header and choose <strong>Demo · no courier</strong> or <strong>Demo · courier (Bosta)</strong>. Demo data is simulated, is clearly labelled Demo, and never changes or mixes with your real data. Choose <strong>Real data</strong> to come back.</p>
      </div>
    </ReportPanel>
  );
}
