"use client";
import { useState } from "react";
import { launchFeatures } from "@/shared/config/features";
import { useSession } from "@/modules/session/SessionProvider";
import { getBillingState } from "@/modules/billing/billing.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { storeApi } from "@/shared/lib/store-api";
import { providerNames, type AdProvider } from "./conversions.api";
import styles from "./signals.module.css";

type Coverage = {
  denominator: number;
  clickId: number;
  browserId: number;
  email: number;
  phone: number;
  externalId: number;
  userAgent: number;
  ip: number;
};
type Fact = {
  eventName: string;
  status: string;
  reasonCode: string | null;
  total: number;
  lastDelivery: string | null;
  coverage: Coverage;
  browserReasonCode?: string | null;
  content?: {
    measured: number;
    observedItems: number;
    mappedItems: number;
    ambiguousItems: number;
  };
};
type SignalDestination = {
  deliveryMode?: "LIVE" | "SHADOW" | "PAUSED";
  id: string;
  name: string | null;
  active: boolean;
  enhancedMatching: boolean;
  funnelEvents: boolean;
  browserEvents?: boolean;
  overlapPolicy?: "UNCONFIRMED" | "OTHER_TRACKER" | "STRIDE_EXCLUSIVE";
  catalogId?: string | null;
};
type FunnelFact = {
  eventName: string;
  supported: boolean;
  collected: number;
  consented: number;
  withinDispatchWindow: number;
  queued: number;
  matchingMeasured: number;
  acknowledged: number;
  browserReported: number;
};
export type SignalHealth = {
  commercePurchases: number;
  enhancedMatchingApproved: boolean;
  providers: Array<{
    provider: AdProvider;
    purchases?: { orders: number; accepted: number; waiting: number; failed: number; notQueued: number };
    connection?: {
      status: string;
      tokenExpired?: boolean;
      permissionAvailable?: boolean;
      credentialSource?: string;
    };
    destinations: SignalDestination[];
    facts: Fact[];
    funnel?: FunnelFact[];
    catalogs?: Array<{ id: string; name: string }>;
  }>;
};
const labels = {
  clickId: "Ad click identifier",
  browserId: "Browser identifier",
  email: "Email",
  phone: "Phone",
  externalId: "Customer identifier",
  userAgent: "Browser context",
  ip: "Shopper network context",
} as const;
function countCoverage(facts: Fact[]) {
  return facts.reduce<Coverage>(
    (sum, f) => {
      for (const key of Object.keys(sum) as Array<keyof Coverage>)
        sum[key] += f.coverage[key];
      return sum;
    },
    {
      denominator: 0,
      clickId: 0,
      browserId: 0,
      email: 0,
      phone: 0,
      externalId: 0,
      userAgent: 0,
      ip: 0,
    },
  );
}
const reasons: Record<string, string> = {
  CHECKOUT_PROOF_UNAVAILABLE:
    "Customer matching needs a verified Shopify checkout relationship; permitted browser signals can still be shared.",
  SHOPIFY_MATCHING_API_UPGRADE_REQUIRED:
    "Update the Shopify connection API version to enable verified customer matching.",
  CONSENT_BLOCKED: "The shopper withdrew advertising permission.",
  WAITING_FOR_MATCH: "Waiting briefly for permitted matching information.",
  MISSING_MATCH_IDENTIFIER: "No permitted matching identifier is available.",
  CONNECTION_REAUTH_REQUIRED: "Reconnect this ad channel to resume sharing.",
  ENTITLEMENT_BLOCKED: "Your current plan does not include this ad channel.",
  PROVIDER_REJECTED:
    "The ad platform rejected the event. Review sharing activity.",
  PROVIDER_RETRY: "Metrico will retry a temporary delivery failure.",
  EVENT_EXPIRED: "The event expired before it could be sent.",
  INSTALLATION_REVOKED: "Sharing stopped for an older Shopify installation.",
};
const browserReasons: Record<string, string> = {
  EXISTING_META_BROWSER_TRACKER:
    "Another Meta browser script is present. Remove overlapping tracking before using the paired app embed.",
  META_SDK_UNAVAILABLE:
    "The Meta browser script could not load, for example because of an ad blocker.",
  META_SDK_TIMEOUT:
    "The Meta browser script did not load within the allowed time.",
  BROWSER_CONTEXT_BLOCKED:
    "Browser sharing was blocked on a private page or a URL containing unreviewed parameters.",
};

