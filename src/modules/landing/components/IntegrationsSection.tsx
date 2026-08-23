const integrations = [
  {
    mark: "S",
    name: "Shopify",
    type: "Commerce",
    status: "AVAILABLE",
    tone: "live",
    copy: "The operating source for products, variants, inventory, locations, orders, refunds, and sales history.",
    items: ["Catalog", "Inventory", "Orders", "Refunds", "Locations", "Demand history"],
  },
  {
    mark: "M",
    name: "Meta Ads",
    type: "Paid acquisition",
    status: "BETA",
    tone: "beta",
    copy: "Campaign hierarchy, account configuration, ads, insights, catalog context, and product mapping feed the paid-demand layer.",
    items: ["Campaigns", "Ad sets", "Ads", "Insights", "Catalogs", "Product mapping"],
  },
  {
    mark: "T",
    name: "TikTok Ads",
    type: "Paid acquisition",
    status: "COMING NEXT",
    tone: "soon",
    copy: "TikTok joins the same multi-platform advertising model as its production provider pipeline comes online.",
    items: ["Campaigns", "Ad groups", "Ads", "Spend", "Conversions", "Creatives"],
  },
] as const;

export function IntegrationsSection() {
  return (
    <section id="integrations" className="nl-integrations" data-track-view="integrations_view">
      <div className="container-landing">
        <header className="nl-section-head nl-section-head-dark">
          <p className="landing-kicker"><i /> Integrations</p>
          <h2>Connect the systems already running your store.</h2>
          <p>Northstar does not replace Shopify or your ad platforms. It gives the data from those systems a shared decision context.</p>
        </header>
        <div className="nl-integration-grid">
          {integrations.map((integration) => (
            <article key={integration.name} className={`nl-integration-card is-${integration.tone}`}>
              <div className="nl-integration-head">
                <span className="nl-integration-mark">{integration.mark}</span>
                <div><small>{integration.type}</small><strong>{integration.name}</strong></div>
                <b>{integration.status}</b>
              </div>
              <p>{integration.copy}</p>
              <div>{integration.items.map((item) => <span key={item}>{item}</span>)}</div>
            </article>
          ))}
        </div>
        <p className="nl-integration-note">Provider labels reflect product rollout, not just database support. TikTok stays marked as coming next until its full OAuth, sync, insights, mapping, and merchant-facing workflow are production-ready.</p>
      </div>
    </section>
  );
}
