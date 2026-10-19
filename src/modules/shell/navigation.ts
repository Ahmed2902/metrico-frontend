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
    label: "Findings",
    href: "/app/intelligence",
    icon: "spark",
    children: [
      { label: "Needs attention", href: "/app/intelligence" },
      { label: "Bought together", href: "/app/intelligence/opportunities" },
    ],
  },
  {
    label: "Products",
    href: "/app/products",
    icon: "products",
    children: [
      { label: "Products", href: "/app/products" },
      { label: "Collections", href: "/app/collections" },
      { label: "Orders", href: "/app/orders" },
    ],
  },
  { label: "Inventory", href: "/app/inventory", icon: "inventory" },
  ...(launchFeatures.makeMeta
    ? [
        {
          label: "Meta Ads",
          href: "/app/ads",
          icon: "ads" as const,
          children: [
            { label: "Overview", href: "/app/ads" },
            { label: "Campaigns", href: "/app/ads/campaigns" },
            { label: "Ad sets", href: "/app/ads/ad-sets" },
            { label: "Ads", href: "/app/ads/ads" },
            { label: "CAPI events", href: "/app/events" },
          ],
        },
      ]
    : []),
  {
    label: "Analytics",
    href: "/app/analytics",
    icon: "analytics",
    children: [
      { label: "Sales changes", href: "/app/analytics" },
      { label: "Refunds", href: "/app/analytics/refunds" },
      { label: "Discounts", href: "/app/analytics/discounts" },
    ],
  },
  {
    label: "Storefront",
    href: "/app/behavior",
    icon: "activity",
    children: [
      { label: "Funnel", href: "/app/behavior" },
      { label: "Sessions", href: "/app/behavior/sessions" },
      { label: "Sources & paths", href: "/app/attribution" },
    ],
  },
  { label: "Weekly briefs", href: "/app/reports", icon: "reports" },
];

/* Kept for the sidebar API; major workspaces now live in the single primary group. */
export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Plan & billing", href: "/app/billing", icon: "settings" },
  { label: "Connections", href: "/app/integrations", icon: "integrations" },
  ...(launchFeatures.makeMeta || launchFeatures.reviewTesting
    ? [
        {
          label: "Meta testing",
          href: "/app/testing",
          icon: "quality" as const,
        },
      ]
    : []),
  { label: "Developer", href: "/app/developer/mcp", icon: "settings" },
  {
    label: "Data quality",
    href: "/app/settings/data-quality",
    icon: "quality",
  },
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
  if (href === "/app/ads")
    return (
      pathname === href ||
      pathname === "/app/ads/meta" ||
      pathname === "/app/ads/tiktok"
    );
  if (href === "/app/ads/groups") {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`) ||
      pathname === "/app/ads/ad-sets" ||
      pathname.startsWith("/app/ads/ad-sets/")
    );
  }
  if (href === "/app/products")
    return pathname === href || /^\/app\/products\/[^/]+$/.test(pathname);
  if (href === "/app/behavior") return pathname === href;
  if (href === "/app/behavior/sessions")
    return pathname === href || pathname.startsWith(`${href}/`);
  if (href === "/app/attribution")
    return pathname === href || pathname.startsWith(`${href}/`);
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function primaryActiveHref(pathname: string) {
  if (
    pathname.startsWith("/app/ads") ||
    pathname === "/app/events" ||
    pathname === "/app/testing"
  )
    return "/app/ads";
  if (
    pathname.startsWith("/app/intelligence") ||
    pathname.startsWith("/app/recommendations")
  )
    return "/app/intelligence";
  if (
    pathname.startsWith("/app/reports") ||
    pathname.startsWith("/app/insights")
  )
    return "/app/reports";
  if (pathname.startsWith("/app/inventory")) return "/app/inventory";
  if (
    pathname.startsWith("/app/products") ||
    pathname.startsWith("/app/collections") ||
    pathname.startsWith("/app/orders") ||
    pathname.startsWith("/app/locations")
  )
    return "/app/products";
  if (pathname.startsWith("/app/analytics")) return "/app/analytics";
  if (
    pathname.startsWith("/app/behavior") ||
    pathname.startsWith("/app/attribution")
  )
    return "/app/behavior";
  return pathname === "/app" ? "/app/overview" : pathname;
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
