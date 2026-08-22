import Link from "next/link";
import { products } from "@/modules/application/app-data";

export default function InventoryPage() {
  const available = products.reduce((sum, product) => sum + product.inventory, 0);
  const incoming = products.reduce((sum, product) => sum + product.incoming, 0);
  const committed = products.reduce((sum, product) => sum + product.committed, 0);

  return (
    <>
      <div className="page-head">
        <div><span className="page-eyebrow">SUPPLY · SHOPIFY</span><h1>Inventory</h1><p>Current sellable state across products, variants, and Shopify locations.</p></div>
        <div className="page-actions"><button type="button">All locations</button><button className="primary" type="button">Sync inventory</button></div>
      </div>
      <div className="toolbar"><input aria-label="Search inventory" placeholder="Search product, SKU or variant" /><select aria-label="Cover filter"><option>All cover ranges</option><option>Under 7 days</option><option>7–14 days</option><option>30+ days</option></select><select aria-label="Decision filter"><option>All decisions</option><option>PAUSE</option><option>REDUCE</option><option>HOLD</option><option>SCALE</option></select></div>
      <div className="inventory-summary"><span>{products.length} variants shown</span><span>{available} available</span><span>{incoming} incoming</span><span>{committed} committed</span></div>
      <section className="panel" style={{ overflowX: "auto" }}>
        <table className="data-table">
          <thead><tr><th>Product / variant</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Committed</th><th>Velocity</th><th>Cover</th><th>Locations</th><th /></tr></thead>
          <tbody>{products.map((product) => <tr key={product.id}>
            <td><div className="product-name"><strong>{product.title}</strong><small>{product.variant} · {product.sku}</small></div></td>
            <td><strong>{product.inventory}</strong></td><td>{product.onHand}</td><td>{product.incoming}</td><td>{product.committed}</td><td>{product.velocity}/day</td><td><span className={`status-pill status-${product.decision.toLowerCase()}`}>{product.coverDays} days</span></td><td>{product.locations}</td><td><Link className="table-button" href={`/app/products/${product.id}`}>Inspect ↗</Link></td>
          </tr>)}</tbody>
        </table>
      </section>
    </>
  );
}
