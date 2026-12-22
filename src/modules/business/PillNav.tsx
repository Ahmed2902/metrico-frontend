"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import "./business.css";

/* The centred pill strip at the top of Business and Finance: one link per tab, the current one marked. */
export type PillTab = { id: string; label: string };
export function PillNav({ base, tabs, active, label }: { base: string; tabs: readonly PillTab[]; active: string; label: string }) {
  const params = useSearchParams();
  const track = useRef<HTMLDivElement>(null);
  // On a phone the strip is wider than the screen: the open tab is brought into view, and only the strip moves, never the page.
  useEffect(() => {
    const el = track.current, current = el?.querySelector<HTMLElement>("[aria-current='page']");
    if (el && current && el.scrollWidth > el.clientWidth) el.scrollLeft += current.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - current.offsetWidth) / 2;
  }, [active]);
  const href = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === tabs[0]!.id) next.delete("tab"); else next.set("tab", id);
    // Panels keep their own state in the URL; it does not carry over to another tab.
    for (const k of ["productId", "productSource", "orderId", "shipmentId", "sessionId"]) next.delete(k);
    return next.size ? `${base}?${next}` : base;
  };
  return (
    <nav className="mx-pillnav" aria-label={label}>
      <div className="mx-pillnav-track" ref={track}>
        {tabs.map((t) => <Link key={t.id} href={href(t.id)} aria-current={active === t.id ? "page" : undefined} data-tab={t.id}>{t.label}</Link>)}
      </div>
    </nav>
  );
}
