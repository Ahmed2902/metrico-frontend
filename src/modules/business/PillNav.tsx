"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCurrentInView } from "@/shared/hooks/useCurrentInView";
import "./business.css";

/* The centred pill strip at the top of Business and Finance: one link per tab, the current one marked. */
export type PillTab = { id: string; label: string };
export function PillNav({ base, tabs, active, label }: { base: string; tabs: readonly PillTab[]; active: string; label: string }) {
  const params = useSearchParams();
  const track = useCurrentInView<HTMLDivElement>(active);
  const href = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === tabs[0]!.id) next.delete("tab"); else next.set("tab", id);
    // Panels keep their own state in the URL; it does not carry over to another tab.
    for (const k of ["productId", "productSource", "orderId", "shipmentId", "sessionId", "suggested", "adSpend", "month", "view", "part", "open"]) next.delete(k);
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
