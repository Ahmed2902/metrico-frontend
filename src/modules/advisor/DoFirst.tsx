"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useRead } from "@/modules/products/components/useRead";
import { getFindingsFeed, type FindingArea, type FindingItem } from "./advisor-feed.api";
import { SeverityIcon } from "./SeverityIcon";
import "./advisor.css";

const ALL: Record<FindingArea, string> = { ADS: "for ads", PRODUCTS: "for products", MONEY: "for money", DELIVERY: "for delivery", CUSTOMERS: "for customers", DATA_QUALITY: "for your data" };

/* The one thing to do first on a page: the Advisor's top open finding for that area, what to do in the server's words, and a way to it. Nothing is drawn while it loads, when it
   cannot be read or when nothing needs doing: the page under it does not depend on it. */
export function DoFirst({ storeId, area, scope = "" }: { storeId: string; /** Left out on Home: every area. */ area?: FindingArea; /** Changes when the demo store does. */ scope?: string }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the demo store is read by the request itself
  const load = useCallback(() => getFindingsFeed(storeId, { ...(area ? { area } : {}), status: "OPEN", pageSize: 3 }), [storeId, area, scope]);
  const { data } = useRead(load, 0, "Could not load the advice.");
  const top = data?.items.find((i): i is FindingItem => i.kind === "FINDING");
  if (!data || !top) return null;
  const href = (query: string) => `/app/advisor${query ? `?${query}` : ""}`;
  return (
    <section aria-label="Do this first" className="mx-card mx-do-first" data-testid="do-first" data-severity={top.severity}>
      <SeverityIcon severity={top.severity === "CRITICAL" || top.severity === "HIGH" ? "high" : top.severity === "MEDIUM" ? "medium" : "low"} />
      <div><span className="mx-note">Do this first</span><strong>{top.title}</strong><p>{top.suggestion || top.nextCheck}</p></div>
      <div className="mx-do-first-acts">
        <Link className="mx-button mx-button-primary" href={href(`finding=${encodeURIComponent(top.id)}`)}>See why and what to do</Link>
        {data.total > 1 ? <Link className="mx-card-link" href={href(area ? `area=${area}` : "")}>All {data.total}{area ? ` ${ALL[area]}` : ""}</Link> : null}
      </div>
    </section>
  );
}
