"use client";

import { DemoCourierFees } from "./CourierFeeCheck";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, EmptyState, PreviewDataBadge, RestrictedState, LoadingState } from "@/shared/design-system";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import { WorkspacePage } from "@/shared/components/merchant/Workspace";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { useDataSource } from "@/modules/demo-data/scenario";
import type { SettingsDetail } from "@/modules/demo-data/types";
import { useCurrentInView } from "@/shared/hooks/useCurrentInView";
import { useSession } from "@/modules/session/SessionProvider";
import { storeToday } from "@/shared/lib/store-time";
import { SalesWithoutVatSwitch } from "./SalesWithoutVatSwitch";
import { SettingsScreen } from "./SettingsScreen";
import { BrainTab } from "./BrainTab";
import { LiveBrainTab } from "./LiveBrainTab";
import { LiveShippingTab } from "./LiveShippingTab";
import { LiveCostsTab } from "./LiveCostsTab";
import { CostsTab } from "./CostsTab";
import { ShippingTab } from "./ShippingTab";
import { TeamTab } from "./TeamBillingTabs";
import { LiveTeamTab } from "@/modules/team/LiveTeamTab";
import { LiveBillingTab } from "@/modules/billing/components/LiveBillingTab";
import { DemoBillingTab } from "@/modules/billing/components/DemoBillingTab";
import { LiveAuditTab } from "@/modules/audit/LiveAuditTab";
import { can } from "@/modules/team/roles";

export const SETTINGS_TABS = [
  { id: "general", label: "General" },
  { id: "brain", label: "Business Brain" },
  { id: "costs", label: "Costs" },
  { id: "shipping", label: "Shipping source" },
  { id: "team", label: "Team" },
  { id: "billing", label: "Billing" },
  { id: "history", label: "History" },
] as const;
type TabId = (typeof SETTINGS_TABS)[number]["id"];

function TabNav({ tab }: { tab: TabId }) {
  const { store } = useSession();
  const params = useSearchParams();
  const strip = useCurrentInView<HTMLElement>(tab);
  const href = (id: string) => {
    const next = new URLSearchParams(params.toString());
    if (id === "general") next.delete("tab"); else next.set("tab", id);
    return next.size ? `/app/settings?${next}` : "/app/settings";
  };
  return (
    <nav ref={strip} className="mx-tabnav" aria-label="Settings sections">
      {SETTINGS_TABS.filter((t) => t.id !== "brain").filter((t) => t.id !== "history" || can(store?.role, "viewAudit")).map((t) => <Link key={t.id} href={href(t.id)} aria-current={tab === t.id ? "page" : undefined}>{t.label}</Link>)}
    </nav>
  );
}

