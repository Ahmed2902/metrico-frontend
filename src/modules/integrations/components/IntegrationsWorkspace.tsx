"use client";

import { IntegrationsScreen, type ProviderOAuthReturn } from "./IntegrationsScreen";

// Retired advertising-provider panels and callback handlers are not mounted.
export type IntegrationsOAuthReturn = ProviderOAuthReturn;
export function IntegrationsWorkspace({ oauthReturn, tabs, extra, courier }: { oauthReturn: IntegrationsOAuthReturn; tabs?: React.ReactNode; extra?: React.ReactNode; courier?: React.ReactNode }) {
  return <IntegrationsScreen oauthReturn={oauthReturn} tabs={tabs} extra={extra} courier={courier} />;
}
