import Link from "next/link";
import { InventoryScreen } from "@/modules/inventory/components/InventoryScreen";

export default function InventoryPage() {
  return (
    <div className="grid gap-5">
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
