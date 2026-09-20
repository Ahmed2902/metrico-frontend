import Link from "next/link";
import { CollectionsScreen } from "@/modules/analytics/components/CollectionsScreen";

export default function CollectionsPage() {
  return (
    <div className="grid gap-5">
      <nav className="analytics-subnav" aria-label="Product workspace views">
        <Link href="/app/products">Products</Link>
        <Link className="active" href="/app/collections">Collections</Link>
        <Link href="/app/inventory">Inventory</Link>
        <Link href="/app/intelligence/product-ads">Product × Ads</Link>
      </nav>
      <CollectionsScreen />
    </div>
  );
}
