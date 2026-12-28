"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DsPageHeader, EmbedPage } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { DoFirst } from "@/modules/advisor/DoFirst";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { useSession as useSessionForHeader } from "@/modules/session/SessionProvider";
import { HomeScreen } from "@/modules/home/HomeScreen";
import { ProductsHubScreen, PRODUCT_SECTION_ANCHOR } from "@/modules/products/components/ProductsHubScreen";
import { CustomersScreen } from "@/modules/customers/components/CustomersScreen";
import { TrackingHubScreen } from "@/modules/tracking/components/TrackingHubScreen";
import { OrdersHubScreen } from "@/modules/orders/components/OrdersHubScreen";
import { DateRangeControl } from "@/shared/filters/DateRangeControl";
import { PillNav } from "./PillNav";

export const BUSINESS_TABS = [
  { id: "overview", label: "Overview" },
  { id: "products", label: "Products" },
  { id: "customers", label: "Customers" },
  { id: "funnel", label: "Funnel analysis" },
  { id: "delivery", label: "Delivery" },
] as const;
type Tab = (typeof BUSINESS_TABS)[number]["id"];

/* Business (AHM Business tab): one sidebar item, five tabs, each one page holding all of its data. Every tab shows the screen that already owns that data with its own title and tab strip hidden, so nothing is rebuilt and the numbers come from the same places. */
/** Products is one page: stock numbers on top, the product table, stock detail, and ad spend at the bottom. A link that still names an old view (?view=ads, inventory, recommendations) scrolls to its section. */
const STOPS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
function ProductsOnePage() {
  const view = useSearchParams().get("view");
  const router = useRouter();
  // The buying plan moved to Finance. An older link opens it there.
  useEffect(() => { if (view === "buying-plan" || window.location.hash === "#products-buying-plan") router.replace("/app/finance?tab=expenses&view=order"); }, [view, router]);
  const anchor = view ? PRODUCT_SECTION_ANCHOR[view] : undefined;
  useEffect(() => {
    if (!anchor) return;
    // What is above the section is still loading and pushes it down, so it is lined up again each time the page grows, until the person scrolls themselves.
    let tries = 0;
    let height = 0;
    const stop = () => { window.clearInterval(t); STOPS.forEach((e) => window.removeEventListener(e, stop)); };
    const t = window.setInterval(() => {
      const el = document.getElementById(anchor);
      const now = document.documentElement.scrollHeight;
      if (el && now !== height) { height = now; el.scrollIntoView({ block: "start" }); }
      if (++tries > 25) stop();
    }, 300);
    STOPS.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return stop;
  }, [anchor]);
  return <EmbedPage pin="all"><ProductsHubScreen /></EmbedPage>;
}

export function BusinessScreen() {
  const raw = useSearchParams().get("tab");
  const tab: Tab = (BUSINESS_TABS as readonly { id: string }[]).some((t) => t.id === raw) ? (raw as Tab) : "overview";
  const { store } = useSessionForHeader();
  const [source] = useDataSource(store?.id), [scenario] = useDemoScenario(store?.id);
  const title = { overview: "Business overview", products: "Products", customers: "Customers", funnel: "Funnel analysis", delivery: "Delivery" }[tab];
  return (
    <div className="mx-page" data-testid="business-screen" data-tab={tab}>
      <PillNav base="/app/business" tabs={BUSINESS_TABS} active={tab} label="Business sections" />
      <DsPageHeader title={title} preview={source !== "live"} actions={<><ScenarioSwitch live /><DateRangeControl /></>} />
      <div data-testid={`business-${tab}`}>
        {tab === "overview" ? <EmbedPage pin={null}><HomeScreen /></EmbedPage> : null}
        {tab === "products" ? <>{store ? <DoFirst key={store.id} storeId={store.id} area="PRODUCTS" scope={`${source}|${scenario}`} /> : null}<ProductsOnePage /></> : null}
        {tab === "customers" ? <EmbedPage pin={null}><CustomersScreen /></EmbedPage> : null}
        {tab === "funnel" ? <EmbedPage pin="funnel"><TrackingHubScreen /></EmbedPage> : null}
        {tab === "delivery" ? <EmbedPage pin="delivery"><OrdersHubScreen /></EmbedPage> : null}
      </div>
    </div>
  );
}
