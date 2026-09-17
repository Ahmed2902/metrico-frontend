"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { relativeTime } from "@/shared/lib/format";
import { primaryNav, utilityNav, type NavItem } from "../navigation";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";

export function AppSidebar() {
  const pathname = usePathname();
  const { stores, store, selectStore } = useSession();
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
              {stores.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <small>{store.myshopifyDomain}</small>
          </>
        ) : (
          <Link href="/app/integrations">Connect Shopify →</Link>
        )}
      </div>

      <nav className="stride-v2-nav" aria-label="Application navigation">
        <span className="stride-v2-nav-label">Workspace</span>
        <div className="stride-v2-nav-list">
          {primaryNav.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              pathname={pathname}
              active={activeHref === item.href}
            />
          ))}
        </div>

        <span className="stride-v2-nav-label stride-v2-nav-label-system">System</span>
        <div className="stride-v2-nav-list">
          {utilityNav.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} active={activeHref === item.href} />
          ))}
        </div>
      </nav>

      <div className="stride-v2-sidebar-footer">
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

function NavLink({ item, active, pathname }: { item: NavItem; active: boolean; pathname: string }) {
  return (
    <div className={active && item.children?.length ? "stride-v2-nav-group active" : "stride-v2-nav-group"}>
      <Link className={active ? "stride-v2-nav-item active" : "stride-v2-nav-item"} href={item.href}>
        <NavIcon name={item.icon} />
        <span>{item.label}</span>
        {item.meta ? <small>{item.meta}</small> : null}
        {item.children?.length ? <span className="stride-v2-nav-chevron" aria-hidden="true">⌄</span> : null}
      </Link>
      {active && item.children?.length ? (
        <div className="stride-v2-nav-children">
          {item.children.map((child) => {
            const childActive = pathname === child.href || (child.href !== item.href && pathname.startsWith(`${child.href}/`));
            return (
              <Link
                className={childActive ? "stride-v2-nav-child active" : "stride-v2-nav-child"}
                href={child.href}
                key={child.href}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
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

function primaryActiveHref(pathname: string) {
  if (pathname.startsWith("/app/analytics") || pathname.startsWith("/app/reports") || pathname.startsWith("/app/customers")) return "/app/analytics";
  if (pathname === "/app/mappings" || pathname.startsWith("/app/ads/mappings")) return "/app/mappings";
  if (pathname.startsWith("/app/intelligence/product-ads")) return "/app/products";
  if (pathname.startsWith("/app/intelligence")) return "/app/intelligence";
  if (pathname.startsWith("/app/ads")) return "/app/ads";
  if (pathname.startsWith("/app/products") || pathname.startsWith("/app/collections") || pathname.startsWith("/app/inventory")) return "/app/products";
  if (pathname.startsWith("/app/behavior") || pathname.startsWith("/app/attribution")) return "/app/behavior";
  if (pathname.startsWith("/app/integrations")) return "/app/integrations";
  if (pathname.startsWith("/app/settings")) return "/app/settings";
  return "/app/overview";
}
