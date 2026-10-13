"use client";
import { SignalQualityPanel } from "@/modules/conversions/SignalQualityPanel";

import { ConversionDeliveryPanel } from "@/modules/conversions/ConversionDeliveryPanel";
import { AdvertisingReconciliationPanel } from "./AdvertisingReconciliationPanel";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import type { ProviderOAuthReturn } from "./IntegrationsScreen";
import { GoogleAdsIntegrationPanel } from "./GoogleAdsIntegrationPanel";
import { launchFeatures } from "@/shared/config/features";
import { IntegrationsScreen } from "./IntegrationsScreen";

export type IntegrationsOAuthReturn = ProviderOAuthReturn & {
  googleAds: boolean;
  googleAdsError?: string;
};

export function IntegrationsWorkspace({ oauthReturn }: { oauthReturn: IntegrationsOAuthReturn }) {
  const { store, reloadStores } = useSession();
  const hasGoogleOAuthReturn = launchFeatures.googleAds && Boolean(oauthReturn.googleAds || oauthReturn.googleAdsError);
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
          title={googleOauthError ? "Metrico could not restore the connected store." : "Restoring the connected store…"}
          description={googleOauthError ?? "Metrico is selecting the store returned by Google before loading or mutating Google Ads state."}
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

  return (
    <div className="integrations-workspace-shell">
      <IntegrationsScreen oauthReturn={oauthReturn} />
      {store && launchFeatures.googleAds ? (
        <GoogleAdsIntegrationPanel
          key={store.id}
          oauthConnected={oauthReturn.googleAds}
          oauthError={oauthReturn.googleAdsError}
        />
      ) : null}
      {store ? <><AdvertisingReconciliationPanel key={`sync:${store.id}`} /><ConversionDeliveryPanel key={`capi:${store.id}`} /><details className="merchant-conversion-card"><summary className="cursor-pointer text-base font-semibold">Advanced tracking settings and diagnostics</summary><SignalQualityPanel key={`signals:${store.id}`} /></details></> : null}
    </div>
  );
}

