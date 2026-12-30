"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { relativeTime } from "@/shared/lib/format";

/** The store at the top of the sidebar: its name and when it last synced. It is a label, not a menu. */
export function SidebarStore() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const active = store?.shopifyConnection?.status === "ACTIVE";
  const name = store?.name ?? "Metrico workspace";
  return (
    <div className="mx-side-store">
      <span className="mx-side-store-mark" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
      <span className="mx-side-store-text">
        <strong data-testid="store-name">{name}</strong>
        {/* The real store's last sync says nothing about demo data. */}
        <small>{source === "demo" ? "Showing demo data" : active ? `Synced ${relativeTime(store?.shopifyConnection?.lastSyncedAt)}` : "Shopify not connected"}</small>
      </span>
    </div>
  );
}
