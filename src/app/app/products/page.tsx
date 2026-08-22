import Link from "next/link";
import { products } from "@/modules/application/app-data";

export default function ProductsPage() {
  return (
    <>
      <div className="page-head">
        <div><span className="page-eyebrow">CATALOG · SHOPIFY</span><h1>Products</h1><p>Product and variant health with inventory, velocity, revenue, and future ad context in one place.</p></div>
        <div className="page-actions"><button type="button">Active products</button><button className="primary" type="button">Sync catalog</button></div>
      </div>
      <div className="toolbar"><input aria-label="Search products" placeholder="Search product, variant or SKU" /><select aria-label="Status filter"><option>All statuses</option><option>Active</option><option>Draft</option><option>Archived</option></select></div>
      <section className="panel" style={{ overflowX: "auto" }}>
        <table className="data-table">
          <thead><tr><th>Product / variant</th><th>Inventory</th><th>Velocity</th><th>Cover</th><th>30d revenue</th><th>Locations</th><th>Current signal</th><th /></tr></thead>
          <tbody>{products.map((product) => <tr key={product.id}>
            <td><div className="product-name"><strong>{product.title}</strong><small>{product.variant} · {product.sku}</small></div></td><td>{product.inventory}</td><td>{product.velocity}/day</td><td>{product.coverDays} days</td><td>{product.revenue30d}</td><td>{product.locations}</td><td><span className={`status-pill status-${product.decision.toLowerCase()}`}>{product.decision}</span></td><td><Link className="table-button" href={`/app/products/${product.id}`}>Open product ↗</Link></td>
          </tr>)}</tbody>
        </table>
      </section>
    </>
  );
}
