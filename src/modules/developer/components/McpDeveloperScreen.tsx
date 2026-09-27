"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { apiBaseUrl } from "@/shared/lib/api-url";

export function McpDeveloperScreen() {
  const [copied, setCopied] = useState(false);
  const endpoint = useMemo(() => `${apiBaseUrl()}/mcp`, []);

  async function copyEndpoint() {
    try {
      await navigator.clipboard.writeText(endpoint);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Developer"
        title="MCP"
        description="Connect Stride's read-only business intelligence to compatible MCP clients without mixing developer access into merchant data-source setup."
        actions={<Link className="secondary-button" href="/app/integrations">Open Connections</Link>}
      />

      <section className="developer-mcp-grid" aria-label="MCP connection summary">
        <McpFact label="Protocol" value="Remote MCP" detail="Streamable HTTP with standards-based protocol negotiation." />
        <McpFact label="Authentication" value="OAuth + PKCE" detail="Resource-bound access with the mcp:read scope." />
        <McpFact label="Permissions" value="Read-only" detail="No campaign, inventory, integration, billing, or recommendation writes." />
        <McpFact label="Store scope" value="Token-bound" detail="Clients cannot submit a storeId; membership is revalidated on every request." />
      </section>

      <section className="developer-mcp-card" aria-labelledby="mcp-endpoint-title">
        <div>
          <span className="developer-kicker">Remote endpoint</span>
          <h2 id="mcp-endpoint-title">Connect a supported MCP client</h2>
          <p>Use this URL as the remote MCP server. Authentication happens through Stride OAuth; Stride does not require an OpenAI or Anthropic API key when those products are acting as the MCP client.</p>
        </div>
        <div className="developer-mcp-endpoint">
          <code>{endpoint}</code>
          <button className="secondary-button" type="button" onClick={() => void copyEndpoint()}>{copied ? "Copied" : "Copy endpoint"}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="READ ONLY" tone="good" />
          <StatusBadge status="OAUTH" tone="info" />
          <StatusBadge status="STORE SCOPED" tone="neutral" />
        </div>
      </section>

      <section className="developer-mcp-card" aria-labelledby="mcp-setup-title">
        <div>
          <span className="developer-kicker">Setup</span>
          <h2 id="mcp-setup-title">Connection flow</h2>
          <p>The same Stride endpoint and business rules are used across supported clients. Client-specific behavior stays outside Stride's analytics logic.</p>
        </div>
        <ol className="developer-mcp-steps">
          <li><div><strong>Add the remote server</strong><span>In ChatGPT, Claude, or another compatible MCP client, create a custom remote MCP connection and paste the endpoint above.</span></div></li>
          <li><div><strong>Complete Stride OAuth</strong><span>Choose OAuth when prompted, authorize the mcp:read scope, and select the store you want the client to read.</span></div></li>
          <li><div><strong>Use Stride's tool catalog</strong><span>The client can read store context, commerce, paid media, storefront behavior, attribution, Product × Ads, reports, decision settings, and deterministic recommendations subject to plan entitlements.</span></div></li>
        </ol>
      </section>

      <section className="workspace-section-band workspace-section-band-advertising" aria-labelledby="mcp-boundaries-title">
        <header>
          <div>
            <span>Security boundaries</span>
            <h2 id="mcp-boundaries-title">External access stays intentionally narrower than the dashboard</h2>
            <p>MCP reuses Stride's existing read models. Unsupported or unavailable information remains unavailable instead of being reconstructed in the client layer.</p>
          </div>
        </header>
        <div className="grid gap-3 md:grid-cols-2">
          <Boundary title="No writes" copy="No ad mutations, recommendation lifecycle mutations, inventory-setting writes, provider sync triggers, billing changes, or integration connect/disconnect actions are exposed." />
          <Boundary title="No caller-controlled store" copy="The selected store is derived from the OAuth token and membership is checked again for every MCP request." />
          <Boundary title="Entitlements still apply" copy="Advanced attribution, paid-media provider access, recommendation limits, and the active subscription remain authoritative." />
          <Boundary title="No raw customer PII search" copy="The advisor exposes business entities and aggregate evidence rather than arbitrary database or customer-identity lookup access." />
        </div>
      </section>
    </div>
  );
}

function McpFact({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="developer-mcp-fact"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

function Boundary({ title, copy }: { title: string; copy: string }) {
  return <article className="rounded-xl border border-[var(--v3-border)] bg-[var(--v3-surface-soft)] p-4"><strong className="block text-sm">{title}</strong><p className="mt-1 text-sm text-[var(--v3-text-3)]">{copy}</p></article>;
}
