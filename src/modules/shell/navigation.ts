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

// V3 keeps the merchant's recurring jobs visible. Deep analytical routes stay contextual children,
// but Collections and Inventory are first-class because merchants repeatedly move between product,
// supply and paid-media decisions.
export const primaryNav: NavItem[] = [
  {
    label: "Home",
    href: "/app/overview",
    icon: "overview",
    children: [
      { label: "Overview", href: "/app/overview" },
      { label: "Performance", href: "/app/analytics" },
      { label: "Acquisition", href: "/app/analytics/acquisition" },
      { label: "Customers", href: "/app/customers" },
    ],
  },
  { label: "Decisions", href: "/app/intelligence", icon: "spark" },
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
      { label: "Product mappings", href: "/app/mappings" },
    ],
  },
  {
    label: "Products",
    href: "/app/products",
    icon: "products",
    children: [
      { label: "Catalog", href: "/app/products" },
      { label: "Product × Ads", href: "/app/intelligence/product-ads" },
      { label: "Product analytics", href: "/app/analytics/products" },
    ],
  },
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
];

export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Integrations", href: "/app/integrations", icon: "integrations" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

export const supportNav: NavItem[] = [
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
