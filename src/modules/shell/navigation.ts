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
  { label: "Overview", href: "/app/overview", icon: "overview" },
  {
    label: "Commerce",
    href: "/app/products",
    icon: "products",
    children: [
      { label: "Products", href: "/app/products" },
      { label: "Inventory", href: "/app/inventory" },
      { label: "Orders", href: "/app/orders" },
      { label: "Reporting", href: "/app/reports" },
    ],
  },
  {
    label: "Pixels",
    href: "/app/behavior/sessions",
    icon: "activity",
    children: [
      { label: "Sessions", href: "/app/behavior/sessions" },
      { label: "Attribution", href: "/app/attribution" },
    ],
  },
  {
    label: "Marketing",
    href: "/app/ads/campaigns",
    icon: "ads",
    children: [
      { label: "Campaigns", href: "/app/ads/campaigns" },
      { label: "Ads & destinations", href: "/app/ads/ads" },
    ],
  },
  { label: "AI Discovery", href: "/app/geo", icon: "spark" },
];
/** Shown only for stores where the `canonical-finance-read` rollout flag is on. */
export const businessPerformanceNav: NavItem = {
  label: "Business performance",
  href: "/app/business-performance",
  icon: "analytics",
};
export const navGroups: NavGroup[] = [];
export const utilityNav: NavItem[] = [
  { label: "Connections", href: "/app/integrations", icon: "integrations" },
  { label: "Testing", href: "/app/testing", icon: "activity" },
  { label: "Settings & billing", href: "/app/settings", icon: "settings" },
  { label: "AI assistants", href: "/app/developer/mcp", icon: "spark" },
];
export const supportNav: NavItem[] = [];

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
  if (href === "/app/inventory") return pathname === href;
  if (href === "/app/intelligence")
    return (
      pathname === href ||
      [
        "/app/intelligence/commerce",
        "/app/intelligence/opportunities",
        "/app/intelligence/risks",
        "/app/intelligence/advertising",
        "/app/intelligence/advertising/risks",
      ].includes(pathname)
    );
  if (href === "/app/insights")
    return pathname === href || pathname === "/app/reports/briefs";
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
  if (pathname.startsWith("/app/business-performance")) return "/app/business-performance";
  if (pathname.startsWith("/app/geo")) return "/app/geo";
  if (pathname.startsWith("/app/testing")) return "/app/testing";
  if (
    pathname.startsWith("/app/integrations") ||
    pathname.startsWith("/app/events") ||
    pathname.startsWith("/app/settings/data-quality")
  )
    return "/app/integrations";
  if (
    pathname.startsWith("/app/settings") ||
    pathname.startsWith("/app/billing") ||
    pathname.startsWith("/app/activity")
  )
    return "/app/settings";
  if (pathname.startsWith("/app/developer")) return "/app/developer/mcp";
  if (pathname.startsWith("/app/ads")) return "/app/ads/campaigns";
  if (
    pathname.startsWith("/app/behavior") ||
    pathname.startsWith("/app/attribution")
  )
    return "/app/behavior/sessions";
  if (
    [
      "/app/products",
      "/app/inventory",
      "/app/orders",
      "/app/reports",
      "/app/collections",
      "/app/customers",
      "/app/analytics",
    ].some((prefix) => pathname.startsWith(prefix))
  )
    return "/app/products";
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
