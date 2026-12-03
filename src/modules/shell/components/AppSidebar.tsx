"use client";

import Link from "next/link";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import { usePathname, useSearchParams } from "next/navigation";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import {
  businessPerformanceNav,
  primaryActiveHref,
  primaryNav,
  utilityNav,
  type NavItem,
} from "../navigation";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";
import { ShellIcon } from "./ShellIcon";

const SCOPED_NAV_KEYS = [
  "provider",
  "accountId",
  "currency",
  "from",
  "to",
  "days",
  "period",
] as const;

export function AppSidebar({
  open = false,
  onClose,
}: {
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const access = useBillingAccess();
  const searchParams = useSearchParams();
  const { theme } = useWorkspaceTheme();
  const activeHref = primaryActiveHref(pathname);
  const financeRead = useStoreFlag("canonical-finance-read");
  const workspaceNav = financeRead ? [primaryNav[0]!, businessPerformanceNav, ...primaryNav.slice(1)] : primaryNav;

  return (
    <aside
      id="stride-primary-navigation"
      className={`app-sidebar stride-v2-sidebar${open ? " mobile-open" : ""}`}
      aria-label="Primary workspace navigation"
      role={open ? "dialog" : undefined}
      aria-modal={open ? true : undefined}
    >
      <div className="stride-v2-sidebar-brand">
        <Brand
          href={scopedWorkspaceHref("/app/overview", searchParams)}
          tone={theme === "dark" ? "light" : "dark"}
        />
        <button
          className="stride-v2-sidebar-close"
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <ShellIcon name="close" size={19} />
        </button>
      </div>

      <nav className="stride-v2-nav" aria-label="Application navigation">
        <section className="stride-nav-group">
          <span className="stride-v2-nav-label">Workspace</span>
          <div className="stride-v2-nav-list">
            {workspaceNav.filter((item) => !item.href.startsWith("/app/ads") || access.advertising).map((item) => (
              <div key={item.href} className="merchant-sidebar-group">
                <NavLink
                  item={item}
                  href={scopedWorkspaceHref(item.href, searchParams)}
                  active={activeHref === item.href}
                  onNavigate={onClose}
                />
                {activeHref === item.href &&
                !pathname.startsWith("/app/events") &&
                item.children?.length ? (
                  <nav
                    className="merchant-sidebar-children"
                    aria-label={`${item.label} views`}
                  >
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={scopedWorkspaceHref(child.href, searchParams)}
                        aria-current={
                          pathname === child.href ||
                          pathname.startsWith(`${child.href}/`)
                            ? "page"
                            : undefined
                        }
                        onClick={onClose}
                      >
                        {child.label}
                      </Link>
                    ))}
                  </nav>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="stride-nav-group">
          <span className="stride-v2-nav-label">Account</span>
          <div className="stride-v2-nav-list">
            {utilityNav.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                href={scopedWorkspaceHref(item.href, searchParams)}
                active={activeHref === item.href}
                onNavigate={onClose}
              />
            ))}
          </div>
        </section>
      </nav>
    </aside>
  );
}

function NavLink({
  item,
  href,
  active,
  onNavigate,
}: {
  item: NavItem;
  href: string;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      className={active ? "stride-v2-nav-item active" : "stride-v2-nav-item"}
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
      {item.meta ? <small>{item.meta}</small> : null}
    </Link>
  );
}

function scopedWorkspaceHref(
  href: string,
  source: URLSearchParams | ReadonlyURLSearchParamsLike,
) {
  if (!supportsPaidScope(href)) return href;
  const next = new URLSearchParams();
  for (const key of SCOPED_NAV_KEYS) {
    const value = source.get(key);
    if (value) next.set(key, value);
  }
  const query = next.toString();
  return query ? `${href}?${query}` : href;
}

type ReadonlyURLSearchParamsLike = Pick<URLSearchParams, "get">;

function supportsPaidScope(href: string) {
  return (
    href.startsWith("/app/") &&
    !href.startsWith("/app/settings") &&
    !href.startsWith("/app/integrations")
  );
}

