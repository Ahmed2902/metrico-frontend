"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataChoice } from "@/modules/demo-data/scenario";
import { shopifyStoreApi, startShopifyOrderBackfill, syncShopifyStore } from "@/modules/shopify/shopify.api";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { supportHref } from "@/shared/lib/support";
import { firstSyncNotice } from "./first-sync.model";

const POLL_MS = 15_000;

/* Tells a new merchant what is happening while Metrico reads their store, and what to do when that is slow or fails: try again, or contact support.
   Real data only (demo data has no import). Quiet once the first import has finished. A status that cannot be read says nothing rather than show an error. */
export function FirstSyncNotice() {
  const { store } = useSession();
  const [choice] = useDataChoice(store?.id);
  const storeId = store?.id ?? null;
  const active = Boolean(storeId && choice === "real" && store?.shopifyConnection?.status === "ACTIVE");
  const [status, setStatus] = useState<ShopifyStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    if (!storeId) return;
    try { setStatus(await shopifyStoreApi<ShopifyStatus>(storeId, "/status")); } catch { /* unknown is not an error to show */ }
    setNow(Date.now());
  }, [storeId]);

  useEffect(() => { setStatus(null); setFailed(false); if (active) void load(); }, [active, load]);

  const notice = active ? firstSyncNotice(status, now) : null;
  const working = notice?.working ?? false;
  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(t);
  }, [working, load]);

  if (!store || !notice) return null;
  const canRetry = notice.retry !== null && (store.role === "OWNER" || store.role === "ADMIN");
  const needsHelp = notice.kind !== "starting" && notice.kind !== "importing" && notice.kind !== "history-unrecorded";

  async function retry() {
    if (!storeId || !notice?.retry || busy) return;
    setBusy(true); setFailed(false);
    try {
      if (notice.retry === "history") await startShopifyOrderBackfill(storeId); else await syncShopifyStore(storeId);
      await load();
    } catch { setFailed(true); }
    setBusy(false);
  }

  const help = supportHref("Metrico import help", [`Store: ${store.myshopifyDomain}`, `What I see: ${notice.title}`]);
  return (
    <div className={`workspace-notice ${needsHelp ? "workspace-notice-warn" : "workspace-notice-gold"}`} role="status" data-testid="first-sync-notice" data-kind={notice.kind}>
      <div>
        <span>Shopify import</span>
        <strong>{notice.title}</strong>
        <p className="mx-note" style={{ margin: 0 }}>{notice.detail}</p>
        {failed ? <p className="mx-note" style={{ margin: 0 }} role="alert" data-testid="first-sync-retry-failed">Metrico could not start that. Wait a minute and retry, or contact support.</p> : null}
      </div>
      {canRetry ? <button className="secondary-button" type="button" disabled={busy} onClick={() => void retry()}>{busy ? "Starting…" : notice.kind === "history-missing" ? "Import past orders" : "Retry import"}</button> : null}
      {needsHelp ? <a className="secondary-button" href={help} data-testid="first-sync-support">Contact support</a> : null}
    </div>
  );
}
