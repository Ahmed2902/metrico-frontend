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
  | "developer"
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

// The sidebar is organized by merchant jobs rather than backend modules. Existing routes stay
// addressable for bookmarks/deep links, but related surfaces are presented as one workspace.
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
      { label: "Sessions", href: "/app/behavior/sessions" },
      { label: "Attribution", href: "/app/attribution" },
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
      { label: "Groups", href: "/app/ads/groups" },
      { label: "Ads", href: "/app/ads/ads" },
      { label: "Creatives / Assets", href: "/app/ads/creatives" },
      { label: "Product × Ads", href: "/app/intelligence/product-ads" },
      { label: "Mappings", href: "/app/mappings" },
    ],
  },
  {
    label: "Intelligence",
    href: "/app/intelligence",
    icon: "spark",
    children: [
      { label: "Decisions", href: "/app/intelligence" },
      { label: "Opportunities", href: "/app/intelligence/opportunities" },
      { label: "Risks", href: "/app/intelligence/risks" },
      { label: "Ask Stride", href: "/app/insights" },
    ],
  },
];

// Kept for AppSidebar compatibility while the route tree is incrementally collapsed. New product
// areas should become children of the five merchant workspaces above rather than new sidebar groups.
export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Connections", href: "/app/integrations", icon: "integrations" },
  { label: "Developer", href: "/app/developer/mcp", icon: "developer" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

// Secondary/deep-link routes remain discoverable through workspace tabs and contextual links.
export const supportNav: NavItem[] = [
  { label: "Customers", href: "/app/customers", icon: "customers" },
  { label: "Orders", href: "/app/orders", icon: "orders" },
  { label: "Locations", href: "/app/locations", icon: "locations" },
  { label: "Historical reports", href: "/app/reports", icon: "reports" },
  { label: "Activity", href: "/app/activity", icon: "activity" },
  { label: "Data quality", href: "/app/settings/data-quality", icon: "quality" },
];

export function allNavItems() {
  return [
    ...primaryNav,
    ...navGroups.flatMap((group) => group.items),
    ...utilityNav,
    ...supportNav,
  ];
}
