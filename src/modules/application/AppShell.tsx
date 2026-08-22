import Link from "next/link";

const sections = [
  { label: "Overview", href: "/app/overview" },
  { label: "Recommendations", href: "/app/recommendations" },
  { label: "Inventory", href: "/app/inventory" },
  { label: "Products", href: "/app/products" },
  { label: "Ads", href: "/app/ads" },
  { label: "Activity", href: "/app/activity" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="control-shell">
      <aside className="control-sidebar">
        <Link className="control-brand" href="/">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </Link>

        <div className="store-switcher">
          <span>STORE</span>
          <strong>Alpha Store</strong>
          <small>alpha-store.myshopify.com</small>
        </div>

        <span className="control-nav-label">INTELLIGENCE</span>
        <nav className="control-nav" aria-label="Application navigation">
          {sections.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>

        <span className="control-nav-label control-nav-label-bottom">SYSTEM</span>
        <nav className="control-nav">
          <Link href="/app/integrations">Integrations</Link>
          <Link href="/app/settings">Settings</Link>
        </nav>

        <div className="control-sidebar-status">
          <span><i className="dot dot-ok" /> Shopify connected</span>
          <span><i className="dot" /> Meta not connected</span>
          <small>Last Shopify sync · 4 min ago</small>
        </div>
      </aside>

      <div className="control-workspace">
        <header className="control-topbar">
          <div>
            <span className="control-kicker">COMMERCE INTELLIGENCE</span>
            <strong>Alpha Store</strong>
          </div>
          <div className="control-topbar-actions">
            <span className="data-freshness"><i className="dot dot-ok" /> Shopify live</span>
            <button type="button">Sync data</button>
            <span className="avatar">AA</span>
          </div>
        </header>
        <main className="control-content">{children}</main>
      </div>
    </div>
  );
}