export function SignalQualityPanel() {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () =>
    getBillingState(store!.id),
  );
  const health = useApiResource(
    store && billing.data?.accessActive ? `signals:${store.id}` : null,
    () =>
      storeApi<SignalHealth>(store!.id, "/conversion-delivery/signal-health"),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const delivery = useApiResource(
    store && canManage && billing.data?.accessActive ? `delivery-health:${store.id}` : null,
    () => storeApi<{ items: Array<{ provider: AdProvider; eligible: number; acknowledged: number; shadow: number;
      pending: number; retrying: number; terminal: number; alerts: string[] }> }>(store!.id, "/conversion-delivery/delivery-health"),
  );
  async function update(
    id: string,
    enhancedMatching: boolean,
    funnelEvents: boolean,
    options: {
      browserEvents?: boolean;
      overlapPolicy?: SignalDestination["overlapPolicy"];
      catalogId?: string | null;
      deliveryMode?: SignalDestination["deliveryMode"];
    } = {},
  ) {
    if (!store || !canManage || busy) return;
    const storeId = store.id;
    setBusy(id);
    setMessage(null);
    try {
      await storeApi(
        storeId,
        `/conversion-delivery/destinations/${encodeURIComponent(id)}/signals`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ enhancedMatching, funnelEvents, ...options }),
        },
      );
      await health.reload();
      await delivery.reload();
      setMessage("Signal sharing settings updated.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Settings could not be updated. Try again.",
      );
    } finally {
      setBusy(null);
    }
  }
  if (!store || !billing.data?.accessActive) return null;
  return (
    <section id="signal-quality" className={styles.panel} aria-label="Conversion signal quality">
      <div className={styles.heading}>
        <div>
          <h2>Conversion signals</h2>
          <p>
            See what your connected ad platforms receive and where matching
            evidence is missing.
          </p>
        </div>
        <button
          className="secondary-button"
          disabled={health.loading}
          onClick={() => { void health.reload(); void delivery.reload(); }}
        >
          Refresh signals
        </button>
      </div>
      {message ? <p role="status">{message}</p> : null}
      {health.error ? (
        <StatePanel
          tone="error"
          title="Signal quality is unavailable"
          description={health.error}
          action={
            <button
              className="secondary-button"
              onClick={() => void health.reload()}
            >
              Try again
            </button>
          }
        />
      ) : health.loading && !health.data ? (
        <p role="status">Loading conversion signals…</p>
      ) : null}
      {canManage && delivery.error ? <StatePanel tone="error" title="Delivery monitoring is unavailable" description={delivery.error} action={<button className="secondary-button" onClick={() => void delivery.reload()}>Retry delivery check</button>} /> : null}
      {health.data ? (
        <p>
          {health.data.commercePurchases} Shopify purchases recorded in the last
          30 days. Delivery counts can differ because of consent, identifiers
          and enabled destinations.
        </p>
      ) : null}
      <div className={styles.providers}>
        {health.data?.providers?.filter((p) => launchFeatures.googleAds || p.provider !== "GOOGLE_ADS").map((provider) => {
          const purchases = provider.facts.filter(
            (f) => f.eventName === "PURCHASE",
          );
          const coverage = countCoverage(purchases);
          const sent = purchases
            .filter((f) => f.status === "DELIVERED")
            .reduce((n, f) => n + f.total, 0);
          const total = purchases.filter(f => f.status !== "SKIPPED").reduce((n, f) => n + f.total, 0);
          const connected = provider.destinations.some((d) => d.active);
          const sharing = provider.destinations.some(d => d.active && (d.deliveryMode ?? "LIVE") === "LIVE");
          const preview = provider.destinations.some(d => d.active && d.deliveryMode === "SHADOW");
          const failures = provider.facts.filter((f) => f.reasonCode && f.status !== "SKIPPED");
          const operationalIssue = Boolean(delivery.data?.items.find(item => item.provider === provider.provider)?.alerts.length);
          const monitoringUnavailable = canManage && Boolean(delivery.error);
          const browserIssue = provider.facts.some((f) => f.browserReasonCode);
          const connectionIssue =
            provider.connection &&
            (provider.connection.tokenExpired ||
              provider.connection.permissionAvailable === false ||
              !["ACTIVE", "NOT_CONNECTED"].includes(
                provider.connection.status,
              ));
          const latest = provider.facts
            .flatMap((f) => (f.lastDelivery ? [f.lastDelivery] : []))
            .sort()
            .at(-1);
          const content = provider.facts.reduce(
            (sum, f) => ({
              measured: sum.measured + (f.content?.measured ?? 0),
              observedItems:
                sum.observedItems + (f.content?.observedItems ?? 0),
              mappedItems: sum.mappedItems + (f.content?.mappedItems ?? 0),
              ambiguousItems:
                sum.ambiguousItems + (f.content?.ambiguousItems ?? 0),
            }),
            {
              measured: 0,
              observedItems: 0,
              mappedItems: 0,
              ambiguousItems: 0,
            },
          );
          return (
            <article key={provider.provider} className={styles.provider}>
              <div className={styles.heading}>
                <h3>{providerNames[provider.provider]}</h3>
                <StatusBadge
                  status={
                    failures.length || connectionIssue || browserIssue || operationalIssue
                      ? "Needs attention"
                      : monitoringUnavailable ? "Delivery check unavailable" : sharing
                        ? "Sharing active"
                        : preview ? "Preview only" : connected ? "Sharing paused" : "Not sharing"
                  }
                  tone={
                    failures.length || connectionIssue || browserIssue || operationalIssue || monitoringUnavailable
                      ? "warn"
                      : sharing
                        ? "good"
                        : "neutral"
                  }
                />
              </div>
              <p>
                {sent} of {total} queued purchases acknowledged by the platform
                in the last 30 days.
              </p>
              {delivery.data?.items.filter(item => item.provider === provider.provider).map(item => (
                <div key={item.provider}>
                  <p>{item.acknowledged} of {item.eligible} recorded eligible events acknowledged. {item.shadow} preview events were not sent.</p>
                  <p>{item.pending + item.retrying} events waiting; {item.terminal} terminal failures.</p>
                  {item.alerts.length ? <p role="status">Delivery needs attention. Review waiting events, failures and connection permissions.</p> : null}
                </div>
              ))}
              {connectionIssue ? (
                <p>
                  Reconnect this ad channel or review its sharing permissions.
                </p>
              ) : null}
              <dl className={styles.coverage}>
                {Object.entries(labels)
                  .filter(
                    ([key]) =>
                      provider.provider !== "GOOGLE_ADS" ||
                      !["browserId", "externalId", "userAgent", "ip"].includes(
                        key,
                      ),
                  )
                  .map(([key, label]) => {
                    const count = coverage[key as keyof typeof labels];
                    return (
                      <div key={key}>
                        <dt>{label}</dt>
                        <dd>
                          {coverage.denominator
                            ? `${Math.round((count / coverage.denominator) * 100)}%`
                            : "No measured events"}
                          <small>
                            {count} / {coverage.denominator}
                          </small>
                        </dd>
                      </div>
                    );
                  })}
              </dl>
              <p className={styles.note}>
                Coverage describes available identifiers on delivery attempts.
                It does not measure whether the platform matched a customer.
              </p>
              {provider.provider !== "GOOGLE_ADS" ? (
                <>
                  <h4>Product signals</h4>
                  <p>
                    {content.measured
                      ? `${content.mappedItems} of ${content.observedItems} observed item lines have an exact selected-catalog identifier.`
                      : "Product coverage will appear after a delivery is prepared."}
                  </p>
                  {content.ambiguousItems ? (
                    <p>
                      {content.ambiguousItems} item lines have conflicting
                      catalog mappings. Confirm their mapping before they can be
                      shared.
                    </p>
                  ) : null}
                  <p className={styles.note}>
                    Missing catalog identifiers are omitted. Purchase items come
                    from Shopify orders; funnel prices describe observed
                    storefront activity.
                  </p>
                </>
              ) : null}
              {provider.funnel?.length ? (
                <div className={styles.tableScroll}>
                  <table>
                    <caption>Storefront delivery stages · last 30 days</caption>
                    <thead>
                      <tr>
                        <th scope="col">Event</th>
                        <th scope="col">Collected</th>
                        <th scope="col">Advertising permitted</th>
                        <th scope="col">Queued</th>
                        <th scope="col">Matching prepared</th>
                        <th scope="col">Acknowledged</th>
                      </tr>
                    </thead>
                    <tbody>
                      {provider.funnel.map((f) => (
                        <tr key={f.eventName}>
                          <th scope="row">
                            {f.eventName.toLowerCase().replaceAll("_", " ")}
                          </th>
                          <td>{f.collected}</td>
                          <td>{f.consented}</td>
                          <td>{f.supported ? f.queued : "Unsupported"}</td>
                          <td>{f.supported ? f.matchingMeasured : "—"}</td>
                          <td>{f.supported ? f.acknowledged : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className={styles.note}>
                    Counts cover retained events collected during this
                    installation, including visits with analytics permission
                    only. Unobserved visits cannot be counted. Redaction and
                    shorter raw retention can reduce available history. Queued
                    counts are unique events across destinations. New funnel
                    deliveries have a 48-hour dispatch window.
                  </p>
                  {provider.provider === "META" ? (
                    <p>
                      {provider.funnel.reduce(
                        (n, f) => n + f.browserReported,
                        0,
                      )}{" "}
                      paired browser SDK calls reported. This does not prove
                      browser receipt.
                    </p>
                  ) : null}
                </div>
              ) : null}
              {latest ? (
                <p>
                  Last successful delivery:{" "}
                  <time dateTime={latest}>
                    {new Date(latest).toLocaleString()}
                  </time>
                </p>
              ) : (
                <p>No successful delivery recorded yet.</p>
              )}
              {failures.length ? (
                <ul>
                  {failures.map((f, index) => (
                    <li key={`${f.reasonCode}:${index}`}>
                      {reasons[f.reasonCode!] ??
                        "Review sharing activity for details."}{" "}
                      ({f.total} events)
                    </li>
                  ))}
                </ul>
              ) : null}
              {provider.facts.some((f) => f.browserReasonCode) ? (
                <>
                  <h4>Browser pairing attention</h4>
                  <ul>
                    {Object.entries(browserReasons).map(([code, label]) => {
                      const count = provider.facts
                        .filter((f) => f.browserReasonCode === code)
                        .reduce((n, f) => n + f.total, 0);
                      return count ? (
                        <li key={code}>
                          {label} ({count} events)
                        </li>
                      ) : null;
                    })}
                  </ul>
                </>
              ) : null}
              {provider.destinations
                .filter((d) => d.active)
                .map((destination) => (
                  <div className={styles.settings} key={destination.id}>
                    {canManage ? (
                      <>
                        <label className={styles.selectLabel}>
                          Event sharing
                          <select value={destination.deliveryMode ?? "LIVE"} disabled={Boolean(busy)}
                            onChange={event => void update(destination.id, destination.enhancedMatching, destination.funnelEvents,
                              { deliveryMode: event.target.value as SignalDestination["deliveryMode"] })}>
                            <option value="LIVE">Send live events</option>
                            <option value="SHADOW">Preview without live sending</option>
                            <option value="PAUSED">Pause live sharing</option>
                          </select>
                        </label>
                        <p className={styles.note}>Preview records eligible events without sending them. Paused sharing holds live deliveries. Explicit checkout tests remain separate.</p>
                        <label>
                          <input
                            type="checkbox"
                            checked={destination.enhancedMatching}
                            disabled={
                              Boolean(busy) ||
                              !health.data?.enhancedMatchingApproved
                            }
                            onChange={(event) =>
                              void update(
                                destination.id,
                                event.target.checked,
                                destination.funnelEvents,
                              )
                            }
                          />{" "}
                          Share permitted Shopify customer matching data
                        </label>
                        {provider.provider !== "GOOGLE_ADS" ? (
                          <label>
                            <input
                              type="checkbox"
                              checked={destination.funnelEvents}
                              disabled={Boolean(busy)}
                              onChange={(event) =>
                                void update(
                                  destination.id,
                                  destination.enhancedMatching,
                                  event.target.checked,
                                  destination.browserEvents &&
                                    !event.target.checked
                                    ? { browserEvents: false }
                                    : {},
                                )
                              }
                            />{" "}
                            Share storefront funnel events
                          </label>
                        ) : null}
                        <label className={styles.selectLabel}>
                          Tracking ownership
                          <select
                            disabled={Boolean(busy)}
                            value={destination.overlapPolicy ?? "UNCONFIRMED"}
                            onChange={(event) =>
                              void update(
                                destination.id,
                                destination.enhancedMatching,
                                destination.funnelEvents,
                                {
                                  overlapPolicy: event.target
                                    .value as SignalDestination["overlapPolicy"],
                                  ...(event.target.value !== "STRIDE_EXCLUSIVE"
                                    ? { browserEvents: false }
                                    : {}),
                                },
                              )
                            }
                          >
                            <option value="UNCONFIRMED">
                              I have not reviewed other trackers
                            </option>
                            <option value="OTHER_TRACKER">
                              Another integration shares these events
                            </option>
                            <option value="STRIDE_EXCLUSIVE">
                              Metrico owns sharing for this destination
                            </option>
                          </select>
                        </label>
                        {provider.provider === "META" ? (
                          <label>
                            <input
                              type="checkbox"
                              checked={destination.browserEvents ?? false}
                              disabled={
                                Boolean(busy) ||
                                !destination.funnelEvents ||
                                destination.overlapPolicy !== "STRIDE_EXCLUSIVE"
                              }
                              onChange={(event) =>
                                void update(
                                  destination.id,
                                  destination.enhancedMatching,
                                  destination.funnelEvents,
                                  { browserEvents: event.target.checked },
                                )
                              }
                            />{" "}
                            Pair Meta storefront browser and server events
                          </label>
                        ) : null}
                        {provider.provider !== "GOOGLE_ADS" ? (
                          <label className={styles.selectLabel}>
                            Product catalog
                            <select
                              value={destination.catalogId ?? ""}
                              disabled={Boolean(busy)}
                              onChange={(event) =>
                                void update(
                                  destination.id,
                                  destination.enhancedMatching,
                                  destination.funnelEvents,
                                  { catalogId: event.target.value || null },
                                )
                              }
                            >
                              <option value="">No catalog selected</option>
                              {provider.catalogs?.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <p>Event sharing: {destination.deliveryMode === "SHADOW" ? "Preview only" : destination.deliveryMode === "PAUSED" ? "Paused" : "Live"}</p>
                        <p>
                          {destination.enhancedMatching
                            ? "Enhanced matching active"
                            : "Enhanced matching off"}
                        </p>
                        {provider.provider !== "GOOGLE_ADS" ? (
                          <p>
                            Storefront funnel sharing{" "}
                            {destination.funnelEvents ? "on" : "off"}
                          </p>
                        ) : null}
                        <p>
                          Tracking ownership:{" "}
                          {destination.overlapPolicy === "STRIDE_EXCLUSIVE"
                            ? "Metrico"
                            : destination.overlapPolicy === "OTHER_TRACKER"
                              ? "Another integration"
                              : "Review needed"}
                        </p>
                        {destination.browserEvents ? (
                          <p>Meta storefront pairing active</p>
                        ) : null}
                      </>
                    )}
                    {destination.overlapPolicy !== "STRIDE_EXCLUSIVE" ? (
                      <p className={styles.note}>
                        Review Shopify native integrations, theme scripts and
                        other tracking apps. They use different event IDs and
                        can count the same action separately. Metrico does not
                        switch them off automatically.
                      </p>
                    ) : null}
                    {provider.provider === "META" ? (
                      <p className={styles.note}>
                        Browser pairing requires the Metrico browser signals app
                        embed in your live theme. In Shopify, open Online Store → Themes → Customize → App embeds, enable Metrico browser signals and save. Return here to verify collection and pairing. It covers page views, product
                        views and cart additions. Checkout and Purchase remain
                        server-side. Existing Meta browser scripts and sensitive
                        page context prevent pairing.
                      </p>
                    ) : null}
                    {provider.provider !== "GOOGLE_ADS" ? (
                      <p className={styles.note}>
                        Choose the synced catalog linked to this destination in
                        the ad platform. Only exact mappings are shared; Metrico
                        cannot infer the platform’s catalog association.
                      </p>
                    ) : null}
                    {!health.data?.enhancedMatchingApproved ? (
                      <p className={styles.note}>
                        Customer matching is awaiting Shopify protected customer
                        data approval.
                      </p>
                    ) : null}
                  </div>
                ))}
            </article>
          );
        })}
      </div>
      <p className={styles.note}>
        Completed Shopify checkouts count as purchases, including cash on delivery. Order revenue and estimated profit are adjusted for recorded cancellations, returns and refunds. Checkout completion does not confirm collected payment.
      </p>
      <p className={styles.note}>
        Shopify remains the source of purchase truth. Metrico uses observed,
        consented evidence. Other tracking apps and native platform integrations
        may count events separately.
      </p>
    </section>
  );
}

type AcquisitionReport = {
  truncated: boolean;
  items: Array<{
    channel: string;
    provider: string | null;
    paid: boolean | null;
    touches: number;
    exactAdTouches: number;
    campaigns?: Array<{
      campaignId: string;
      adSetId: string | null;
      adId: string | null;
      touches: number;
    }>;
  }>;
};
export function AcquisitionPanel() {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () =>
    getBillingState(store!.id),
  );
  const report = useApiResource(
    store && billing.data?.accessActive ? `acquisition:${store.id}` : null,
    () =>
      storeApi<AcquisitionReport>(
        store!.id,
        "/conversion-delivery/acquisition",
      ),
  );
  const [channel, setChannel] = useState("");
  if (!store || !billing.data?.accessActive) return null;
  const channels = [
    ...new Set(report.data?.items?.map((item) => item.channel) ?? []),
  ];
  return (
    <section
      className={styles.panel}
      aria-label="Observed acquisition channels"
    >
      <div className={styles.heading}>
        <div>
          <h2>How visitors arrive</h2>
          <p>
            Observed touch history across paid, organic, email and referral
            visits in the last 30 days.
          </p>
        </div>
        <label>
          Channel
          <select
            value={channel}
            onChange={(event) => setChannel(event.target.value)}
          >
            <option value="">All channels</option>
            {channels.map((c) => (
              <option key={c} value={c}>
                {c.toLowerCase().replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </div>
      {report.error ? (
        <StatePanel
          tone="error"
          title="Acquisition evidence is unavailable"
          description={report.error}
          action={
            <button
              className="secondary-button"
              onClick={() => void report.reload()}
            >
              Try again
            </button>
          }
        />
      ) : null}
      {report.loading && !report.data ? (
        <p role="status">Loading acquisition channels…</p>
      ) : report.data?.items?.length === 0 ? (
        <p>
          Channels will appear after Metrico records permitted storefront visits.
        </p>
      ) : null}
      <div className={styles.tableScroll}>
        <table>
          <caption>Observed acquisition touches by channel and source</caption>
          <thead>
            <tr>
              <th scope="col">Channel</th>
              <th scope="col">Source</th>
              <th scope="col">Touches</th>
              <th scope="col">Exact ad evidence</th>
            </tr>
          </thead>
          <tbody>
            {report.data?.items
              ?.filter((item) => !channel || item.channel === channel)
              .map((item) => (
                <tr key={`${item.channel}:${item.provider}:${item.paid}`}>
                  <td>
                    {item.channel.toLowerCase().replaceAll("_", " ")}
                    {item.channel === "OTHER" && item.paid ? " (paid)" : ""}
                  </td>
                  <td>
                    {item.provider?.toLowerCase() ??
                      (item.channel === "DIRECT" ? "Direct" : "Unknown")}
                  </td>
                  <td>{item.touches}</td>
                  <td>
                    {item.exactAdTouches}
                    {item.campaigns?.length ? (
                      <details>
                        <summary>View exact ad evidence</summary>
                        <ul>
                          {item.campaigns.map((c) => (
                            <li key={`${c.campaignId}:${c.adSetId}:${c.adId}`}>
                              Campaign {c.campaignId}
                              {c.adSetId ? ` · Ad set ${c.adSetId}` : ""}
                              {c.adId ? ` · Ad ${c.adId}` : ""}: {c.touches}{" "}
                              touches
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        {report.data?.truncated
          ? "Showing the latest 10,000 observed touches. "
          : ""}
        Touches are visits in a journey, not unique customers or proof an ad
        caused a sale. Google click evidence without a confirmed channel appears
        as other paid traffic.
      </p>
    </section>
  );
}


