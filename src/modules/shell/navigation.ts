import { AREAS, areaForPath, type AreaChild, type NavIconName } from "./route-map";

export type { NavIconName } from "./route-map";

export type NavChild = AreaChild;

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconName;
  meta?: string;
  children?: NavChild[];
};

export type NavGroup = { label: string; items: NavItem[] };

/** The eleven areas, in order: Home, Advisor, Ads, Tracking, Products, Customers, Money, Orders, Reports, Connections, Settings. */
export const primaryNav: NavItem[] = AREAS.map(({ label, href, icon, children }) => ({ label, href, icon, children }));
export const navGroups: NavGroup[] = [];

export function primaryActiveHref(pathname: string) {
  return areaForPath(pathname).href;
}

export function childActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function activePrimaryNavItem(pathname: string) {
  const activeHref = primaryActiveHref(pathname);
  return primaryNav.find((item) => item.href === activeHref) ?? null;
}

export function allNavItems() {
  return primaryNav;
}
