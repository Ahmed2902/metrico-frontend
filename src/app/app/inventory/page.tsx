import Link from "next/link";
import { InventoryScreen } from "@/modules/inventory/components/InventoryScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function InventoryPage() {
  return (
    <div className="grid gap-5 [&>.feature-page>.page-header]:hidden">
      <PageHeader
        eyebrow="Products · supply context"
        title="Inventory"
        description="Use Shopify stock and observed depletion context to understand runway and constrain paid-media decisions without pretending to forecast stockouts."
      />
      <nav className="analytics-subnav" aria-label="Product workspace views">
        <Link href="/app/products">Products</Link>
        <Link href="/app/collections">Shopify collections</Link>
        <Link className="active" href="/app/inventory">Inventory</Link>
        <Link href="/app/intelligence/product-ads">Product × Ads</Link>
      </nav>
      <InventoryScreen />
    </div>
  );
}
