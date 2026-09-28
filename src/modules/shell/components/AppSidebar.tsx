"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { relativeTime } from "@/shared/lib/format";
import { primaryActiveHref, primaryNav, utilityNav, type NavItem } from "../navigation";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";
import { ShellIcon } from "./ShellIcon";

export function AppSidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { stores, store, error, selectStore } = useSession();
  const { theme } = useWorkspaceTheme();
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const pixelActive = store?.pixelInstallation?.status === "ACTIVE";
  const activeHref = primaryActiveHref(pathname);

  return (
    <aside
      id="stride-primary-navigation"
      className={`app-sidebar stride-v2-sidebar${open ? " mobile-open" : ""}`}
      aria-label="Primary workspace navigation"
    >
      <div className="stride-v2-sidebar-brand">
        <Brand href="/app/overview" tone={theme === "dark" ? "light" : "dark"} />
        <button className="stride-v2-sidebar-close" type="button" onClick={onClose} aria-label="Close navigation">
          <ShellIcon name="close" size={19} />
        </button>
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
            {primaryNav.map((item) => <NavLink key={item.href} item={item} active={activeHref === item.href} onNavigate={onClose} />)}
          </div>
        </section>

        <section className="stride-nav-group">
          <span className="stride-v2-nav-label">System</span>
          <div className="stride-v2-nav-list">
            {utilityNav.map((item) => <NavLink key={item.href} item={item} active={activeHref === item.href} onNavigate={onClose} />)}
          </div>
        </section>
      </nav>

      <div className="stride-v2-sidebar-footer" aria-label="Data health summary">
        <div className="stride-v2-health-head">
          <span>Data health</span>
          <Link href="/app/settings/data-quality" onClick={onClose}>Details</Link>
        </div>
        <HealthRow label="Shopify" active={shopifyActive} detail={shopifyActive ? relativeTime(store?.shopifyConnection?.lastSyncedAt) : "Offline"} />
        <HealthRow label="Stride Pixel" active={pixelActive} detail={pixelActive ? relativeTime(store?.pixelInstallation?.lastEventAt) : "Not active"} />
        <Link className="text-action stride-v2-health-providers" href="/app/integrations" onClick={onClose}>Advertising connections →</Link>
      </div>
    </aside>
  );
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  return (
    <Link
      className={active ? "stride-v2-nav-item active" : "stride-v2-nav-item"}
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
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
      <span><i className={active ? "stride-v2-health-dot active" : "stride-v2-health-dot"} aria-hidden="true" />{label}</span>
      <small>{detail}</small>
    </div>
  );
}
