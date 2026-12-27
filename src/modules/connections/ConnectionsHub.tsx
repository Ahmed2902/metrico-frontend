"use client";

import { SampleBostaFees } from "@/modules/couriers/BostaFees";
import { SampleGatewayFees } from "@/modules/payments/GatewayFees";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, ChannelMark, EmptyState, StatusDot } from "@/shared/design-system";
import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import { IntegrationsWorkspace, type IntegrationsOAuthReturn } from "@/modules/integrations/components/IntegrationsWorkspace";
import { McpConnections } from "@/modules/mcp/McpConnections";
import { McpConsent } from "@/modules/mcp/McpConsent";
import { aiClientSetups } from "@/modules/mcp/mcp-config";
import { PreviewDataBadge } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { AiClientRow, ConnectionRow } from "@/modules/demo-data/types";
import { useSession } from "@/modules/session/SessionProvider";
import { BostaConnectionCard } from "@/modules/couriers/BostaConnectionCard";
import { PaymentGatewayCards } from "@/modules/payments/PaymentGatewayCards";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { useDataSource } from "@/modules/demo-data/scenario";
import { LiveAiConnections } from "@/modules/mcp/LiveAiConnections";
import { validTimezone } from "@/shared/lib/store-time";
import { relativeTime } from "@/shared/lib/format";

function TabNav({ tab }: { tab: "sources" | "ai" }) {
  const params = useSearchParams();
  const href = (t: string) => {
    const next = new URLSearchParams(params.toString());
    if (t === "sources") next.delete("tab"); else next.set("tab", t);
    next.delete("request_id");
    return next.size ? `/app/integrations?${next}` : "/app/integrations";
  };
  return (
    <nav className="mx-tabnav" aria-label="Connection sections">
      <Link href={href("sources")} aria-current={tab === "sources" ? "page" : undefined}>Data sources</Link>
      <Link href={href("ai")} aria-current={tab === "ai" ? "page" : undefined}>AI connections</Link>
    </nav>
  );
}

const HEALTH = { healthy: ["success", "Healthy"], "needs-attention": ["warning", "Needs attention"], "not-connected": ["neutral", "Not connected"] } as const;

