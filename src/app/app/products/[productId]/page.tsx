import Link from "next/link";
import { notFound } from "next/navigation";
import { products } from "@/modules/application/app-data";

export default async function ProductDetailPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const product = products.find((item) => item.id === productId);
  if (!product) notFound();

  return (
    <>
      <div className="page-head">
        <div><span className="page-eyebrow">PRODUCT · {product.sku}</span><h1>{product.title}</h1><p>{product.variant} · Shopify product and variant operating view.</p></div>
        <div className="page-actions"><Link href="/app/products">← Products</Link><button className="primary" type="button">Refresh product</button></div>
      </div>

      <section className="metric-grid">
        <div className="metric"><span className="metric-label">Available</span><strong>{product.inventory}</strong><small>{product.onHand} on hand</small></div>
        <div className="metric"><span className="metric-label">Sales velocity</span><strong>{product.velocity}/d</strong><small>rolling observed demand</small></div>
        <div className="metric"><span className="metric-label">Stock cover</span><strong>{product.coverDays}d</strong><small>at current velocity</small></div>
        <div className="metric"><span className="metric-label">30d revenue</span><strong>{product.revenue30d}</strong><small>Shopify orders</small></div>
      </section>

      <div className="product-detail-grid">
        <section className="detail-card"><h2>Inventory outlook</h2><div className="detail-kpis"><div><span>INCOMING</span><strong>{product.incoming}</strong></div><div><span>COMMITTED</span><strong>{product.committed}</strong></div><div><span>LOCATIONS</span><strong>{product.locations}</strong></div></div><div className="mini-chart" aria-label="Placeholder inventory history visualization" /><div className="detail-note">This chart is deliberately driven by inventory snapshots later. It should show observed history first, then the forecast as a visually separate segment.</div></section>
        <section className="detail-card"><h2>Demand context</h2><div className="detail-kpis"><div><span>7D VELOCITY</span><strong>{product.velocity}</strong></div><div><span>DECISION</span><strong>{product.decision}</strong></div><div><span>META</span><strong>—</strong></div></div><div className="empty-state" style={{ marginTop: 18 }}><strong>Meta context not connected yet</strong><p>Once Meta is connected, this surface will show linked campaigns/ads, mapping precision, spend, ROAS, and paid-demand pressure beside Shopify demand.</p><Link className="table-button" href="/app/integrations">Connect Meta later →</Link></div></section>
      </div>
    </>
  );
}
