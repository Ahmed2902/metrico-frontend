"use client";

import { EmbedPage } from "@/shared/design-system";
import { NoStore } from "@/shared/components/NoStore";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveTrackingScreen } from "./LiveTrackingScreen";

export const TRACKING_TABS = [{ id: "delivery", label: "Event delivery" }, { id: "funnel", label: "Storefront funnel" }, { id: "attribution", label: "Attribution" }] as const;

export function TrackingHubScreen() {
  const { store } = useSession();
  return store ? <LiveTrackingScreen key={store.id} storeId={store.id} /> : <NoStore title="Tracking" testId="tracking-screen" />;
}

/** Inside another page the sections are that page's own tabs, so only the chosen one is drawn. */
export function TabsHost({ embedded, tab, children }: { embedded: boolean; tab: string; children: React.ReactNode }) {
  return embedded ? <>{children}</> : <EmbedPage pin={tab}>{children}</EmbedPage>;
}
