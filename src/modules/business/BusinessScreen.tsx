"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { DsPageHeader, EmbedPage } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDataSource } from "@/modules/demo-data/scenario";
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
function ProductsOnePage() {
  const view = useSearchParams().get("view");
  const anchor = view ? PRODUCT_SECTION_ANCHOR[view] : undefined;
  useEffect(() => {
    if (!anchor) return;
    let tries = 0;
    const t = window.setInterval(() => {
      const el = document.getElementById(anchor);
      if (el || ++tries > 25) { window.clearInterval(t); el?.scrollIntoView({ block: "start" }); }
    }, 300);
    return () => window.clearInterval(t);
  }, [anchor]);
  return <EmbedPage pin="all"><ProductsHubScreen /></EmbedPage>;
}

export function BusinessScreen() {
  const raw = useSearchParams().get("tab");
  const tab: Tab = (BUSINESS_TABS as readonly { id: string }[]).some((t) => t.id === raw) ? (raw as Tab) : "overview";
  const { store } = useSessionForHeader();
  const [source] = useDataSource(store?.id);
  const title = { overview: "Business overview", products: "Products", customers: "Customers", funnel: "Funnel analysis", delivery: "Delivery" }[tab];
  return (
    <div className="mx-page" data-testid="business-screen" data-tab={tab}>
      <PillNav base="/app/business" tabs={BUSINESS_TABS} active={tab} label="Business sections" />
      <DsPageHeader title={title} preview={source !== "live"} actions={<><ScenarioSwitch live /><DateRangeControl /></>} />
      <div data-testid={`business-${tab}`}>
        {tab === "overview" ? <EmbedPage pin={null}><HomeScreen /></EmbedPage> : null}
        {tab === "products" ? <ProductsOnePage /> : null}
        {tab === "customers" ? <EmbedPage pin={null}><CustomersScreen /></EmbedPage> : null}
        {tab === "funnel" ? <EmbedPage pin="funnel"><TrackingHubScreen /></EmbedPage> : null}
        {tab === "delivery" ? <EmbedPage pin="delivery"><OrdersHubScreen /></EmbedPage> : null}
      </div>
    </div>
  );
}
