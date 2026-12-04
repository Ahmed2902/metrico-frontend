"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { carryFilters, pathReadsFilters } from "@/shared/filters/shared-filters";
import { AREAS, areaForPath, type Area, type AreaChild } from "../route-map";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";
import { ShellIcon } from "./ShellIcon";

export function AppSidebar({
  open = false,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = areaForPath(pathname);
  const financeRead = useStoreFlag("canonical-finance-read");
  const href = (target: string) => (pathReadsFilters(target) ? carryFilters(target, searchParams) : target);
  const visibleChildren = (area: Area): AreaChild[] =>
    (area.children ?? []).filter((child) => !child.flag || financeRead);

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

      <nav className="mx-nav" aria-label="Application navigation">
        <div className="mx-nav-list">
          {AREAS.map((area) => {
            const isActive = active.id === area.id;
            const children = visibleChildren(area);
            return (
              <div key={area.id} className="mx-nav-group">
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
                        aria-current={pathname === child.href || pathname.startsWith(`${child.href}/`) ? "page" : undefined}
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
