"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { relativeTime } from "@/shared/lib/format";
import { navGroups, primaryNav, utilityNav, type NavItem } from "../navigation";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";

const WORKSPACE_GROUP = { label: "Workspace", items: primaryNav } as const;

export function AppSidebar() {
  const pathname = usePathname();
  const { stores, store, error, selectStore } = useSession();
  const { theme } = useWorkspaceTheme();
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const metaActive = store?.metaConnection?.status === "ACTIVE";
  const tiktokActive = store?.tiktokConnection?.status === "ACTIVE";
  const pixelActive = store?.pixelInstallation?.status === "ACTIVE";
  const activeHref = primaryActiveHref(pathname);
  const groups = [WORKSPACE_GROUP, ...navGroups];
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(groups.map((group) => [group.label, true])),
  );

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
          <small>{error ? "Store unavailable" : "No store connected"}</small>
        )}
      </div>

      <nav className="stride-v2-nav" aria-label="Application navigation">
        {groups.map((group) => {
          const active = group.items.some((item) => item.href === activeHref);
          const expanded = active || expandedGroups[group.label] !== false;
          return (
            <section className={active ? "stride-nav-group active" : "stride-nav-group"} key={group.label}>
              <button
                className="stride-v2-nav-label stride-nav-group-toggle"
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpandedGroups((current) => ({ ...current, [group.label]: !expanded }))}
              >
                <span>{group.label}</span>
                <span className="stride-nav-group-chevron" aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button>
              {expanded ? (
                <div className="stride-v2-nav-list">
                  {group.items.map((item) => {
                    const itemActive = activeHref === item.href;
                    return (
                      <div key={item.href}>
                        <NavLink item={item} active={itemActive} />
                        {itemActive && item.children?.length ? (
                          <div className="ml-9 grid gap-0.5 border-l border-[var(--v2-border)] pb-1 pl-3 pt-1">
                            {item.children.map((child) => (
                              <Link
                                className={childActive(pathname, child.href)
                                  ? "rounded-md bg-[var(--v2-surface-hover)] px-2 py-1.5 text-[12.5px] font-semibold text-[var(--v2-text)]"
                                  : "rounded-md px-2 py-1.5 text-[12.5px] font-medium text-[var(--v2-text-muted)] transition-colors hover:bg-[var(--v2-surface-hover)] hover:text-[var(--v2-text)]"}
                                href={child.href}
                                key={child.href}
                              >
                                {child.label}
                              </Link>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </section>
          );
        })}

        <span className="stride-v2-nav-label stride-v2-nav-label-system">System</span>
        <div className="stride-v2-nav-list">
          {utilityNav.map((item) => (
            <NavLink key={item.href} item={item} active={activeHref === item.href} />
          ))}
        </div>
      </nav>

      <div className="stride-v2-sidebar-footer">
        <div className="stride-v2-health-head">
          <span>Connections</span>
          <Link href="/app/integrations">Manage</Link>
        </div>
        <HealthRow label="Shopify" active={shopifyActive} detail={shopifyActive ? relativeTime(store?.shopifyConnection?.lastSyncedAt) : "Offline"} />
        <HealthRow label="Paid media" active={metaActive || tiktokActive} detail={paidMediaDetail(metaActive, tiktokActive)} />
        <HealthRow label="Pixel" active={pixelActive} detail={pixelActive ? relativeTime(store?.pixelInstallation?.lastEventAt) : "Not active"} />
      </div>
    </aside>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link className={active ? "stride-v2-nav-item active" : "stride-v2-nav-item"} href={item.href}>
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

function paidMediaDetail(meta: boolean, tiktok: boolean) {
  if (meta && tiktok) return "Meta · TikTok";
  if (meta) return "Meta";
  if (tiktok) return "TikTok";
  return "Not connected";
}

function childActive(pathname: string, href: string) {
  if (href === "/app/analytics") return pathname === href;
  if (href === "/app/ads") return pathname === href || pathname === "/app/ads/meta" || pathname === "/app/ads/tiktok";
  if (href === "/app/intelligence") return pathname === href;
  if (href === "/app/products") return pathname === href || /^\/app\/products\/[^/]+$/.test(pathname);
  if (href === "/app/behavior") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function primaryActiveHref(pathname: string) {
  if (pathname.startsWith("/app/integrations")) return "/app/integrations";
  if (pathname.startsWith("/app/developer")) return "/app/developer/mcp";
  if (pathname.startsWith("/app/settings")) return "/app/settings";

  if (pathname === "/app/mappings" || pathname.startsWith("/app/ads/mappings")) return "/app/ads";
  if (pathname.startsWith("/app/intelligence/product-ads")) return "/app/ads";
  if (pathname.startsWith("/app/ads")) return "/app/ads";

  if (pathname.startsWith("/app/insights") || pathname.startsWith("/app/intelligence")) return "/app/intelligence";

  if (
    pathname.startsWith("/app/analytics") ||
    pathname.startsWith("/app/customers") ||
    pathname.startsWith("/app/reports") ||
    pathname.startsWith("/app/behavior") ||
    pathname.startsWith("/app/attribution")
  ) return "/app/analytics";

  if (
    pathname.startsWith("/app/products") ||
    pathname.startsWith("/app/collections") ||
    pathname.startsWith("/app/inventory") ||
    pathname.startsWith("/app/orders") ||
    pathname.startsWith("/app/locations")
  ) return "/app/products";

  return "/app/overview";
}
