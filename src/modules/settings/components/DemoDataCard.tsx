"use client";

import { useRouter } from "next/navigation";
import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";

/* Metrico shows the store's real data. Demo data is for demos only: simulated stores that never touch real data. It lives here, away from the main screens. */
export function DemoDataCard() {
  const { store } = useSession();
  const router = useRouter();
  const [source, setSource] = useDataSource(store?.id);
  if (!store) return null;
  return (
    <ReportPanel title="Demo data">
      <div className="report-body" data-testid="demo-data-card">
        <p>Metrico shows your store&apos;s real data. Demo data is simulated and only for showing the app to someone. It never changes or mixes with your real data.</p>
        {source === "demo" ? (
          <>
            <p><strong>Demo data is on for this browser session.</strong> Every screen that has a demo shows simulated numbers.</p>
            <button className="secondary-button" type="button" onClick={() => setSource("live")}>Back to real data</button>
          </>
        ) : (
          <button className="secondary-button" type="button" onClick={() => { setSource("demo"); router.push("/app"); }}>Show demo data</button>
        )}
      </div>
    </ReportPanel>
  );
}
