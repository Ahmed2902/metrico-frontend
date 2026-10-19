"use client";
import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { ShopifyDataPipeline } from "@/modules/integrations/components/ShopifyDataPipeline";
import { PixelIntegrationPanel } from "@/modules/pixel/components/PixelIntegrationPanel";
import { MakeMetaPanel } from "./MakeMetaPanel";
import "./commerce.css";

export function CommerceConnection() {
  const { store } = useSession();
  const status = useStoreResource<ShopifyStatus>(
    "/integrations/shopify/status",
  );
  return (
    <div className="commerce-workspace">
      <header className="commerce-heading">
        <div>
          <span className="commerce-eyebrow">Automatic Shopify connection</span>
          <h1>Your store is the source.</h1>
          <p>
            Metrico reads orders, refunds, products and tracked inventory. No
            CSV uploads or supplier setup. Connect your own Meta account through
            Make below for advertising reports and permitted conversion sharing.
          </p>
        </div>
      </header>
      <section className="commerce-panel">
        <h2>{store?.name ?? "Shopify store"}</h2>
        <p>{store?.myshopifyDomain}</p>
        <p>
          Connection:{" "}
          {status.data?.connection?.status ??
            store?.shopifyConnection?.status ??
            "Checking…"}
        </p>
        {status.error ? <p role="alert">{status.error}</p> : null}
        <p>
          Initial synchronization starts after installation. New orders and
          inventory changes arrive through Shopify webhooks, with periodic
          reconciliation.
        </p>
        <Link href="/app/settings/data-quality">Inspect data readiness →</Link>
      </section>
      {store && status.data ? (
        <ShopifyDataPipeline
          status={status.data}
          reloadStatus={async () => {
            await status.reload();
          }}
        />
      ) : (
        <Link href="/install">Open in Shopify</Link>
      )}
      <section className="commerce-panel">
        <h2>Optional storefront analytics</h2>
        <p>
          Enable permitted visitor activity for storefront reporting. Your six
          core commerce analyses work without this optional pixel.
        </p>
        <PixelIntegrationPanel />
      </section>
      <section className="commerce-panel">
        <h2>No analytical setup form</h2>
        <p>
          Stock runway uses observed sales and available inventory. Refund and
          basket findings wait for sufficient history. Missing costs or supplier
          information do not block your store analysis.
        </p>
        <Link href="/app/billing">Manage subscription</Link>
        <p>
          <Link href="/data-deletion">Privacy and data deletion</Link>
        </p>
      </section>
      <MakeMetaPanel key={store?.id ?? "no-store"} />
    </div>
  );
}
