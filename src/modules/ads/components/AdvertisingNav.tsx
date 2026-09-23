"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

type AdvertisingNavItem = {
  label: string;
  href: string;
  aliases?: readonly string[];
  preserveProvider?: boolean;
};

const items: readonly AdvertisingNavItem[] = [
  { label: "Overview", href: "/app/ads" },
  { label: "Campaigns", href: "/app/ads/campaigns" },
  { label: "Groups", href: "/app/ads/groups", aliases: ["/app/ads/ad-sets"] },
  { label: "Ads", href: "/app/ads/ads" },
  { label: "Creatives / Assets", href: "/app/ads/creatives" },
  { label: "Product × Ads", href: "/app/intelligence/product-ads", preserveProvider: false },
];

function matchesPath(pathname: string, item: AdvertisingNavItem) {
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return item.aliases?.some((alias) => pathname === alias || pathname.startsWith(`${alias}/`)) ?? false;
}

export function AdvertisingNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const provider = searchParams.get("provider");
  const activeHref = items
    .filter((item) => matchesPath(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? "/app/ads";

  return (
    <nav className="analytics-subnav" aria-label="Advertising views">
      {items.map((item) => {
        const href = provider && item.preserveProvider !== false
          ? `${item.href}?provider=${encodeURIComponent(provider)}`
          : item.href;
        return (
          <Link key={item.href} className={activeHref === item.href ? "active" : ""} href={href}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
