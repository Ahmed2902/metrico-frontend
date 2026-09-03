export type NavIconName =
  | "overview"
  | "analytics"
  | "spark"
  | "inventory"
  | "products"
  | "orders"
  | "locations"
  | "ads"
  | "activity"
  | "integrations"
  | "settings";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconName;
  meta?: string;
};

export const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Intelligence",
    items: [
      { label: "Dashboard", href: "/app/overview", icon: "overview" },
      { label: "Analytics", href: "/app/analytics", icon: "analytics" },
      { label: "Recommendations", href: "/app/recommendations", icon: "spark", meta: "Preview" },
    ],
  },
  {
    label: "Acquisition",
    items: [
      { label: "Advertising", href: "/app/ads", icon: "ads" },
      { label: "Meta Ads", href: "/app/ads/meta", icon: "ads", meta: "Monitor" },
      { label: "TikTok Ads", href: "/app/ads/tiktok", icon: "ads", meta: "Monitor" },
    ],
  },
  {
    label: "Commerce",
    items: [
      { label: "Products", href: "/app/products", icon: "products" },
      { label: "Inventory", href: "/app/inventory", icon: "inventory" },
      { label: "Orders", href: "/app/orders", icon: "orders" },
      { label: "Locations", href: "/app/locations", icon: "locations" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Activity", href: "/app/activity", icon: "activity" },
      { label: "Integrations", href: "/app/integrations", icon: "integrations" },
      { label: "Settings", href: "/app/settings", icon: "settings" },
    ],
  },
];
