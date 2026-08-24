export type NavIconName =
  | "overview"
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
      { label: "Overview", href: "/app/overview", icon: "overview" },
      { label: "Recommendations", href: "/app/recommendations", icon: "spark", meta: "Soon" },
    ],
  },
  {
    label: "Shopify",
    items: [
      { label: "Inventory", href: "/app/inventory", icon: "inventory" },
      { label: "Products", href: "/app/products", icon: "products" },
      { label: "Orders", href: "/app/orders", icon: "orders" },
      { label: "Locations", href: "/app/locations", icon: "locations" },
    ],
  },
  {
    label: "Paid demand",
    items: [{ label: "Ads", href: "/app/ads", icon: "ads", meta: "Meta + TikTok" }],
  },
  {
    label: "System",
    items: [
      { label: "Activity", href: "/app/activity", icon: "activity" },
      { label: "Integrations", href: "/app/integrations", icon: "integrations" },
      { label: "Settings", href: "/app/settings", icon: "settings" },
    ],
  },
];
