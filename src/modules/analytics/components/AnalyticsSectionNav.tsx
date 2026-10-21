"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";

const mainViews = [
  { href: "/app/analytics", label: "Performance" },
  { href: "/app/analytics/products", label: "Products" },
  { href: "/app/analytics/acquisition", label: "Acquisition" },
  { href: "/app/analytics/inventory", label: "Inventory" },
] as const;

const moreViews = [
  { href: "/app/analytics/sales", label: "Sales changes" },
  { href: "/app/analytics/merchandising", label: "Product health" },
  { href: "/app/analytics/refunds", label: "Refunds" },
  { href: "/app/analytics/discounts", label: "Discounts" },
] as const;

/** The same compact analytics navigation on every analysis route. */
export function AnalyticsSectionNav({ period }: { period: AnalyticsPeriodSelection }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedMore = moreViews.find((item) => item.href === pathname)?.href ?? "";

  function target(href: string) {
    const query = applyAnalyticsPeriodToParams(
      new URLSearchParams(searchParams.toString()),
      period,
    ).toString();
    return query ? `${href}?${query}` : href;
  }

  return (
    <nav className="analytics-tabs analytics-compact-tabs" aria-label="Analytics sections">
      {mainViews.map((item) => (
        <Link
          key={item.href}
          href={target(item.href)}
          aria-current={pathname === item.href ? "page" : undefined}
          className={pathname === item.href ? "active" : ""}
        >
          {item.label}
        </Link>
      ))}
      <label className={selectedMore ? "analytics-more active" : "analytics-more"}>
        <span className="sr-only">More analytics views</span>
        <select
          aria-label="More analytics views"
          value={selectedMore}
          onChange={(event) => { if (event.target.value) router.push(target(event.target.value)); }}
        >
          <option value="">More analysis</option>
          {moreViews.map((item) => <option value={item.href} key={item.href}>{item.label}</option>)}
        </select>
      </label>
    </nav>
  );
}
