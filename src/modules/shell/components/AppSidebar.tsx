"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useStoreFlags } from "@/shared/hooks/useStoreFlag";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { carryFilters, pathReadsFilters } from "@/shared/filters/shared-filters";
import { AREAS, areaForPath, type Area, type AreaChild } from "../route-map";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";
import { SearchButton } from "./SearchButton";
import { ShellIcon } from "./ShellIcon";
import { SidebarStore } from "./SidebarStore";
import { useCompactShell } from "./useCompactShell";

export function AppSidebar({
  open = false,
  onClose,
  onOpenSearch,
}: {
  open?: boolean;
  onClose?: () => void;
  onOpenSearch?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = areaForPath(pathname);
  const flagOn = useStoreFlags();
  const { store } = useSession();
  // Search lives here on a wide screen, and in the top bar when this is a drawer.
  const compact = useCompactShell();
  const [dataSource] = useDataSource(store?.id);
  // An old link to a tab that is switched off opens the area's first one, so that is the one to mark.
  const switchedOff = (area: Area) => (area.children ?? []).some((c) => c.flag && !flagOn(c.flag) && new URLSearchParams(c.href.split("?")[1]).get("tab") === (searchParams.get("tab") ?? ""));
  const href = (target: string) => (pathReadsFilters(target) ? carryFilters(target, searchParams) : target);
  const visibleChildren = (area: Area): AreaChild[] =>
    (area.children ?? []).filter((child) => (!child.flag || flagOn(child.flag)) && (!child.liveOnly || dataSource === "live"));

  return (
    <aside
      id="stride-primary-navigation"
      className={`app-sidebar stride-v2-sidebar mx-sidebar${open ? " mobile-open" : ""}`}
      aria-label="Primary workspace navigation"
      role={open ? "dialog" : undefined}
      aria-modal={open ? true : undefined}
    >
      <div className="stride-v2-sidebar-brand">
        <Brand href={href("/app/overview")} tone="light" />
        <button className="stride-v2-sidebar-close" type="button" onClick={onClose} aria-label="Close navigation">
          <ShellIcon name="close" size={19} />
        </button>
      </div>

      <SidebarStore />
      {compact || !onOpenSearch ? null : <SearchButton onOpen={onOpenSearch} />}

      <nav className="mx-nav" aria-label="Application navigation">
        <div className="mx-nav-list">
          {AREAS.map((area) => {
            const isActive = active.id === area.id;
            const children = visibleChildren(area);
            return (
              <div key={area.id} className="mx-nav-group" data-area-group={area.id}>
                <Link
                  className={`mx-nav-item${isActive ? " active" : ""}`}
                  href={href(area.href)}
                  aria-current={isActive && pathname.split("?")[0] === area.href ? "page" : undefined}
                  data-area={area.id}
                  onClick={onClose}
                >
                  <NavIcon name={area.icon} />
                  <span>{area.label}</span>
                </Link>
                {isActive && children.length > 1 ? (
                  <nav className="mx-nav-children" aria-label={`${area.label} views`}>
                    {children.map((child) => (
                      <Link
                        key={child.href}
                        href={href(child.href)}
                        aria-current={childIsCurrent(child.href, pathname, switchedOff(area) ? new URLSearchParams() : searchParams) ? "page" : undefined}
                        onClick={onClose}
                      >
                        {child.label}
                      </Link>
                    ))}
                  </nav>
                ) : null}
              </div>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}

/** A child link is current when its path matches and, if it names a tab, the URL's tab matches. */
function childIsCurrent(childHref: string, pathname: string, params: { get(name: string): string | null }) {
  const [path, query = ""] = childHref.split("?");
  const tab = new URLSearchParams(query).get("tab");
  // A product's own page belongs to Business > Products.
  if (pathname.startsWith("/app/business/products/")) return path === "/app/business" && tab === "products";
  if (tab) return pathname === path && params.get("tab") === tab;
  const hasSiblingTabs = path === "/app/business" || path === "/app/finance" || path === "/app/ads" || path === "/app/products" || path === "/app/money" || path === "/app/orders" || path === "/app/reports" || path === "/app/integrations" || path === "/app/settings" || path === "/app/tracking";
  if (hasSiblingTabs) return pathname === path && !params.get("tab");
  return pathname === path || pathname.startsWith(`${path}/`);
}
