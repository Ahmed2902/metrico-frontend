"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { launchFeatures } from "@/shared/config/features";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { MerchantAction, TrackingNavigation } from "@/modules/integrations/components/TrackingWorkspace";
import styles from "@/modules/integrations/tracking-workspace.module.css";
import { MakeConnectionPanel } from "@/modules/integrations/components/MakeConnectionPanel";
import { ConversionDeliveryPanel } from "./ConversionDeliveryPanel";

export function ReviewTestingScreen() {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  if (!launchFeatures.reviewTesting) return null;
  return <div className={`feature-page ${styles.page}`}>
    <PageHeader title="Testing" eyebrow="App review" description="Run guided setup checks and isolated test events. This temporary page is separate from live customer reporting." />
    <TrackingNavigation current="testing" />
    {!store ? <StatePanel title="Connect a Shopify store before testing." action={<Link className="primary-button" href="/app/integrations">Open Connections</Link>} />
      : !canManage ? <StatePanel title="Testing is available to store owners and admins." description="Your Events page remains available for everyday delivery information." action={<Link className="secondary-button" href="/app/events">View events</Link>} />
        : <div className={styles.section}>
          <p className={styles.notice}>Test results confirm acceptance of a test request. They do not prove real ad attribution, customer matching or platform deduplication. Test deliveries are excluded from live event totals.</p>
          <MerchantAction title="Finish setup before running a test" steps={[
            "In Connections, enable Metrico Pixel and select the ad account and pixel for each channel being reviewed.",
            "For browser pairing or cart recovery, enable Metrico browser signals under App embeds in your published Shopify theme, then click Save.",
            "Open the platform’s Events Manager and its Test Events view. Copy its test code when the test below asks for it.",
            "Use the connected development store for checkout tests. Do not enter real customer details for a synthetic test.",
          ]} after="Use the checks below to inspect storefront collection, send an explicit test, and review the platform’s result."><Link className="secondary-button" href="/app/integrations">Review connections</Link><Link className="secondary-button" href="/app/events">View live events separately</Link></MerchantAction>
          <ConversionDeliveryPanel key={store.id} view="testing" />
          <MakeConnectionPanel key={`make-test:${store.id}`} initialOpen />
        </div>}
  </div>;
}
