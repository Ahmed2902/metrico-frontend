"use client";

import { useState } from "react";
import { SourceCard } from "@/modules/connections/SourceCard";
import { useSession } from "@/modules/session/SessionProvider";
import { getShopifyPrivacyDataRequest, listShopifyPrivacyDataRequests } from "@/modules/shopify/shopify-privacy.api";
import { Button } from "@/shared/design-system";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatNumber } from "@/shared/lib/format";

/* Shopify customer data requests: when a shopper asks for their data, Shopify tells Metrico, which prepares a file of what it holds. Owners and admins download it here,
   as the privacy page says. The file has customer data in it, so it is fetched only on Download and is never drawn on the screen. */
export function ShopifyPrivacyPanel() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const list = useApiResource(storeId && canManage ? `shopify-privacy-requests:${storeId}` : null, () => listShopifyPrivacyDataRequests(storeId!));
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (!storeId || !canManage) return null;

  async function download(id: string) {
    setBusy(id); setFailed(false);
    try { saveFile(id, (await getShopifyPrivacyDataRequest(storeId!, id)).request.exportJson); }
    catch { setFailed(true); }
    finally { setBusy(null); }
  }

  const requests = list.data?.requests;
  return (
    <SourceCard id="shopify-privacy" testId="privacy-requests" logo="/brand/providers/shopify.svg" channel="shopify" name="Customer data requests" reads="When a customer asks Shopify for their data, the file of what Metrico holds about them appears here." badges={[]}>
      {!requests ? (
        list.error && !list.loading
          ? <p className="mx-note" role="alert" style={{ margin: 0 }}>We couldn’t load the requests. <Button variant="ghost" onClick={() => void list.reload()}>Try again</Button></p>
          : <p className="mx-note" role="status" style={{ margin: 0 }}>Checking for requests…</p>
      ) : requests.length === 0 ? (
        <p className="mx-note" style={{ margin: 0 }}>No customer has asked for their data.</p>
      ) : (
        <>
          <p className="mx-note" style={{ margin: 0 }}>Each file has personal data in it. Send it only to the customer who asked.</p>
          <ul className="mx-plain mx-privacy-list">
            {requests.map((r) => {
              const orders = `${formatNumber(r.requestedOrderIds.length)} ${r.requestedOrderIds.length === 1 ? "order" : "orders"}`;
              return (
                <li key={r.id}>
                  <span><strong>{formatDateTime(r.completedAt)}</strong><span className="mx-note">{orders}</span></span>
                  <Button disabled={busy !== null} aria-label={`Download the request of ${formatDateTime(r.completedAt)}, ${orders}`} onClick={() => void download(r.id)}>{busy === r.id ? "Preparing…" : "Download"}</Button>
                </li>
              );
            })}
          </ul>
          {failed ? <p className="mx-form-errors" role="alert">The file could not be downloaded. Try again.</p> : null}
        </>
      )}
    </SourceCard>
  );
}

function saveFile(id: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `metrico-customer-data-request-${id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
