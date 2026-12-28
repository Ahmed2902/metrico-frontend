"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect } from "react";
import { DsPageHeader, ResetEmbed } from "@/shared/design-system";
import { useDemoShown } from "@/shared/design-system/demo-shown";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { NoStore } from "@/shared/components/NoStore";
import { LiveInventory } from "./LiveInventory";
import { BuyingPlan } from "./BuyingPlan";
import { LiveProductAds } from "./LiveProductAds";
import { ProOnly } from "@/modules/billing/components/ProOnly";
import { LiveProductPerformance } from "./LiveProductPerformance";
import { PriceChanges } from "./PriceChanges";
import { useSession } from "@/modules/session/SessionProvider";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";

/** The old product views. They are sections of one page now; a link that still names one scrolls to it. */
export const PRODUCT_SECTION_ANCHOR: Record<string, string> = { performance: "products-performance", ads: "products-ads", "buying-plan": "products-buying-plan", inventory: "products-inventory", "price-changes": "products-price-changes", recommendations: "products-performance" };

export function ProductsHubScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { store } = useSession();
  const { timeZone } = useSharedFilters();
  const demo = useDemoShown();
  const productId = params.get("productId");
  const link = (href: string) => carryFilters(href, params);
  // A product has its own page; an older link that still carries a productId goes there too.
  const openProduct = (id: string) => router.push(link(`/app/business/products/${encodeURIComponent(id)}`));
  useEffect(() => { if (store?.id && productId) router.replace(link(`/app/business/products/${encodeURIComponent(productId)}`)); }, [store?.id, productId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!store) return <NoStore title="Products" testId="products-screen" />;
  return (
    <div className="mx-page" data-testid="products-screen">
      <DsPageHeader title="Products" description="Performance, inventory and mapped ad spend for each product." actions={<ScenarioSwitch live />} />
      <ResetEmbed>
      {/* Real data: one page. The stock numbers on top, the product table in the middle, the rest of the stock detail, and ad spend at the bottom. */}
      <LiveInventory
        key={store.id} storeId={store.id} role={store.role} timeZone={timeZone}
        middle={<Fragment key="middle"><section id="products-performance" aria-label="Product performance"><MoneyGate title="Product performance" what="Revenue, units, profit and return rate for each product, and what happened after each price change."><div className="mx-stack"><LiveProductPerformance key={store.id} storeId={store.id} currency={store.currencyCode} onOpen={openProduct} /><PriceChanges key={`prices:${store.id}`} storeId={store.id} onOpen={openProduct} /></div></MoneyGate></section><BuyingPlan demo={demo} storeId={store.id} role={store.role} timeZone={timeZone} /></Fragment>}
        after={<section id="products-ads" aria-label="Ad spend by product" className="mx-stack"><h2 className="mx-section-title" style={{ margin: 0 }}>Ad spend by product</h2><MoneyGate title="Ad spend by product" what="Ad spend, revenue and contribution for each product, from the ads mapped to it."><ProOnly what="Product × Ads"><LiveProductAds key={store.id} storeId={store.id} currency={store.currencyCode} /></ProOnly></MoneyGate></section>}
      />
      </ResetEmbed>
    </div>
  );
}
