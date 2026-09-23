"use client";

import type { ProviderOAuthReturn } from "./IntegrationsScreen";
import { GoogleAdsIntegrationPanel } from "./GoogleAdsIntegrationPanel";
import { IntegrationsScreen } from "./IntegrationsScreen";

export type IntegrationsOAuthReturn = ProviderOAuthReturn & {
  googleAds: boolean;
  googleAdsError?: string;
};

export function IntegrationsWorkspace({ oauthReturn }: { oauthReturn: IntegrationsOAuthReturn }) {
  return (
    <>
      <IntegrationsScreen oauthReturn={oauthReturn} />
      <div className="feature-page integrations-page integrations-provider-extension">
        <div className="integration-provider-stack">
          <GoogleAdsIntegrationPanel
            oauthConnected={oauthReturn.googleAds}
            oauthError={oauthReturn.googleAdsError}
          />
        </div>
      </div>
    </>
  );
}
