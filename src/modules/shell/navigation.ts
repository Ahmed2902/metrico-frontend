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

// The primary navigation is intentionally job-oriented. Secondary resources such as orders,
// customers, collections, inventory, sessions, and attribution still exist as contextual routes,
// but they no longer compete for permanent sidebar attention.
export const primaryNav: NavItem[] = [
  { label: "Home", href: "/app/overview", icon: "overview" },
  { label: "Decisions", href: "/app/intelligence", icon: "spark" },
  { label: "Advertising", href: "/app/ads", icon: "ads" },
  { label: "Products", href: "/app/products", icon: "products" },
  { label: "Mappings", href: "/app/mappings", icon: "matrix" },
  { label: "Storefront", href: "/app/behavior", icon: "analytics" },
];

export const navGroups: NavGroup[] = [];

export const utilityNav: NavItem[] = [
  { label: "Integrations", href: "/app/integrations", icon: "integrations" },
  { label: "Settings", href: "/app/settings", icon: "settings" },
];

// These routes remain available from contextual links and detail screens. They are intentionally
// absent from the primary sidebar so Stride presents the merchant's jobs instead of its data model.
export const supportNav: NavItem[] = [
  { label: "Collections", href: "/app/collections", icon: "collections" },
  { label: "Inventory", href: "/app/inventory", icon: "inventory" },
  { label: "Customers", href: "/app/customers", icon: "customers" },
  { label: "Orders", href: "/app/orders", icon: "orders" },
  { label: "Locations", href: "/app/locations", icon: "locations" },
  { label: "Reports", href: "/app/reports", icon: "reports" },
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
