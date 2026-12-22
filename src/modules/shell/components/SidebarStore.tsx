"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { relativeTime } from "@/shared/lib/format";

/** The store at the top of the sidebar: its name and when it last synced. It is a label, not a menu. */
export function SidebarStore() {
  const { store } = useSession();
  const active = store?.shopifyConnection?.status === "ACTIVE";
  const name = store?.name ?? "Metrico workspace";
  return (
    <div className="mx-side-store">
      <span className="mx-side-store-mark" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
      <span className="mx-side-store-text">
        <strong data-testid="store-name">{name}</strong>
        <small>{active ? `Synced ${relativeTime(store?.shopifyConnection?.lastSyncedAt)}` : "Shopify not connected"}</small>
      </span>
    </div>
  );
}
