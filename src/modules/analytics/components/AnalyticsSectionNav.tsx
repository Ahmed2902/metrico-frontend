"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";

// One navigation source for all Analytics pages. Secondary analyses are real tabs,
// not a separate menu or a second shell navigation plane.
const analyticsViews = [
  { href: "/app/analytics", label: "Performance" },
  { href: "/app/analytics/products", label: "Products" },
  { href: "/app/analytics/acquisition", label: "Acquisition" },
  { href: "/app/analytics/inventory", label: "Inventory" },
  { href: "/app/analytics/sales", label: "Sales changes" },
  { href: "/app/analytics/merchandising", label: "Product health" },
  { href: "/app/analytics/refunds", label: "Refunds" },
  { href: "/app/analytics/discounts", label: "Discounts" },
] as const;

export function AnalyticsSectionNav({ period }: { period: AnalyticsPeriodSelection }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const target = (href: string) => {
    const query = applyAnalyticsPeriodToParams(
      new URLSearchParams(searchParams.toString()),
      period,
    ).toString();
    return query ? `${href}?${query}` : href;
  };

  return (
    <nav className="analytics-tabs analytics-compact-tabs" aria-label="Analytics sections">
      {analyticsViews.map((item) => (
        <Link
          key={item.href}
          href={target(item.href)}
          aria-current={pathname === item.href ? "page" : undefined}
          className={pathname === item.href ? "active" : ""}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
