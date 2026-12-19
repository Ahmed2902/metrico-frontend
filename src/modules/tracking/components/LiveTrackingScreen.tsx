"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { DsPageHeader, HideInEmbed, Tabs, useEmbed } from "@/shared/design-system";
import { PillNav } from "@/modules/business/PillNav";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { TRACKING_TABS, TabsHost } from "./TrackingHubScreen";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { LiveEventDelivery } from "./LiveEventDelivery";
import { LiveStorefront } from "./LiveStorefront";
import { LiveFunnelBoard } from "./LiveFunnelBoard";
import { carryFilters } from "@/shared/filters/shared-filters";
import { LiveAttribution } from "./LiveAttribution";

const TABS = ["delivery", "funnel", "attribution"] as const;

/** Tracking on the store's real data: event delivery, the storefront funnel with sessions, and first-party attribution. */
export function LiveTrackingScreen({ storeId }: { storeId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone } = useSharedFilters();
  const embedded = useEmbed();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "delivery";
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return (
    <div className="mx-page" data-testid="tracking-screen">
      <HideInEmbed><PillNav base="/app/tracking" tabs={TRACKING_TABS} active={tab} label="Tracking sections" /></HideInEmbed>
      <DsPageHeader title="Tracking" actions={<><ScenarioSwitch live /><DateRangeControl /></>} />
      <TabsHost embedded={!!embedded} tab={tab}><Tabs
        active={tab}
        onChange={(id) => update({ tab: id === "delivery" ? null : id, sessionId: null })}
        tabs={[
          { id: "delivery", label: "Event delivery", content: <LiveEventDelivery storeId={storeId} timeZone={timeZone} /> },
          { id: "funnel", label: "Storefront funnel", content: <div className="mx-stack"><LiveFunnelBoard storeId={storeId} link={(href) => carryFilters(href, params)} /><LiveStorefront storeId={storeId} timeZone={timeZone} sessionId={params.get("sessionId")} onSession={(id) => update({ sessionId: id })} /></div> },
          { id: "attribution", label: "Attribution", content: <LiveAttribution storeId={storeId} /> },
        ]}
      /></TabsHost>
    </div>
  );
}
