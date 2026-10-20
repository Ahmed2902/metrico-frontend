"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { storeApi } from "@/shared/lib/store-api";
import { errorMessage } from "@/shared/lib/error-message";
import "./make-meta.css";

const root = "/automation/make-meta";
type Connection = {
  connected: boolean;
  zone: string;
  teamId: number;
  verifiedAt: string | null;
  capiTestedAt: string | null;
  accountId: string | null;
  pixelId: string | null;
  reportingEnabled: boolean;
  capiEnabled: boolean;
  funnelEvents: boolean;
  dailyEventLimit: number;
  lastSyncAt: string | null;
  nextSyncAt: string;
  lastError: string | null;
  insightsUrl: string | null;
  capiUrl: string | null;
};
type MakeStatus = {
  connection: Connection | null;
  usage: { insightsAttempts: number; capiAttempts: number };
  facts: Array<{
    accountId: string;
    level: string;
    entityId: string;
    reportDate: string;
    currency: string;
    metrics: Record<string, unknown>;
  }>;
  deliveries: Array<{ status: string; _count: number }>;
};
type Action = (path: string, body?: unknown, method?: string) => Promise<void>;

export function MakeMetaPanel({
  initialOpen = false,
  allowManualWorkspaceSetup = false,
}: {
  initialOpen?: boolean;
  allowManualWorkspaceSetup?: boolean;
}) {
  const { store } = useSession();
  const [open, setOpen] = useState(initialOpen);
  const status = useStoreResource<MakeStatus>(open ? root : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [zone, setZone] = useState("eu1");
  const [team, setTeam] = useState("");
  const [token, setToken] = useState("");
  const [testCode, setTestCode] = useState("");
  const c = status.data?.connection;
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const action: Action = async (path, body = {}, method = "POST") => {
    if (!store || busy || !canManage) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await storeApi<{
        notice?: string;
        eventId?: string;
        savedRows?: number;
      }>(store.id, root + path, {
        method,
        ...(method === "DELETE" ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
      });
      setToken("");
      setTestCode("");
      setNotice(
        result.notice
          ? `${result.notice}${result.eventId ? ` Event ID: ${result.eventId}` : ""}`
          : result.savedRows !== undefined
            ? `Saved ${result.savedRows} daily rows. Empty results do not replace history with zero.`
            : "Saved. Connection status refreshed.",
      );
      await status.reload();
    } catch (e) {
      setError(errorMessage(e, "Make could not complete this action."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className="commerce-panel make-meta"
      aria-label="Meta through Make"
    >
      <div className="commerce-panel-heading">
        <div>
          <span className="commerce-eyebrow">
            Optional · your Make workspace
          </span>
          <h2>Meta insights & conversions</h2>
        </div>
        <button
          type="button"
          className="secondary-button"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            setToken("");
            setTestCode("");
          }}
        >
          {open ? "Close Meta setup" : "Connect Meta through Make"}
        </button>
      </div>
      <p>
        Use your own Meta login, ad account and pixel. Metrico creates two
        dedicated scenarios in your Make workspace. Shopify remains the source
        for sales, refunds and inventory.
      </p>
      {open ? (
        <>
          <p className="make-meta-cost">
            Make API access requires a supported Make plan. Make charges
            separately for scenario usage. Reports default to once daily;
            opening this page never runs a scenario.
          </p>
          {status.loading && !status.data ? (
            <p role="status">Loading saved connection…</p>
          ) : null}
          {error || status.error ? (
            <p role="alert">{error ?? status.error}</p>
          ) : null}
          {notice ? <p role="status">{notice}</p> : null}
          {c?.lastError ? (
            <p role="status">Last report: {c.lastError}</p>
          ) : null}
          {!canManage ? (
            <p>
              A store owner or admin can connect Meta and change sharing
              settings.
            </p>
          ) : null}
          {!c?.connected && canManage && allowManualWorkspaceSetup ? (
            <form
              className="make-meta-form"
              onSubmit={(event) => {
                event.preventDefault();
                void action("/connect", {
                  zone,
                  teamId: Number(team),
                  apiToken: token,
                });
              }}
            >
              <h3>1. Connect your Make workspace</h3>
              <p>
                In Make, open Profile → API access and create a token with
                teams:read, connections:read, scenarios:read, scenarios:write
                and scenarios:run. Use the team ID from your Make workspace URL.
                This is a one-time connection setup; business data is imported
                automatically.
              </p>
              <label>
                Make region
                <select value={zone} onChange={(e) => setZone(e.target.value)}>
                  {["eu1", "eu2", "us1", "us2"].map((z) => (
                    <option key={z} value={z}>
                      {z}.make.com
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Make team ID
                <input
                  type="number"
                  min="1"
                  required
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  autoComplete="off"
                />
              </label>
              <label>
                Make API token
                <input
                  type="password"
                  required
                  minLength={16}
                  maxLength={512}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <p>
                The token is encrypted on the server and is never displayed
                again. Meta authorization stays inside Make.
              </p>
              <button
                className="primary-button"
                disabled={busy || status.loading}
              >
                {busy ? "Connecting…" : "Connect my Make workspace"}
              </button>
            </form>
          ) : null}
          {!c?.connected && canManage && !allowManualWorkspaceSetup ? (
            <p>
              No verified Make reporting connection is configured. Use
              Connections for the native Meta login or the allowlisted webhook
              experiment. Merchant self-service Make authorization is not
              available yet; no team ID or API token is required here.
            </p>
          ) : null}
          {c?.connected ? (
            <>
              <div className="make-meta-summary">
                <strong>
                  {c.zone}.make.com · team {c.teamId}
                </strong>
                <span>
                  {c.verifiedAt
                    ? "Meta assets verified"
                    : "Meta authorization required"}
                </span>
                <span>Ad account: {c.accountId ?? "Not selected"}</span>
                <span>Pixel: {c.pixelId ?? "Not selected"}</span>
              </div>
              {canManage ? (
                <div className="make-meta-step">
                  <h3>2. Authorize your Meta account in Make</h3>
                  <p>
                    Create the two drafts, then open each one below. In both
                    Facebook Insights modules, click Add beside Connection, sign
                    in with your Meta account and choose the same business and
                    ad account. In the Facebook Conversions API module, create
                    your own connection and select your pixel explicitly. Save
                    both scenarios and set scheduling to On demand. Turn both
                    scenarios on; Metrico controls when they run.
                  </p>
                  {!c.insightsUrl || !c.capiUrl ? (
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy}
                      onClick={() => void action("/scenarios")}
                    >
                      Create my two Make scenarios
                    </button>
                  ) : null}
                  <div className="make-meta-actions">
                    {c.insightsUrl ? (
                      <a
                        href={c.insightsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open my Insights scenario ↗
                      </a>
                    ) : null}
                    {c.capiUrl ? (
                      <a
                        href={c.capiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open my CAPI scenario ↗
                      </a>
                    ) : null}
                  </div>
                  <p>
                    Keep the template mappings unchanged. Each merchant
                    completes their own Meta authorization; Metrico supplies no
                    shared account.
                  </p>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy || !c.insightsUrl || !c.capiUrl}
                    onClick={() => void action("/verify")}
                  >
                    Verify my Meta connections
                  </button>
                </div>
              ) : null}
              {c.verifiedAt && canManage ? (
                <div className="make-meta-step">
                  <h3>3. Test, then enable automatic sharing</h3>
                  <div className="make-meta-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => void action("/sync")}
                    >
                      Test Insights import
                    </button>
                    <span>
                      First import: 28 days. Later imports: rolling 7 days. At
                      most three attempts per UTC day; successful refreshes are
                      at least one hour apart.
                    </span>
                  </div>
                  <form
                    className="make-meta-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void action("/test-capi", { testEventCode: testCode });
                    }}
                  >
                    <p>
                      Open Events Manager → your verified pixel → Test events.
                      Copy its test event code. This sends a synthetic PageView
                      with no shopper data. Live sharing remains off until you
                      enable it below.
                    </p>
                    <label>
                      Meta test event code
                      <input
                        type="password"
                        required
                        minLength={3}
                        maxLength={100}
                        value={testCode}
                        onChange={(e) => setTestCode(e.target.value)}
                        autoComplete="off"
                      />
                    </label>
                    <button className="secondary-button" disabled={busy}>
                      Send synthetic CAPI test
                    </button>
                  </form>
                  <MakeSettings
                    key={`${store?.id}:${c.verifiedAt}:${c.capiTestedAt}:${c.reportingEnabled}:${c.capiEnabled}:${c.funnelEvents}:${c.dailyEventLimit}`}
                    connection={c}
                    action={action}
                    busy={busy}
                  />
                </div>
              ) : null}
              <div className="make-meta-step">
                <h3>Saved data & usage</h3>
                <p>
                  Last successful report:{" "}
                  {c.lastSyncAt
                    ? new Date(c.lastSyncAt).toLocaleString()
                    : "No successful import yet"}
                  . Reporting: {c.reportingEnabled ? "Once daily" : "Paused"}.
                  CAPI: {c.capiEnabled ? "Enabled" : "Paused"}.
                </p>
                <p>
                  Today (UTC): {status.data?.usage.insightsAttempts ?? 0}/3
                  report attempts · {status.data?.usage.capiAttempts ?? 0}/
                  {c.dailyEventLimit} conversion attempts. Limits count
                  attempts, including failures, and are not an exact Make credit
                  estimate.
                </p>
                <p>
                  Conversion ledger:{" "}
                  {status.data?.deliveries.length
                    ? status.data.deliveries
                        .map((d) => `${d.status.toLowerCase()}: ${d._count}`)
                        .join(" · ")
                    : "No live deliveries yet"}
                  .
                </p>
                <p>
                  Daily spend, impressions, clicks, actions, conversion values,
                  video metrics and hierarchy IDs are imported. Missing values
                  stay unknown. Reach is account/day only; Meta-attributed
                  conversions remain separate from Shopify sales. Creative
                  assets, budgets, statuses and enhanced customer matching are
                  not included in this connection.
                </p>
                <p>
                  UTMs remain available for storefront attribution. With
                  marketing and data-sharing consent, enabled CAPI retains
                  click/browser IDs, event time, page URL and browser context.
                  Purchases use Shopify order facts and stable event IDs.
                </p>
                {status.data?.facts.length ? (
                  <div className="make-meta-table">
                    <table>
                      <caption>
                        Latest imported daily snapshots · account currency
                      </caption>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Level / name</th>
                          <th>Spend</th>
                          <th>Impressions</th>
                          <th>Clicks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {status.data.facts.map((r) => (
                          <tr
                            key={`${r.accountId}:${r.level}:${r.entityId}:${r.reportDate}`}
                          >
                            <td>{r.reportDate.slice(0, 10)}</td>
                            <td>
                              {r.level} ·{" "}
                              {String(
                                r.metrics.ad_name ??
                                  r.metrics.account_name ??
                                  r.entityId,
                              )}
                            </td>
                            <td>
                              {r.currency}{" "}
                              {String(r.metrics.spend ?? "Unknown")}
                            </td>
                            <td>
                              {String(r.metrics.impressions ?? "Unknown")}
                            </td>
                            <td>{String(r.metrics.clicks ?? "Unknown")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>
                    No imported report rows yet. An account without advertising
                    history can return an empty successful report.
                  </p>
                )}
              </div>
            </>
          ) : null}
          <div className="make-meta-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy || status.loading}
              onClick={() => void status.reload()}
            >
              Refresh saved status
            </button>
            {c?.connected && canManage ? (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Disconnect Make and stop new imports and conversion deliveries? Existing reports remain saved.",
                    )
                  )
                    void action("", undefined, "DELETE");
                }}
              >
                Disconnect Make
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

function MakeSettings({
  connection: c,
  action,
  busy,
}: {
  connection: Connection;
  action: Action;
  busy: boolean;
}) {
  const [reporting, setReporting] = useState(c.reportingEnabled);
  const [capi, setCapi] = useState(c.capiEnabled);
  const [funnel, setFunnel] = useState(c.funnelEvents);
  const [limit, setLimit] = useState(c.dailyEventLimit);
  const [overlap, setOverlap] = useState(false);
  return (
    <form
      className="make-meta-form"
      onSubmit={(e) => {
        e.preventDefault();
        void action(
          "/settings",
          {
            reportingEnabled: reporting,
            capiEnabled: capi,
            funnelEvents: funnel,
            dailyEventLimit: limit,
            overlapConfirmed: overlap,
          },
          "PATCH",
        );
      }}
    >
      <label className="make-meta-check">
        <input
          type="checkbox"
          checked={reporting}
          onChange={(e) => setReporting(e.target.checked)}
        />
        Import reports once daily
      </label>
      <label className="make-meta-check">
        <input
          type="checkbox"
          checked={capi}
          disabled={!c.capiTestedAt}
          onChange={(e) => setCapi(e.target.checked)}
        />
        Send permitted purchases through CAPI
      </label>
      {!c.capiTestedAt ? (
        <p>Complete the synthetic CAPI test before enabling live sharing.</p>
      ) : null}
      <label className="make-meta-check">
        <input
          type="checkbox"
          checked={funnel}
          onChange={(e) => setFunnel(e.target.checked)}
        />
        Also send PageView, ViewContent, AddToCart and InitiateCheckout (uses
        more credits)
      </label>
      <label>
        Maximum conversion attempts per UTC day
        <input
          type="number"
          min={1}
          max={10000}
          required
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
        />
      </label>
      {capi ? (
        <label className="make-meta-check">
          <input
            type="checkbox"
            required
            checked={overlap}
            onChange={(e) => setOverlap(e.target.checked)}
          />
          I have disabled other browser and server trackers for this pixel,
          including Shopify&apos;s native Meta tracking, to avoid duplicate
          conversions.
        </label>
      ) : null}
      <p>
        Metrico does not load a browser Meta pixel. The existing consent and
        withdrawal checks apply before every server delivery.
      </p>
      <button className="primary-button" disabled={busy || (capi && !overlap)}>
        Save automation settings
      </button>
    </form>
  );
}
