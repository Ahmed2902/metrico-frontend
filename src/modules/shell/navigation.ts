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
 * Existing deep routes remain valid and are surfaced as tabs/children so bookmarks and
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
      { label: "Customers", href: "/app/customers" },
      { label: "Storefront", href: "/app/behavior" },
      { label: "Attribution", href: "/app/attribution" },
      { label: "Historical reports", href: "/app/reports" },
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
      { label: "Ask Stride", href: "/app/insights" },
    ],
  },
];

/* Kept for the sidebar API; major workspaces now live in the single primary group. */
export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Connections", href: "/app/integrations", icon: "integrations" },
  { label: "Developer", href: "/app/developer/mcp", icon: "settings" },
  { label: "Data quality", href: "/app/settings/data-quality", icon: "quality" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

/* Legacy routes remain reachable through consolidated workspace children and direct URLs. */
export const supportNav: NavItem[] = [
  { label: "Customers", href: "/app/customers", icon: "customers" },
  { label: "Orders", href: "/app/orders", icon: "orders" },
  { label: "Locations", href: "/app/locations", icon: "locations" },
  { label: "Historical reports", href: "/app/reports", icon: "reports" },
  { label: "Activity", href: "/app/activity", icon: "activity" },
];

export function allNavItems() {
  return [
    ...primaryNav,
    ...navGroups.flatMap((group) => group.items),
    ...utilityNav,
    ...supportNav,
  ];
}
