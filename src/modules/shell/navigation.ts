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

// Keep the primary navigation job-oriented, but expose the most useful secondary views under the
// active job so merchants do not have to rediscover routes from contextual links on every screen.
// Child links are intentionally contextual rather than a second permanent navigation rail.
export const primaryNav: NavItem[] = [
  { label: "Home", href: "/app/overview", icon: "overview" },
  { label: "Decisions", href: "/app/intelligence", icon: "spark" },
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
      { label: "Business brief", href: "/app/reports" },
    ],
  },
  {
    label: "Advertising",
    href: "/app/ads",
    icon: "ads",
    children: [
      { label: "Overview", href: "/app/ads" },
      { label: "Campaigns", href: "/app/ads/campaigns" },
      { label: "Ad sets", href: "/app/ads/ad-sets" },
      { label: "Ads", href: "/app/ads/ads" },
      { label: "Creatives", href: "/app/ads/creatives" },
    ],
  },
  {
    label: "Products",
    href: "/app/products",
    icon: "products",
    children: [
      { label: "Catalog", href: "/app/products" },
      { label: "Product × Ads", href: "/app/intelligence/product-ads" },
      { label: "Inventory", href: "/app/inventory" },
      { label: "Collections", href: "/app/collections" },
    ],
  },
  { label: "Mappings", href: "/app/mappings", icon: "matrix" },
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
];

export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Integrations", href: "/app/integrations", icon: "integrations" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

export const supportNav: NavItem[] = [
  { label: "Collections", href: "/app/collections", icon: "collections" },
  { label: "Inventory", href: "/app/inventory", icon: "inventory" },
  { label: "Customers", href: "/app/customers", icon: "customers" },
  { label: "Orders", href: "/app/orders", icon: "orders" },
  { label: "Locations", href: "/app/locations", icon: "locations" },
  { label: "Business brief", href: "/app/reports", icon: "reports" },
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
