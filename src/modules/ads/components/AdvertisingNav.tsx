"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "Overview", href: "/app/ads" },
  { label: "Campaigns", href: "/app/ads/campaigns" },
  { label: "Ad Sets", href: "/app/ads/ad-sets" },
  { label: "Ads", href: "/app/ads/ads" },
  { label: "Creatives", href: "/app/ads/creatives" },
  { label: "Mapping", href: "/app/ads/mappings" },
] as const;

export function AdvertisingNav() {
  const pathname = usePathname();
  const exact = items.find((item) => pathname === item.href);
  const activeHref = exact?.href ?? items
    .filter((item) => item.href !== "/app/ads" && pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? "/app/ads";

  return (
    <nav className="analytics-subnav" aria-label="Advertising views">
      {items.map((item) => (
        <Link key={item.href} className={activeHref === item.href ? "active" : ""} href={item.href}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
