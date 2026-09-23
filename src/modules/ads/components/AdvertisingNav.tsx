"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const items = [
  { label: "Overview", href: "/app/ads" },
  { label: "Campaigns", href: "/app/ads/campaigns" },
  { label: "Groups", href: "/app/ads/groups", aliases: ["/app/ads/ad-sets"] },
  { label: "Ads", href: "/app/ads/ads" },
  { label: "Creatives / Assets", href: "/app/ads/creatives" },
  { label: "Product × Ads", href: "/app/intelligence/product-ads", preserveProvider: false },
] as const;

export function AdvertisingNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const provider = searchParams.get("provider");
  const exact = items.find((item) => pathname === item.href || ("aliases" in item && item.aliases?.includes(pathname as never)));
  const activeHref = exact?.href ?? items
    .filter((item) => item.href !== "/app/ads" && (pathname.startsWith(`${item.href}/`) || ("aliases" in item && item.aliases?.some((alias) => pathname.startsWith(`${alias}/`)))))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? "/app/ads";

  return (
    <nav className="analytics-subnav" aria-label="Advertising views">
      {items.map((item) => {
        const preserveProvider = !("preserveProvider" in item) || item.preserveProvider !== false;
        const href = provider && preserveProvider ? `${item.href}?provider=${encodeURIComponent(provider)}` : item.href;
        return (
          <Link key={item.href} className={activeHref === item.href ? "active" : ""} href={href}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
