"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Card, DsPageHeader, Drawer, Tabs } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useSession } from "@/modules/session/SessionProvider";
import { NoStore } from "@/shared/components/NoStore";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { LiveOrdersSummary } from "./LiveOrdersSummary";
import { UnmatchedShipments } from "./UnmatchedShipments";
import { LiveCourierQuality } from "./LiveCourierQuality";
import { LiveLostStuck } from "./LiveLostStuck";
import { LiveDeliveryBoard } from "./LiveDeliveryBoard";
import { LiveDelivery } from "./LiveDelivery";
import { LiveReturns, LiveRightNow } from "./LiveDeliveryBoards";
import { LiveOrderPanel } from "./LiveOrderPanel";
import { LiveOrdersList } from "./LiveOrdersList";
import { LiveShipmentPanel } from "./LiveShipmentPanel";
import { OrderAttributionPanel } from "./OrderAttributionPanel";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";

const TABS = ["orders", "delivery"] as const;

export function OrdersHubScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone } = useSharedFilters();
  const { store } = useSession();
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "orders";
  const orderId = params.get("orderId");
  const shipmentId = params.get("shipmentId");
  const link = (href: string) => carryFilters(href, params);
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  if (!store) return <NoStore title="Orders" testId="orders-screen" />;
  return (
    <div className="mx-page" data-testid="orders-screen">
      <DsPageHeader title="Orders" actions={<><ScenarioSwitch live /><DateRangeControl /></>} />
      <Tabs
        active={tab}
        onChange={(id) => update({ tab: id === "orders" ? null : id, orderId: null })}
        tabs={[
          { id: "orders", label: "Orders", content: <div className="mx-stack"><LiveOrdersSummary key={`s-${store.id}`} storeId={store.id} /><LiveOrdersList key={store.id} storeId={store.id} timeZone={timeZone} onOpen={(id) => update({ orderId: id })} /></div> },
          { id: "delivery", label: "Delivery outcomes", content: <div className="mx-stack"><LiveDeliveryBoard key={`b-${store.id}`} storeId={store.id} link={link} /><LiveCourierQuality key={store.id} storeId={store.id} timeZone={timeZone} onOpenOrder={(id) => update({ orderId: id })} onOpenShipment={(id) => update({ shipmentId: id })} /><UnmatchedShipments key={`u-${store.id}`} storeId={store.id} timeZone={timeZone} onOpenShipment={(id) => update({ shipmentId: id })} /><LiveLostStuck key={`ls-${store.id}`} storeId={store.id} timeZone={timeZone} onOpenOrder={(id) => update({ orderId: id })} /><LiveRightNow key={`rn-${store.id}`} storeId={store.id} /><LiveReturns key={`rt-${store.id}`} storeId={store.id} /><LiveDelivery key={`d-${store.id}`} storeId={store.id} timeZone={timeZone} /></div> },
        ]}
      />
      <Drawer open={orderId !== null} onClose={() => update({ orderId: null })} title="Order">
        {orderId ? (
          // Everything Metrico knows about the order, then why it was attributed.
          <div className="mx-stack" data-testid="order-drawer-live">
            <p className="mx-note" style={{ margin: 0 }}>From Shopify, your costs and your courier. Anything Metrico cannot work out is Unknown with the reason, never 0.</p>
            <LiveOrderPanel key={`${store.id}:${orderId}`} storeId={store.id} orderId={orderId} timeZone={timeZone} onOpenShipment={(id) => update({ shipmentId: id })} />
            <Card title="Why was this order attributed?"><div data-testid="order-attribution-section"><OrderAttributionPanel key={`${store.id}:${orderId}`} storeId={store.id} orderId={orderId} timeZone={timeZone} /></div></Card>
          </div>
        ) : null}
      </Drawer>
      <Drawer open={shipmentId !== null} onClose={() => update({ shipmentId: null })} title="Shipment">
        {shipmentId ? <LiveShipmentPanel key={`${store.id}:${shipmentId}`} storeId={store.id} shipmentId={shipmentId} timeZone={timeZone} onOpenOrder={(id) => update({ orderId: id, shipmentId: null })} onOpenShipment={(id) => update({ shipmentId: id })} /> : null}
      </Drawer>
    </div>
  );
}
