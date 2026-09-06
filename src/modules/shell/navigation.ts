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

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconName;
  meta?: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const primaryNav: NavItem[] = [
  { label: "Overview", href: "/app/overview", icon: "overview" },
];

export const navGroups: NavGroup[] = [
  {
    label: "Commerce",
    items: [
      { label: "Products", href: "/app/products", icon: "products" },
      { label: "Customers", href: "/app/customers", icon: "customers" },
      { label: "Collections", href: "/app/collections", icon: "collections" },
      { label: "Inventory", href: "/app/inventory", icon: "inventory", meta: "Optional" },
    ],
  },
  {
    label: "Advertising",
    items: [
      { label: "Overview", href: "/app/ads", icon: "ads" },
      { label: "Campaigns", href: "/app/ads/campaigns", icon: "campaigns" },
      { label: "Ad Sets", href: "/app/ads/ad-sets", icon: "analytics" },
      { label: "Ads", href: "/app/ads/ads", icon: "ads" },
      { label: "Creatives", href: "/app/ads/creatives", icon: "creatives" },
      { label: "Mapping Review", href: "/app/ads/mappings", icon: "matrix", meta: "Review" },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { label: "Feed", href: "/app/intelligence", icon: "spark" },
      { label: "Opportunities", href: "/app/intelligence/opportunities", icon: "analytics" },
      { label: "Risks", href: "/app/intelligence/risks", icon: "activity" },
      { label: "Storefront Behavior", href: "/app/behavior", icon: "analytics", meta: "Pixel" },
      { label: "Journey Attribution", href: "/app/attribution", icon: "activity", meta: "Pixel" },
      { label: "Product × Ads", href: "/app/intelligence/product-ads", icon: "matrix", meta: "Flagship" },
    ],
  },
];

export const utilityNav: NavItem[] = [
  { label: "Reports", href: "/app/reports", icon: "reports" },
  { label: "Integrations", href: "/app/integrations", icon: "integrations" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

export const supportNav: NavItem[] = [
  { label: "Orders", href: "/app/orders", icon: "orders" },
  { label: "Locations", href: "/app/locations", icon: "locations" },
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