export function DemoTabs({ tab }: { tab: Exclude<TabId, "general"> }) {
  const { store, user } = useSession();
  const detail = useAreaData<SettingsDetail>("settings", (c) => c.settingsDetail());
  const today = storeToday(store?.ianaTimezone ?? "UTC");
  const storeKey = `${store?.id ?? "none"}:${detail.scenario}`;
  const courier = detail.scenario === "bosta";
  const [source] = useDataSource(store?.id);
  const canMoney = useCanViewMoney();
  // Costs and shipping cost are money: a role that may not see money gets a plain state, not the tab.
  if ((tab === "costs" || tab === "shipping") && !canMoney) return <div className="mx-stack" data-testid={`settings-${tab}`}><RestrictedState title={tab === "costs" ? "Costs" : "Shipping cost"} what={tab === "costs" ? "Product costs, custom cost items and monthly fixed costs." : "Where shipping cost comes from and the rules behind it."} /></div>;
  // The Business Brain has a real backend: with the Data switch on "Live store" it reads and saves the store's own Brain.
  // The history is for owners and admins. Demo data has none: it is the store's own record of changes.
  if (tab === "history") {
    if (!can(store?.role, "viewAudit")) return <div className="mx-stack" data-testid="settings-history"><EmptyState title="Only owners and admins can see the history" description="It lists who changed connections, costs, the team and settings." /></div>;
    if (source === "live" && store?.id) return <div className="mx-stack" data-testid="settings-history"><LiveAuditTab key={store.id} storeId={store.id} timeZone={store.ianaTimezone ?? "UTC"} /></div>;
    return <div className="mx-stack" data-testid="settings-history"><EmptyState title="The history shows your real store" description="Turn demo data off in Settings > General to see who changed what in your store." /></div>;
  }
  if (tab === "brain" && source === "live" && store?.id) {
    return (
      <div className="mx-stack" data-testid="settings-brain">
        <div className="mx-row"><ScenarioSwitch live /></div>
        <LiveBrainTab key={store.id} storeId={store.id} role={store.role} />
      </div>
    );
  }
  // Shipping cost reads the store's real setting and summary with the Data switch on "Live store".
  if (tab === "shipping" && source === "live" && store?.id) {
    return (
      <div className="mx-stack" data-testid="settings-shipping">
        <div className="mx-row"><ScenarioSwitch live /></div>
        <LiveShippingTab key={store.id} storeId={store.id} timeZone={store.ianaTimezone ?? "UTC"} role={store.role} currency={store.currencyCode} />
      </div>
    );
  }
  // Costs are the store's own: overrides, custom costs, payment-fee rules, fixed costs and one-off expenses, saved through the cost endpoints.
  if (tab === "costs" && source === "live" && store?.id) {
    return (
      <div className="mx-stack" data-testid="settings-costs">
        <div className="mx-row"><ScenarioSwitch live /></div>
        <SalesWithoutVatSwitch key={`vat-${store.id}`} storeId={store.id} role={store.role} />
        <LiveCostsTab key={store.id} storeId={store.id} role={store.role} currency={store.currencyCode ?? "EGP"} timeZone={store.ianaTimezone ?? "UTC"} />
      </div>
    );
  }
  // The team is real: members, seats and invitations come from the store.
  if (tab === "team" && source === "live" && store?.id) {
    return (
      <div className="mx-stack" data-testid="settings-team">
        <div className="mx-row"><ScenarioSwitch live /></div>
        <LiveTeamTab key={store.id} storeId={store.id} role={store.role} userId={user?.id} timeZone={store.ianaTimezone ?? "UTC"} />
      </div>
    );
  }
  // The plan is real: name, price, status, seats and what it includes come from the store's subscription.
  if (tab === "billing" && source === "live" && store?.id) {
    return (
      <div className="mx-stack" data-testid="settings-billing">
        <div className="mx-row"><ScenarioSwitch live /></div>
        <LiveBillingTab key={store.id} storeId={store.id} />
      </div>
    );
  }
  return (
    <div className="mx-stack" data-testid={`settings-${tab}`}>
      <div className="mx-row"><PreviewDataBadge /><ScenarioSwitch live={tab === "brain" || tab === "shipping"} /></div>
      {detail.error ? <EmptyState title="Could not load settings" description={detail.error} /> : !detail.data ? <LoadingState /> : (
        <>
          {tab === "brain" ? <BrainTab key={storeKey} seed={detail.data.brain} storeKey={storeKey} author={user?.name ?? "You"} /> : null}
          {tab === "costs" ? <CostsTab key={storeKey} detail={detail.data} storeKey={storeKey} today={today} courierConnected={courier} /> : null}
          {tab === "shipping" ? <ShippingTab key={storeKey} detail={detail.data} storeKey={storeKey} today={today} courierConnected={courier} /> : null}
          {tab === "shipping" ? <DemoCourierFees key={`fees:${storeKey}`} scenario={detail.scenario} today={today} timeZone={store?.ianaTimezone ?? "UTC"} /> : null}
          {tab === "team" ? <TeamTab key={storeKey} seed={detail.data.team} storeKey={storeKey} /> : null}
          {tab === "billing" ? <DemoBillingTab seatsUsed={detail.data.team.length} /> : null}
          {tab === "costs" || tab === "shipping" ? <Card title="How changes apply"><p style={{ margin: 0 }}>Every cost and shipping change has an effective date. It applies from that date forward; reports for earlier dates keep the values they were saved with.</p></Card> : null}
        </>
      )}
    </div>
  );
}

/** The Business Brain moved to its own page; an old link to it lands there, keeping the section it pointed at. */
function BrainMoved() {
  const router = useRouter();
  useEffect(() => { router.replace(`/app/brain${window.location.hash}`); }, [router]);
  return <p className="mx-note" role="status">The Business Brain has its own page now. Opening it…</p>;
}

/** Links to an integrations tab open Connections, where every source is. */
function IntegrationsMoved() {
  const router = useRouter();
  useEffect(() => { router.replace(`/app/integrations${window.location.hash}`); }, [router]);
  return <p className="mx-note" role="status">Your connections have their own page. Opening it…</p>;
}

export function SettingsHub() {
  const params = useSearchParams();
  const raw = params.get("tab");
  if (raw === "brain") return <BrainMoved />;
  if (raw === "integrations") return <IntegrationsMoved />;
  const tab: TabId = (SETTINGS_TABS as readonly { id: string }[]).some((t) => t.id === raw) ? (raw as TabId) : "general";
  if (tab === "general") return <SettingsScreen tabs={<TabNav tab="general" />} />;
  return (
    <WorkspacePage title="Settings & billing" description="Your plan, store, costs and team.">
      <TabNav tab={tab} />
      <DemoTabs tab={tab} />
    </WorkspacePage>
  );
}
