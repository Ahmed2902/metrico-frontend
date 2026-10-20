import { launchFeatures } from "@/shared/config/features";

export type NavIconName =
  | "overview"
  | "analytics"
  | "spark"
  | "inventory"
  | "products"
  | "customers"
  | "collections"
  | "orders"
  | "locations"
  | "ads"
  | "campaigns"
  | "creatives"
  | "matrix"
  | "reports"
  | "quality"
  | "activity"
  | "integrations"
  | "settings";

export type NavChild = {
  label: string;
  href: string;
};

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconName;
  meta?: string;
  children?: NavChild[];
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

/*
 * Navigation is organized around merchant jobs, not backend modules.
 * Existing deep routes remain valid and are surfaced as workspace views so bookmarks and
 * direct links keep working while the visible information architecture stays compact.
 */
export const primaryNav: NavItem[] = [
  { label: "Home", href: "/app/overview", icon: "overview" },
  {
    label: "Commerce",
    href: "/app/products",
    icon: "products",
    children: [
      { label: "Products", href: "/app/products" },
      { label: "Collections", href: "/app/collections" },
      { label: "Inventory", href: "/app/inventory" },
      { label: "Availability & runway", href: "/app/inventory/availability" },
      { label: "Orders", href: "/app/orders" },
      { label: "Locations", href: "/app/locations" },
    ],
  },
  {
    label: "Analytics",
    href: "/app/analytics",
    icon: "analytics",
    children: [
      { label: "Performance", href: "/app/analytics" },
      { label: "Products", href: "/app/analytics/products" },
      { label: "Acquisition", href: "/app/analytics/acquisition" },
      { label: "Inventory", href: "/app/analytics/inventory" },
      { label: "Sales changes", href: "/app/analytics/sales" },
      { label: "Product health", href: "/app/analytics/merchandising" },
      { label: "Refunds", href: "/app/analytics/refunds" },
      { label: "Discounts", href: "/app/analytics/discounts" },
    ],
  },
  {
    label: "Pixels",
    href: "/app/behavior",
    icon: "activity",
    children: [
      { label: "Overview", href: "/app/behavior" },
      { label: "Sessions", href: "/app/behavior/sessions" },
      { label: "Attribution", href: "/app/attribution" },
    ],
  },
  {
    label: "Marketing",
    href: "/app/ads",
    icon: "ads",
    children: [
      { label: "Overview", href: "/app/ads" },
      { label: "Campaigns", href: "/app/ads/campaigns" },
      { label: "Groups", href: "/app/ads/groups" },
      { label: "Ads", href: "/app/ads/ads" },
      { label: "Creatives / assets", href: "/app/ads/creatives" },
      { label: "Product × Ads", href: "/app/intelligence/product-ads" },
      { label: "Mappings", href: "/app/mappings" },
    ],
  },
  {
    label: "Intelligence",
    href: "/app/intelligence",
    icon: "spark",
    children: [
      { label: "Findings", href: "/app/intelligence" },
      { label: "Business brief", href: "/app/insights" },
      { label: "Commerce findings", href: "/app/intelligence/commerce" },
      { label: "Bought together", href: "/app/intelligence/baskets" },
      { label: "Weekly briefs", href: "/app/reports/briefs" },
    ],
  },
];

/* Kept for the sidebar API; major workspaces now live in the single primary group. */
export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Plan & billing", href: "/app/billing", icon: "settings" },
  { label: "Connections", href: "/app/integrations", icon: "integrations" },
  { label: "Events", href: "/app/events", icon: "activity" },
  ...(launchFeatures.reviewTesting ? [{ label: "Testing", href: "/app/testing", icon: "quality" as const }] : []),
  { label: "Developer", href: "/app/developer/mcp", icon: "settings" },
  { label: "Data quality", href: "/app/settings/data-quality", icon: "quality" },
  { label: "Commerce coverage", href: "/app/settings/data-quality/commerce", icon: "quality" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

/* Legacy routes remain reachable through consolidated workspace views and direct URLs. */
export const supportNav: NavItem[] = [
  { label: "Customers", href: "/app/customers", icon: "customers" },
  { label: "Orders", href: "/app/orders", icon: "orders" },
  { label: "Locations", href: "/app/locations", icon: "locations" },
  { label: "Historical report", href: "/app/reports", icon: "reports" },
  { label: "Activity", href: "/app/activity", icon: "activity" },
];

export function childActive(pathname: string, href: string) {
  if (href === "/app/analytics") return pathname === href;
  if (href === "/app/ads") return pathname === href || pathname === "/app/ads/meta" || pathname === "/app/ads/tiktok";
  if (href === "/app/ads/groups") {
    return pathname === href || pathname.startsWith(`${href}/`) || pathname === "/app/ads/ad-sets" || pathname.startsWith("/app/ads/ad-sets/");
  }
  if (href === "/app/inventory") return pathname === href;
  if (href === "/app/intelligence") return pathname === href;
  if (href === "/app/products") return pathname === href || /^\/app\/products\/[^/]+$/.test(pathname);
  if (href === "/app/behavior") return pathname === href;
  if (href === "/app/behavior/sessions") return pathname === href || pathname.startsWith(`${href}/`);
  if (href === "/app/attribution") return pathname === href || pathname.startsWith(`${href}/`);
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function primaryActiveHref(pathname: string) {
  if (pathname.startsWith("/app/billing")) return "/app/billing";
  if (pathname.startsWith("/app/developer")) return "/app/developer/mcp";
  if (pathname.startsWith("/app/events")) return "/app/events";
  if (pathname.startsWith("/app/testing")) return "/app/testing";
  if (pathname.startsWith("/app/integrations")) return "/app/integrations";
  if (pathname.startsWith("/app/settings/data-quality")) return "/app/settings/data-quality";
  if (pathname.startsWith("/app/settings")) return "/app/settings";

  if (pathname.startsWith("/app/reports/briefs")) return "/app/intelligence";
  if (pathname.startsWith("/app/insights") || pathname.startsWith("/app/intelligence") && !pathname.startsWith("/app/intelligence/product-ads")) {
    return "/app/intelligence";
  }

  if (
    pathname.startsWith("/app/ads") ||
    pathname === "/app/mappings" ||
    pathname.startsWith("/app/ads/mappings") ||
    pathname.startsWith("/app/intelligence/product-ads")
  ) return "/app/ads";

  if (pathname.startsWith("/app/behavior") || pathname.startsWith("/app/attribution")) {
    return "/app/behavior";
  }

  if (
    pathname.startsWith("/app/analytics") ||
    pathname.startsWith("/app/customers") ||
    pathname.startsWith("/app/reports")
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

export function activePrimaryNavItem(pathname: string) {
  const activeHref = primaryActiveHref(pathname);
  return primaryNav.find((item) => item.href === activeHref) ?? null;
}

export function allNavItems() {
  return [
    ...primaryNav,
    ...navGroups.flatMap((group) => group.items),
    ...utilityNav,
    ...supportNav,
  ];
}
