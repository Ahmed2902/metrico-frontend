"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { relativeTime } from "@/shared/lib/format";
import { primaryActiveHref, primaryNav, utilityNav, type NavItem } from "../navigation";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";

export function AppSidebar() {
  const pathname = usePathname();
  const { stores, store, error, selectStore } = useSession();
  const { theme } = useWorkspaceTheme();
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const metaActive = store?.metaConnection?.status === "ACTIVE";
  const pixelActive = store?.pixelInstallation?.status === "ACTIVE";
  const activeHref = primaryActiveHref(pathname);

  return (
    <aside className="app-sidebar stride-v2-sidebar">
      <div className="stride-v2-sidebar-brand">
        <Brand href="/app/overview" tone={theme === "dark" ? "light" : "dark"} />
      </div>

      <div className="stride-v2-store-switcher">
        <span>Store</span>
        {store ? (
          <>
            <select
              aria-label="Selected store"
              value={store.id}
              onChange={(event) => selectStore(event.target.value)}
            >
              {stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <small title={store.myshopifyDomain}>{store.myshopifyDomain}</small>
          </>
        ) : <small>{error ? "Store unavailable" : "No store connected"}</small>}
      </div>

      <nav className="stride-v2-nav" aria-label="Application navigation">
        <section className="stride-nav-group">
          <span className="stride-v2-nav-label">Workspace</span>
          <div className="stride-v2-nav-list">
            {primaryNav.map((item) => <NavLink key={item.href} item={item} active={activeHref === item.href} />)}
          </div>
        </section>

        <section className="stride-nav-group">
          <span className="stride-v2-nav-label">System</span>
          <div className="stride-v2-nav-list">
            {utilityNav.map((item) => <NavLink key={item.href} item={item} active={activeHref === item.href} />)}
          </div>
        </section>
      </nav>

      <div className="stride-v2-sidebar-footer" aria-label="Data health summary">
        <div className="stride-v2-health-head">
          <span>Data health</span>
          <Link href="/app/settings/data-quality">Details</Link>
        </div>
        <HealthRow label="Shopify" active={shopifyActive} detail={shopifyActive ? relativeTime(store?.shopifyConnection?.lastSyncedAt) : "Offline"} />
        <HealthRow label="Meta" active={metaActive} detail={metaActive ? "Connected" : "Not connected"} />
        <HealthRow label="Pixel" active={pixelActive} detail={pixelActive ? relativeTime(store?.pixelInstallation?.lastEventAt) : "Not active"} />
      </div>
    </aside>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      className={active ? "stride-v2-nav-item active" : "stride-v2-nav-item"}
      href={item.href}
      aria-current={active ? "page" : undefined}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
      {item.meta ? <small>{item.meta}</small> : null}
    </Link>
  );
}

function HealthRow({ label, active, detail }: { label: string; active: boolean; detail: string }) {
  return (
    <div className="stride-v2-health-row">
      <span><i className={active ? "stride-v2-health-dot active" : "stride-v2-health-dot"} />{label}</span>
      <small>{detail}</small>
    </div>
  );
}
