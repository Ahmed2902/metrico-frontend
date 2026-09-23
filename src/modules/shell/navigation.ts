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

// Keep the primary list focused on the jobs a merchant uses to understand what happened
// and what needs action. Commerce and paid-media execution live in their own groups below.
export const primaryNav: NavItem[] = [
  { label: "Home", href: "/app/overview", icon: "overview" },
  { label: "Decisions", href: "/app/intelligence", icon: "spark" },
  { label: "Insights", href: "/app/insights", icon: "spark", meta: "NEW" },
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
    ],
  },
];

export const navGroups: NavGroup[] = [
  {
    label: "Commerce",
    items: [
      { label: "Products", href: "/app/products", icon: "products" },
      { label: "Collections", href: "/app/collections", icon: "collections" },
      { label: "Inventory", href: "/app/inventory", icon: "inventory" },
      {
        label: "Storefront",
        href: "/app/behavior",
        icon: "analytics",
        children: [
          { label: "Overview", href: "/app/behavior" },
          { label: "Sessions", href: "/app/behavior/sessions" },
          { label: "Attribution", href: "/app/attribution" },
        ],
      },
    ],
  },
  {
    label: "Advertising",
    items: [
      {
        label: "Advertising",
        href: "/app/ads",
        icon: "ads",
        children: [
          { label: "Overview", href: "/app/ads" },
          { label: "Campaigns", href: "/app/ads/campaigns" },
          { label: "Groups", href: "/app/ads/groups" },
          { label: "Ads", href: "/app/ads/ads" },
          { label: "Creatives / Assets", href: "/app/ads/creatives" },
        ],
      },
      { label: "Product × Ads", href: "/app/intelligence/product-ads", icon: "matrix" },
      { label: "Mappings", href: "/app/mappings", icon: "matrix" },
    ],
  },
];

export const utilityNav: NavItem[] = [
  { label: "Integrations", href: "/app/integrations", icon: "integrations" },
  { label: "Data quality", href: "/app/settings/data-quality", icon: "quality" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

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
