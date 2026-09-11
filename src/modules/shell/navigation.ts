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
      { label: "Collections", href: "/app/collections", icon: "collections" },
      { label: "Inventory", href: "/app/inventory", icon: "inventory" },
      { label: "Customers", href: "/app/customers", icon: "customers" },
    ],
  },
  {
    label: "Paid media",
    items: [
      { label: "Advertising", href: "/app/ads", icon: "ads" },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { label: "Decision Feed", href: "/app/intelligence", icon: "spark" },
      { label: "Product × Ads", href: "/app/intelligence/product-ads", icon: "matrix" },
      { label: "Storefront Behavior", href: "/app/behavior", icon: "analytics" },
      { label: "Session Explorer", href: "/app/behavior/sessions", icon: "activity" },
      { label: "Journey Attribution", href: "/app/attribution", icon: "activity" },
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
