import Link from "next/link";
import { activity, products } from "@/modules/application/app-data";

const riskProducts = products.slice(0, 3);

export default function OverviewPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">OVERVIEW · SHOPIFY DATA</span>
          <h1>3 products need your attention.</h1>
          <p>Inventory and commerce health now; paid-demand context appears here once Meta is connected.</p>
        </div>
        <div className="page-actions"><button type="button">Last 30 days</button><Link className="primary" href="/app/integrations">Data health</Link></div>
      </div>

      <section className="metric-grid">
        <div className="metric"><span className="metric-label">Inventory risks</span><strong>3</strong><small>2 below 10 days cover</small></div>
        <div className="metric"><span className="metric-label">Units available</span><strong>570</strong><small>across current demo variants</small></div>
        <div className="metric"><span className="metric-label">Incoming units</span><strong>60</strong><small>Shopify inventory state</small></div>
        <div className="metric"><span className="metric-label">30d revenue</span><strong>EGP 118k</strong><small>normalized order data</small></div>
      </section>

      <div className="panel-grid">
        <section className="panel">
          <div className="panel-head"><div><small>PRIORITIZED BY COVER</small><strong>Inventory watchlist</strong></div><Link className="table-button" href="/app/inventory">View inventory →</Link></div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead><tr><th>Decision</th><th>Product</th><th>Available</th><th>Velocity</th><th>Cover</th><th>30d revenue</th><th /></tr></thead>
              <tbody>{riskProducts.map((product) => (
                <tr key={product.id}>
                  <td><span className={`status-pill status-${product.decision.toLowerCase()}`}>{product.decision}</span></td>
                  <td><div className="product-name"><strong>{product.title}</strong><small>{product.variant} · {product.sku}</small></div></td>
                  <td>{product.inventory}</td><td>{product.velocity}/day</td><td>{product.coverDays} days</td><td>{product.revenue30d}</td>
                  <td><Link className="table-button" href={`/app/products/${product.id}`}>Open ↗</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>

        <aside className="panel">
          <div className="panel-head"><div><small>SHOPIFY EVENTS</small><strong>What changed</strong></div><span className="table-meta">LIVE</span></div>
          <div className="activity-list">{activity.map((item) => <div className="activity-item" key={`${item.time}-${item.title}`}><time>{item.time}</time><span className="activity-node" /><p><strong>{item.title}</strong><small>{item.detail}</small></p></div>)}</div>
        </aside>
      </div>
    </>
  );
}
