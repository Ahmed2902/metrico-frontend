"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";

type AdvertisingNavItem = {
  label: string;
  href: string;
  aliases?: readonly string[];
};

const items: readonly AdvertisingNavItem[] = [
  { label: "Overview", href: "/app/ads" },
  { label: "Campaigns", href: "/app/ads/campaigns" },
  { label: "Groups", href: "/app/ads/groups", aliases: ["/app/ads/ad-sets"] },
  { label: "Ads", href: "/app/ads/ads" },
  { label: "Creatives / Assets", href: "/app/ads/creatives" },
  { label: "Product × Ads", href: "/app/intelligence/product-ads" },
];

function matchesPath(pathname: string, item: AdvertisingNavItem) {
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return item.aliases?.some((alias) => pathname === alias || pathname.startsWith(`${alias}/`)) ?? false;
}

export function AdvertisingNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const activeHref = items
    .filter((item) => matchesPath(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? "/app/ads";

  const preservedParams = new URLSearchParams();
  const providerParam = searchParams.get("provider");
  const accountId = searchParams.get("accountId");
  const currency = searchParams.get("currency");
  if (providerParam) preservedParams.set("provider", providerParam);
  if (accountId) preservedParams.set("accountId", accountId);
  if (currency) preservedParams.set("currency", currency);
  const preservedQuery = preservedParams.toString();

  return (
    <>
      <nav className="analytics-subnav" aria-label="Advertising views">
        {items.map((item) => {
          const href = preservedQuery ? `${item.href}?${preservedQuery}` : item.href;
          return (
            <Link key={item.href} className={activeHref === item.href ? "active" : ""} href={href}>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <AdvertisingProviderScope provider={provider} />
    </>
  );
}