/** Preview-data status of every data source. Demo data only: on real data the connection cards are the whole page and nothing here is shown. */
function SourceStatus() {
  const { data, scenario } = useAreaData<{ items: ConnectionRow[] }>("connections", (c) => c.connections());
  if (!data) return null;
  const rows = data.items.filter((i) => i.kind !== "ai");
  return (
    <section className="mx-connections-preview" aria-label="Data source status (Preview data)" data-testid="source-status">
      <Card title="Data source status" actions={<><PreviewDataBadge /><ScenarioSwitch /></>} padded={false}>
        <div className="mx-table-wrap">
          <table className="mx-table mx-table-numeric">
            <caption className="mx-table-caption">Status, last sync and health for each source. Sample data, not your real connections.</caption>
            <thead><tr><th scope="col">Source</th><th scope="col">Status</th><th scope="col">Last sync</th><th scope="col">Health</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const [tone, label] = HEALTH[r.health ?? "not-connected"];
                return (
                  <tr key={r.id} data-source={r.id}>
                    <th scope="row"><span className="mx-pcell"><ChannelMark channel={r.id === "shopify" ? "shopify" : r.id === "meta" ? "meta" : r.id === "tiktok" ? "tiktok" : r.id === "google" ? "google" : r.id === "paymob" ? "paymob" : r.id === "kashier" ? "kashier" : "bosta"} size={28} />{r.name}</span></th>
                    <td>{r.status === "not-connected" ? "Not connected" : "Connected"}</td>
                    <td>{r.lastSyncAt ? relativeTime(r.lastSyncAt) : "Never"}</td>
                    <td><StatusDot tone={tone === "success" ? "success" : tone === "warning" ? "warning" : "neutral"} /> <Badge tone={tone}>{label}</Badge>{r.note ? <span className="mx-note"> {r.note}</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mx-note mx-cohort-note" data-scenario={scenario}>Amounts reported by Bosta, Paymob and Kashier are shown as reported.</p>
      </Card>
    </section>
  );
}

function CopyBox({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
      <span className="mx-note">{label}</span>
      <pre className="mx-code" tabIndex={0} aria-label={label}>{value}</pre>
      <div className="mx-row">
        <Button onClick={() => { void navigator.clipboard?.writeText(value).catch(() => undefined); setCopied(true); }}>Copy</Button>
        {copied ? <span className="mx-note" role="status">Copied</span> : null}
      </div>
    </div>
  );
}

function AiConnections({ endpoint, requestId }: { endpoint: string; requestId: string }) {
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  // Live: the server decides what the plan allows and returns the guides with the real address, so the plan check below is not repeated here.
  if (dataSource === "live" && store?.id) {
    return (
      <div className="mx-stack" data-testid="ai-connections">
        <div className="mx-row" style={{ justifyContent: "space-between" }}><h2 className="mx-section-title" style={{ margin: 0 }}>Connect your AI assistant</h2><ScenarioSwitch live /></div>
        <McpConsent initialRequestId={requestId} />
        <LiveAiConnections key={store.id} storeId={store.id} timeZone={validTimezone(store.ianaTimezone)} upgradeHref="/app/settings" />
      </div>
    );
  }
  return <DemoAiConnections endpoint={endpoint} requestId={requestId} />;
}

function DemoAiConnections({ endpoint, requestId }: { endpoint: string; requestId: string }) {
  const { ai, loading, error } = useBillingAccess();
  const { store } = useSession();
  const clients = useAreaData<AiClientRow[]>("connections", (c) => c.aiClients());
  const [revoked, setRevoked] = useLocalState<string[]>(`metrico:ai-revoked:${store?.id ?? "none"}:${clients.scenario}`, []);
  if (error) return <StatePanel tone="error" title="Plan access could not be checked." description={error} />;
  if (loading) return <StatePanel title="Checking your plan…" />;
  if (!ai) return <StatePanel eyebrow="PLAN" title="Your plan does not include AI assistant access." description="Your subscription is not active. Choose a plan in Shopify to continue." action={<Link className="primary-button" href="/app/settings">Manage plan in Shopify</Link>} />;
  const visible = (clients.data ?? []).filter((c) => !revoked.includes(c.id));
  return (
    <div className="mx-stack" data-testid="ai-connections">
      <h2 className="mx-section-title" style={{ margin: 0 }}>Connect your AI assistant</h2>
      <McpConnections endpoint={endpoint} />
      {requestId ? <p className="mx-note" role="status" data-testid="demo-consent-note" style={{ margin: 0 }}>An AI client is waiting for approval, but you are looking at demo data. Choose Real data in the header to review it.</p> : null}
      <Card title="Set up your AI client">
        <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
          {aiClientSetups(endpoint).map((c) => (
            <section key={c.id} className="mx-ai-card" aria-label={c.name} data-client={c.id}>
              <h3>{c.name}</h3>
              <ol>{c.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              {c.config ? <CopyBox label={`${c.name}: ${c.configLabel}`} value={c.config} /> : null}
              {c.link ? <a className="mx-card-link" href={c.link.href} target="_blank" rel="noopener noreferrer">{c.link.label} ↗</a> : null}
            </section>
          ))}
        </div>
        <p className="mx-note">Every client gets read-only access. Metrico never changes your ads, store or couriers.</p>
      </Card>
      <Card title="Connected AI clients" actions={<><PreviewDataBadge /><ScenarioSwitch live /></>} padded={false}>
        {visible.length === 0 ? <EmptyState title="No AI clients connected" description="Add one above and it will appear here." /> : (
          <ul className="mx-finding-list" data-testid="ai-clients">
            {visible.map((c) => (
              <li key={c.id} data-client={c.id}>
                <div className="mx-finding-head"><strong>{c.name}</strong><Badge tone="neutral">{c.access}</Badge></div>
                <p className="mx-note">Connected {relativeTime(c.connectedAt)} · {c.lastUsedAt ? `Last used ${relativeTime(c.lastUsedAt)}` : "Never used"}</p>
                {c.sample ? (
                  <figure className="mx-ai-sample" data-testid="ai-sample" aria-label={`A question ${c.name} asked, shown with sample data`}>
                    <figcaption className="mx-note">Last question · read-only tool <code>{c.sample.tool}</code></figcaption>
                    <p style={{ margin: 0 }}><strong>“{c.sample.question}”</strong></p>
                    <pre className="mx-code" tabIndex={0} aria-label="Answer, sample data">{c.sample.answer.join("\n")}</pre>
                  </figure>
                ) : null}
                <Button onClick={() => setRevoked((r) => [...r, c.id])} aria-label={`Revoke ${c.name}`}>Revoke</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function ConnectionsHub({ oauthReturn, endpoint, requestId }: { oauthReturn: IntegrationsOAuthReturn; endpoint: string; requestId: string }) {
  const params = useSearchParams();
  const tab = params.get("tab") === "ai" ? "ai" : "sources";
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  const demo = dataSource === "demo";
  if (tab === "sources" && demo) {
    return (
      <div className="feature-page merchant-page workspace-page connections-page">
        <PageHeader title="Connections" eyebrow="Store setup" description="Your store, advertising accounts and AI clients." />
        <TabNav tab="sources" />
        <p className="mx-note" role="status" data-testid="connections-demo-note" style={{ margin: 0 }}>You are looking at demo data, so your real connections are not shown and cannot be changed. Choose Real data in the header to connect or change a source.</p>
        <SourceStatus />
        {store?.id ? <SampleBostaFees key={store.id} storeId={store.id} /> : null}
        {store?.id ? <SampleGatewayFees key={`g-${store.id}`} storeId={store.id} /> : null}
      </div>
    );
  }
  if (tab === "sources") return <IntegrationsWorkspace oauthReturn={oauthReturn} tabs={<TabNav tab="sources" />} extra={<><BostaConnectionCard /><PaymentGatewayCards /></>} />;
  return (
    <div className="feature-page merchant-page workspace-page connections-page">
      <PageHeader title="Connections" eyebrow="Store setup" description="Your store, advertising accounts and AI clients." />
      <TabNav tab="ai" />
      <AiConnections endpoint={endpoint} requestId={requestId} />
    </div>
  );
}
