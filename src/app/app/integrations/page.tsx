export default function IntegrationsPage() {
  return (
    <>
      <div className="page-head"><div><span className="page-eyebrow">SYSTEM · DATA SOURCES</span><h1>Integrations</h1><p>Connection health, sync coverage, permissions, and the data available to the intelligence layer.</p></div></div>
      <section className="integration-grid">
        <article className="integration-card">
          <div className="integration-card-head"><div><h2>Shopify</h2><p>Catalog, inventory, orders, refunds, and locations.</p></div><span className="connection-state ok">● CONNECTED</span></div>
          <div className="integration-stats"><div><span>PRODUCTS</span><strong>24</strong></div><div><span>VARIANTS</span><strong>67</strong></div><div><span>ORDERS</span><strong>1,284</strong></div><div><span>LOCATIONS</span><strong>2</strong></div></div>
          <div className="detail-note">Last sync 4 minutes ago · webhook ingestion healthy · reconciliation scheduled daily.</div>
        </article>
        <article className="integration-card">
          <div className="integration-card-head"><div><h2>Meta</h2><p>Ad accounts, campaigns, creatives, Insights, and product mappings.</p></div><span className="connection-state">NOT CONNECTED</span></div>
          <div className="empty-state"><strong>Connect Meta after Shopify validation</strong><p>We will first confirm that catalog, inventory, order, refund, and webhook data are correct. Then this card becomes the Meta onboarding flow.</p><button className="table-button" type="button">Meta setup coming next</button></div>
        </article>
      </section>
    </>
  );
}
