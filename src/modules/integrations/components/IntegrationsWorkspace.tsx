"use client";

import { IntegrationsScreen, type ProviderOAuthReturn } from "./IntegrationsScreen";

// Retired advertising-provider panels and callback handlers are not mounted.
export type IntegrationsOAuthReturn = ProviderOAuthReturn;
export function IntegrationsWorkspace({ oauthReturn }: { oauthReturn: IntegrationsOAuthReturn }) {
  return <IntegrationsScreen oauthReturn={oauthReturn} />;
}
