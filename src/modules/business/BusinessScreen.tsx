"use client";

import { useSearchParams } from "next/navigation";
import { DsPageHeader, EmbedPage } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession as useSessionForHeader } from "@/modules/session/SessionProvider";
import { HomeScreen } from "@/modules/home/HomeScreen";
import Link from "next/link";
import { ProductsHubScreen, PRODUCT_VIEWS } from "@/modules/products/components/ProductsHubScreen";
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
/** Products and the other product views (ad spend, inventory, recommendations): one strip under the Business tabs, one view at a time. */
function ProductsWithViews({ live }: { live: boolean }) {
  const params = useSearchParams();
  const views = PRODUCT_VIEWS.filter((v) => !("liveOnly" in v && v.liveOnly) || live);
  const raw = params.get("view");
  const view = views.some((v) => v.id === raw) ? (raw as string) : "performance";
  const href = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "performance") next.delete("view"); else next.set("view", id);
    next.delete("productId"); next.delete("productSource");
    return `/app/business?${next}`;
  };
  return (
    <div className="mx-stack">
      <nav className="mx-viewtabs" aria-label="Product views">
        {views.map((v) => <Link key={v.id} href={href(v.id)} aria-current={view === v.id ? "page" : undefined} data-view={v.id}>{v.label}</Link>)}
      </nav>
      <EmbedPage pin={view}><ProductsHubScreen /></EmbedPage>
    </div>
  );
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
        {tab === "products" ? <ProductsWithViews live={source === "live"} /> : null}
        {tab === "customers" ? <EmbedPage pin={null}><CustomersScreen /></EmbedPage> : null}
        {tab === "funnel" ? <EmbedPage pin="funnel"><TrackingHubScreen /></EmbedPage> : null}
        {tab === "delivery" ? <EmbedPage pin="delivery"><OrdersHubScreen /></EmbedPage> : null}
      </div>
    </div>
  );
}
