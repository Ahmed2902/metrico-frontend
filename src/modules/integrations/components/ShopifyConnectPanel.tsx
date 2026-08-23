"use client";

import { useState } from "react";
import { beginShopifyInstall, normalizeShopDomain } from "@/modules/shopify/shopify.api";
import { trackProductEvent } from "@/shared/lib/analytics";

export function ShopifyConnectPanel({
  defaultShop = "",
  reconnect = false,
}: {
  defaultShop?: string;
  reconnect?: boolean;
}) {
  const [shop, setShop] = useState(defaultShop);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeShopDomain(shop);
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized)) {
      setError("Enter your permanent Shopify .myshopify.com domain.");
      return;
    }

    setConnecting(true);
    setError(null);
    trackProductEvent("shopify_connect_started", { source: "app", reconnect });
    try {
      const result = await beginShopifyInstall(normalized);
      window.location.assign(result.authorizationUrl);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to start Shopify connection");
      setConnecting(false);
    }
  }

  return (
    <form className="shopify-connect-panel" onSubmit={connect}>
      <div className="shopify-connect-copy">
        <span>{reconnect ? "Reconnect Shopify" : "Connect Shopify"}</span>
        <h3>{reconnect ? "Restore your store connection." : "Bring your Shopify operating data into Northstar."}</h3>
        <p>We request read access to products, inventory, locations, and orders. V1 does not modify your Shopify store.</p>
      </div>
      <div className="shop-domain-field">
        <label htmlFor="shop-domain">Shopify store domain</label>
        <div>
          <input
            id="shop-domain"
            autoComplete="url"
            value={shop}
            onChange={(event) => setShop(event.target.value)}
            placeholder="your-store.myshopify.com"
            disabled={connecting}
          />
          <button className="primary-button" type="submit" disabled={connecting}>
            {connecting ? "Opening Shopify…" : reconnect ? "Reconnect" : "Connect securely"}
          </button>
        </div>
        <small>Use the permanent <b>.myshopify.com</b> domain, not a custom storefront domain.</small>
        {error ? <p className="field-error" role="alert">{error}</p> : null}
      </div>
    </form>
  );
}
