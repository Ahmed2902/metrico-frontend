"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { launchFeatures } from "@/shared/config/features";
import type { ProviderOAuthReturn } from "./IntegrationsScreen";
import { GoogleAdsIntegrationPanel } from "./GoogleAdsIntegrationPanel";
import { IntegrationsScreen } from "./IntegrationsScreen";

export type IntegrationsOAuthReturn = ProviderOAuthReturn & {
  googleAds: boolean;
  googleAdsError?: string;
};

export function IntegrationsWorkspace({ oauthReturn }: { oauthReturn: IntegrationsOAuthReturn }) {
  const { store, reloadStores } = useSession();
  const hasGoogleOAuthReturn = Boolean(oauthReturn.googleAds || oauthReturn.googleAdsError);
  const handledGoogleOAuth = useRef(false);
  const [googleOauthReady, setGoogleOauthReady] = useState(!hasGoogleOAuthReturn);
  const [googleOauthError, setGoogleOauthError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!hasGoogleOAuthReturn || handledGoogleOAuth.current) return;
    handledGoogleOAuth.current = true;
    setGoogleOauthReady(false);
    setGoogleOauthError(null);

    void (async () => {
      try {
        await reloadStores(oauthReturn.storeId);
        setGoogleOauthReady(true);
      } catch (error) {
        setGoogleOauthError(error instanceof Error ? error.message : "Unable to restore the Google Ads callback store.");
      }
    })();
  }, [hasGoogleOAuthReturn, oauthReturn.storeId, reloadStores, retryToken]);

  if (hasGoogleOAuthReturn && !googleOauthReady) {
    return (
      <div className="feature-page integrations-page integrations-provider-extension">
        <StatePanel
          tone={googleOauthError ? "error" : undefined}
          eyebrow="GOOGLE ADS"
          title={googleOauthError ? "Stride could not restore the connected store." : "Restoring the connected store…"}
          description={googleOauthError ?? "Stride is selecting the store returned by Google before loading or mutating Google Ads state."}
          action={googleOauthError ? (
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                handledGoogleOAuth.current = false;
                setRetryToken((value) => value + 1);
              }}
            >
              Retry
            </button>
          ) : undefined}
        />
      </div>
    );
  }

  const advertisingLinks = store ? [
    { label: "Meta Ads", href: "#meta-integration" },
    ...(launchFeatures.tiktok ? [{ label: "TikTok Ads", href: "#tiktok-integration" }] : []),
    { label: "Google Ads", href: "#google-ads-integration" },
  ] : [];

  return (
    <>
      <div className="feature-page integrations-page connection-directory-page">
        <section className="connection-directory" aria-label="Connection categories">
          <div className="connection-directory-heading">
            <div>
              <span>Connections</span>
              <h2>Data sources are grouped by what they power</h2>
              <p>Commerce truth, storefront observation and advertising accounts stay visually separate. Developer access lives in its own workspace.</p>
            </div>
            <Link className="secondary-button" href="/app/developer/mcp">Open MCP developer access</Link>
          </div>
          <div className="connection-directory-grid">
            <ConnectionGroup
              eyebrow="Commerce"
              title="Shopify & storefront"
              description="Orders, products, inventory, locations and first-party session behavior."
              links={[{ label: "Shopify", href: "#shopify-integration" }, { label: "Stride Pixel", href: "#pixel-integration" }]}
            />
            <ConnectionGroup
              eyebrow="Advertising"
              title="Paid-media channels"
              description="Connect provider accounts, sync campaigns and choose the accounts used by Marketing intelligence."
              links={advertisingLinks}
              emptyMessage={!store ? "Connect Shopify first to add paid-media channels." : undefined}
            />
          </div>
        </section>
      </div>

      <IntegrationsScreen oauthReturn={oauthReturn} />

      {store ? (
        <div className="feature-page integrations-page integrations-provider-extension" id="google-ads-integration">
          <section className="connection-section-heading">
            <span>Advertising</span>
            <h2>Google Ads</h2>
            <p>Account authorization, selected accounts and sync controls for Google paid-media data.</p>
          </section>
          <div className="integration-provider-stack">
            <GoogleAdsIntegrationPanel
              key={store.id}
              oauthConnected={oauthReturn.googleAds}
              oauthError={oauthReturn.googleAdsError}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

function ConnectionGroup({
  eyebrow,
  title,
  description,
  links,
  emptyMessage,
}: {
  eyebrow: string;
  title: string;
  description: string;
  links: Array<{ label: string; href: string }>;
  emptyMessage?: string;
}) {
  return (
    <article className="connection-directory-card">
      <span>{eyebrow}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {links.length ? (
        <nav aria-label={`${eyebrow} connections`}>
          {links.map((link) => <Link key={link.href} href={link.href}>{link.label}<span aria-hidden="true">→</span></Link>)}
        </nav>
      ) : emptyMessage ? <p className="text-sm opacity-70">{emptyMessage}</p> : null}
    </article>
  );
}
