import Link from "next/link";
import { ProductAdsScreen } from "@/modules/analytics/components/ProductAdsScreen";

export default function ProductAdsPage() {
  return (
    <div className="grid gap-5">
      <nav className="analytics-subnav" aria-label="Product workspace views">
        <Link href="/app/products">Products</Link>
        <Link href="/app/collections">Collections</Link>
        <Link href="/app/inventory">Inventory</Link>
        <Link className="active" href="/app/intelligence/product-ads">Product × Ads</Link>
        <Link href="/app/mappings">Mappings</Link>
      </nav>
      <ProductAdsScreen />
    </div>
  );
}
