import Link from "next/link";
import { CollectionsScreen } from "@/modules/analytics/components/CollectionsScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function CollectionsPage() {
  return (
    <div className="grid gap-5 [&>.feature-page>.page-header]:hidden">
      <PageHeader
        eyebrow="Products · Shopify-owned catalog"
        title="Shopify Collections"
        description="Analyze the collections already owned by Shopify and connect paid exposure to them. Collection creation and editing stay in Shopify."
      />
      <nav className="analytics-subnav" aria-label="Product workspace views">
        <Link href="/app/products">Products</Link>
        <Link className="active" href="/app/collections">Shopify collections</Link>
        <Link href="/app/inventory">Inventory</Link>
        <Link href="/app/intelligence/product-ads">Product × Ads</Link>
      </nav>
      <CollectionsScreen />
    </div>
  );
}
