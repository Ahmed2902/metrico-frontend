import Link from "next/link";
import { ProductAdsScreen } from "@/modules/analytics/components/ProductAdsScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function ProductAdsPage() {
  return (
    <div className="grid gap-5 [&>.feature-page>.page-header]:hidden">
      <PageHeader
        eyebrow="Products · paid exposure"
        title="Product × Ads"
        description="Connect Shopify product economics to exact or merchant-confirmed Meta exposure while keeping shared and ambiguous spend explicit."
        actions={<Link className="secondary-button" href="/app/mappings">Review mappings</Link>}
      />
      <nav className="analytics-subnav" aria-label="Product workspace views">
        <Link href="/app/products">Products</Link>
        <Link href="/app/collections">Shopify collections</Link>
        <Link href="/app/inventory">Inventory</Link>
        <Link className="active" href="/app/intelligence/product-ads">Product × Ads</Link>
      </nav>
      <ProductAdsScreen />
    </div>
  );
}
