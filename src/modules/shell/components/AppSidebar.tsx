"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { relativeTime } from "@/shared/lib/format";
import { navGroups } from "../navigation";
import { useWorkspaceTheme } from "../workspace-theme";
import { Brand } from "./Brand";
import { NavIcon } from "./NavIcon";

export function AppSidebar({ status }: { status: ShopifyStatus | null }) {
  const pathname = usePathname();
  const { stores, store, selectStore } = useSession();
  const { theme } = useWorkspaceTheme();
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const metaActive = store?.metaConnection?.status === "ACTIVE";
  const tiktokActive = store?.tiktokConnection?.status === "ACTIVE";
  const activeHref = navGroups
    .flatMap((group) => group.items)
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((left, right) => right.href.length - left.href.length)[0]?.href;

  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand-row">
        <Brand href="/app/overview" tone={theme === "dark" ? "light" : "dark"} />
        <span className="sidebar-product-chip">INTELLIGENCE</span>
      </div>

      <div className="store-card">
        <div className="store-card-label">Workspace</div>
        {store ? (
          <>
            <select
              aria-label="Selected store"
              value={store.id}
              onChange={(event) => selectStore(event.target.value)}
            >
              {stores.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <span>{store.myshopifyDomain}</span>
          </>
        ) : (
          <>
            <strong>No Shopify store</strong>
            <Link href="/app/integrations">Connect a store →</Link>
          </>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Application navigation">
        {navGroups.map((group) => (
          <div className="sidebar-nav-group" key={group.label}>
            <span className="sidebar-nav-label">{group.label}</span>
            <div>
              {group.items.map((item) => (
                <Link className={activeHref === item.href ? "active" : ""} href={item.href} key={item.href}>
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                  {item.meta ? <small>{item.meta}</small> : null}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="sidebar-health">
        <div className="sidebar-health-title">Data health</div>
        <div className="sidebar-health-row">
          <span><i className={shopifyActive ? "health-dot good" : "health-dot"} /> Shopify</span>
          <strong>{shopifyActive ? "Live" : "Offline"}</strong>
        </div>
        <div className="sidebar-health-row">
          <span><i className={metaActive ? "health-dot good" : "health-dot"} /> Meta Ads</span>
          <strong>{metaActive ? "Live" : "Not connected"}</strong>
        </div>
        <div className="sidebar-health-row">
          <span><i className={tiktokActive ? "health-dot good" : "health-dot"} /> TikTok Ads</span>
          <strong>{tiktokActive ? "Live" : "Not connected"}</strong>
        </div>
        <div className="sidebar-health-meta">
          Shopify synced · {relativeTime(status?.connection?.lastSyncedAt)}
        </div>
      </div>
    </aside>
  );
}
