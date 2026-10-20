"use client";

import Link from "next/link";
import { useState } from "react";
import {
  formatChange,
  formatPercent,
} from "@/modules/analytics/analytics.formatters";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import {
  getPixelAttributionMetaAds,
  getPixelAttributionPaths,
  getPixelAttributionSources,
  getPixelMappingEvidence,
} from "../pixel-attribution.api";
import { pixelLiveRange } from "../pixel-live-range";
import type {
  PixelAttributionList,
  PixelAttributionPaths,
  PixelMappingEvidence,
  PixelMappingEvidenceTargetType,
} from "../pixel-attribution.types";

const PAGE_SIZE = 50;

type AttributionTab = "CHANNELS" | "META_ADS" | "PATHS" | "MAPPING";
type SourceRow = PixelAttributionList["items"][number];

export function AttributionScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [tab, setTab] = useState<AttributionTab>("CHANNELS");
  const [page, setPage] = useState(1);
  const [targetType, setTargetType] =
    useState<PixelMappingEvidenceTargetType>("PRODUCT");

  const pixel = store?.pixelInstallation ?? null;
  const installed = pixel?.status === "ACTIVE";
  const range = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const rangeKey = `${range.from}:${range.to}`;
  const billing = useApiResource(
    storeId ? `billing:attribution:${storeId}` : null,
    () => getBillingState(storeId!),
  );
  const advancedAllowed = Boolean(
    billing.data?.accessActive && billing.data.entitlements.advancedAttribution,
  );

  // Source rows remain loaded because the provider summary is useful in every attribution view.
  const sources = useApiResource<PixelAttributionList>(
    storeId && installed
      ? `pixel-attribution-sources:${storeId}:${tab === "CHANNELS" ? page : 1}:${rangeKey}`
      : null,
    () =>
      getPixelAttributionSources(storeId!, {
        ...range,
        page: tab === "CHANNELS" ? page : 1,
        limit: PAGE_SIZE,
      }),
  );
  const metaAds = useApiResource<PixelAttributionList>(
    storeId && installed && tab === "META_ADS"
      ? `pixel-attribution-meta:${storeId}:${page}:${rangeKey}`
      : null,
    () =>
      getPixelAttributionMetaAds(storeId!, {
        ...range,
        page,
        limit: PAGE_SIZE,
      }),
  );
  const paths = useApiResource<PixelAttributionPaths>(
    storeId && installed && advancedAllowed && tab === "PATHS"
      ? `pixel-attribution-paths:${storeId}:${page}:${rangeKey}`
      : null,
    () =>
      getPixelAttributionPaths(storeId!, { ...range, page, limit: PAGE_SIZE }),
  );
  const mapping = useApiResource<PixelMappingEvidence>(
    storeId && installed && advancedAllowed && tab === "MAPPING"
      ? `pixel-mapping-evidence:${storeId}:${targetType}:${page}:${rangeKey}`
      : null,
    () =>
      getPixelMappingEvidence(storeId!, targetType, {
        ...range,
        page,
        limit: PAGE_SIZE,
      }),
  );

  if (!store) return null;

  const active =
    tab === "CHANNELS"
      ? sources
      : tab === "META_ADS"
        ? metaAds
        : tab === "PATHS"
          ? paths
          : mapping;
  const availability = active.data?.dataQuality ?? sources.data?.dataQuality;
  const pagination = active.data?.pagination;
  const totalPages = pagination
    ? Math.max(1, Math.ceil(pagination.total / Math.max(1, pagination.limit)))
    : 1;
  const sourceRows = sources.data?.items ?? [];
  const lastRolledUpAt =
    active.data?.dataQuality?.lastRolledUpAt ??
    sources.data?.dataQuality?.lastRolledUpAt;

  return (
    <div className="feature-page attribution-page">
      <PageHeader
        eyebrow="Storefront attribution"
        title="Attribution"
        description="Compare observed traffic sources and exact Meta-ad touches before Shopify-linked purchases. Journey evidence is descriptive; it does not claim causal lift or replace Shopify commerce truth."
        actions={
          <>
            <Link className="primary-button" href="/app/behavior/sessions">
              Inspect sessions
            </Link>
            <Link className="secondary-button" href="/app/ads">
              Open Marketing
            </Link>
            <Link className="secondary-button" href="/app/mappings">
              Mapping review
            </Link>
            <button
              className="secondary-button"
              type="button"
              disabled={!installed || active.loading}
              onClick={() => void active.reload()}
            >
              {active.loading ? "Refreshing…" : "Refresh"}
            </button>
          </>
        }
      />

      <nav
        className="analytics-subnav storefront-local-nav"
        aria-label="Storefront views"
      >
        <Link href="/app/behavior">Overview</Link>
        <Link href="/app/behavior/sessions">Sessions</Link>
        <Link className="active" href="/app/attribution">
          Attribution
        </Link>
      </nav>

      {installed && availability && availability.state !== "READY" ? (
        <StatePanel
          eyebrow="ATTRIBUTION AVAILABILITY"
          title="Some attribution data is unavailable."
          description={
            availability.limitations.join(" ") ||
            "The attribution rollup is not ready for the selected period."
          }
        />
      ) : null}

      {!installed ? (
        <StatePanel
          eyebrow="METRICO PIXEL REQUIRED"
          title="Install Metrico Pixel before using journey attribution."
          description={
            pixel?.lastError ??
            "Attribution is built from first-party journey touches joined to exact non-test, non-cancelled Shopify orders."
          }
          action={
            <Link className="primary-button" href="/app/integrations">
              Open Pixel setup
            </Link>
          }
        />
      ) : null}

      {installed ? (
        <>
          <section className="v1-context-bar attribution-context-bar">
            <div className="v1-context-main">
              <SourceBadge source="STRIDE" label="First-party journey" />
              <strong>Observed provider and source journeys</strong>
              <span>
                {range.from} → {range.to} · last storefront event{" "}
                {relativeTime(pixel?.lastEventAt)}
              </span>
            </div>
            <div className="v1-context-caveat">
              <span>Journey rollup {relativeTime(lastRolledUpAt)}</span>
            </div>
          </section>

          <section
            className="attribution-provider-grid"
            aria-label="Paid source attribution summary"
          >
            <ProviderSummary
              provider="meta"
              label="Meta"
              icon="M"
              rows={providerRows(sourceRows, ["META", "FACEBOOK", "INSTAGRAM"])}
            />
            <ProviderSummary
              provider="tiktok"
              label="TikTok"
              icon="♪"
              rows={providerRows(sourceRows, ["TIKTOK"])}
            />
            <ProviderSummary
              provider="google"
              label="Google"
              icon="G"
              rows={providerRows(sourceRows, ["GOOGLE", "GOOGLE_ADS"])}
            />
          </section>

          <section className="v1-data-surface attribution-surface">
            <div
              className="inventory-filter-row px-4 py-3"
              aria-label="Attribution view"
            >
              <button
                className={
                  tab === "CHANNELS" ? "filter-chip active" : "filter-chip"
                }
                type="button"
                onClick={() => changeTab("CHANNELS")}
              >
                Channels & sources
              </button>
              <button
                className={
                  tab === "META_ADS" ? "filter-chip active" : "filter-chip"
                }
                type="button"
                onClick={() => changeTab("META_ADS")}
              >
                Exact Meta ads
              </button>
              <button
                className={
                  tab === "PATHS" ? "filter-chip active" : "filter-chip"
                }
                type="button"
                disabled={!advancedAllowed}
                title={!advancedAllowed ? "Pro feature" : undefined}
                onClick={() => changeTab("PATHS")}
              >
                Journey paths{advancedAllowed ? "" : " · Pro"}
              </button>
              <button
                className={
                  tab === "MAPPING" ? "filter-chip active" : "filter-chip"
                }
                type="button"
                disabled={!advancedAllowed}
                title={!advancedAllowed ? "Pro feature" : undefined}
                onClick={() => changeTab("MAPPING")}
              >
                Mapping evidence{advancedAllowed ? "" : " · Pro"}
              </button>
            </div>

            {billing.error ? (
              <StatePanel
                tone="error"
                eyebrow="PLAN ACCESS"
                title="Metrico could not verify advanced attribution access."
                description={billing.error}
                action={
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => void billing.reload()}
                  >
                    Retry plan status
                  </button>
                }
              />
            ) : null}
            {billing.data && billing.data.accessActive && !advancedAllowed ? (
              <StatePanel
                eyebrow="PRO"
                title="Journey paths and Pixel-assisted mapping evidence are available on Pro."
                description="Source-level and exact-ad attribution remain available. Pro adds cross-session path analysis and first-party Product × Ads mapping evidence."
              />
            ) : null}

            {active.error ? (
              <StatePanel
                tone="error"
                title={`${tabTitle(tab)} could not be loaded.`}
                description={active.error}
                action={
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => void active.reload()}
                  >
                    Retry
                  </button>
                }
              />
            ) : null}
            {active.loading && !active.data ? (
              <div className="v1-table-skeleton">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            ) : null}

            {tab === "CHANNELS" && sources.data ? (
              <SourceAttributionTable data={sources.data} />
            ) : null}
            {tab === "META_ADS" && metaAds.data ? (
              <ExactMetaAttributionTable data={metaAds.data} />
            ) : null}
            {tab === "PATHS" && paths.data ? (
              <PathTable data={paths.data} />
            ) : null}
            {tab === "MAPPING" && mapping.data ? (
              <MappingEvidenceTable
                data={mapping.data}
                targetType={targetType}
                onTargetType={(next) => {
                  setTargetType(next);
                  setPage(1);
                }}
              />
            ) : null}

            {pagination ? (
              <Pagination
                page={page}
                total={pagination.total}
                totalPages={totalPages}
                onPage={setPage}
              />
            ) : null}
          </section>

          {active.data?.methodology ? (
            <section className="v1-source-footer">
              <div>
                <span>Interpretation boundary</span>
                <strong>{active.data.methodology.interpretation}</strong>
                <small>{active.data.methodology.purchaseTruth}</small>
              </div>
              <div className="flex flex-wrap gap-2">
                <SourceBadge source="STRIDE" label="Observed journey" />
                <SourceBadge source="SHOPIFY" label="Purchase truth" />
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );

  function changeTab(next: AttributionTab) {
    if ((next === "PATHS" || next === "MAPPING") && !advancedAllowed) return;
    setTab(next);
    setPage(1);
  }
}

function ProviderSummary({
  provider,
  label,
  icon,
  rows,
}: {
  provider: "meta" | "tiktok" | "google";
  label: string;
  icon: string;
  rows: SourceRow[];
}) {
  const available = rows.length > 0;
  const labels = rows.map((row) =>
    sourceLabel(row.source ?? row.dimensionKey.replace(/^source:/, "")),
  );
  return (
    <article
      className={`attribution-provider-card attribution-provider-${provider}`}
    >
      <div className="attribution-provider-identity">
        <i aria-hidden="true">{icon}</i>
        <div>
          <span>Observed source</span>
          <strong>{label}</strong>
        </div>
      </div>
      <div className="attribution-provider-metrics">
        <div>
          <span>Source rows</span>
          <strong>
            {available ? formatNumber(rows.length) : "Unavailable"}
          </strong>
        </div>
        <div>
          <span>Metrics</span>
          <strong>{available ? "Source-level" : "Unavailable"}</strong>
        </div>
        <div>
          <span>Overlap</span>
          <strong>{available ? "Not summed" : "Unavailable"}</strong>
        </div>
      </div>
      {available ? (
        <p className="mt-3 text-xs opacity-70">
          {labels.join(" · ")}. Source rows can overlap across the same journey,
          so Metrico does not infer unique provider totals in the browser.
        </p>
      ) : null}
    </article>
  );
}

function providerRows(rows: SourceRow[], aliases: string[]) {
  const normalized = new Set(aliases.map((value) => value.toUpperCase()));
  return rows.filter((item) =>
    normalized.has(
      (item.source ?? item.dimensionKey.replace(/^source:/, "")).toUpperCase(),
    ),
  );
}

function SourceAttributionTable({ data }: { data: PixelAttributionList }) {
  if (!data.items.length)
    return (
      <StatePanel
        title="No source attribution is available for this period."
        description="Rows appear after first-party sessions are rolled up and eligible Shopify purchases can be linked."
      />
    );
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead>
          <tr>
            <th>Source</th>
            <th>Touched sessions</th>
            <th>Linked purchases</th>
            <th>Touch → purchase</th>
            <th>First touch</th>
            <th>Last touch</th>
            <th>Assists</th>
            <th>Cross-session</th>
            <th>Avg journey</th>
            <th>vs prior purchases</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => {
            const source =
              item.source ?? item.dimensionKey.replace(/^source:/, "");
            return (
              <tr key={item.dimensionKey}>
                <td>
                  <div className="v1-table-primary">
                    <strong>{sourceLabel(source)}</strong>
                    <span>Observed first-party source</span>
                  </div>
                </td>
                <td>{formatNumber(item.current.touchedSessions)}</td>
                <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
                <td>{formatPercent(item.current.touchToPurchaseRate)}</td>
                <td>{formatNumber(item.current.firstTouchPurchaseSessions)}</td>
                <td>{formatNumber(item.current.lastTouchPurchaseSessions)}</td>
                <td>{formatNumber(item.current.assistedPurchaseSessions)}</td>
                <td>
                  {formatNumber(item.current.crossSessionPurchaseSessions)}
                </td>
                <td>
                  {formatDuration(item.current.averageJourneyToPurchaseMs)}
                </td>
                <td>{formatChange(item.change.linkedPurchaseSessions)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ExactMetaAttributionTable({ data }: { data: PixelAttributionList }) {
  if (!data.items.length)
    return (
      <StatePanel
        title="No exact Meta-ad attribution evidence yet."
        description="Exact-ad rows appear when first-party journey touches resolve to a synced Meta ad and an eligible Shopify purchase."
      />
    );
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead>
          <tr>
            <th>Meta ad</th>
            <th>Touched sessions</th>
            <th>Linked purchases</th>
            <th>Touch → purchase</th>
            <th>First touch</th>
            <th>Last touch</th>
            <th>Assists</th>
            <th>Cross-session</th>
            <th>Avg journey</th>
            <th>vs prior purchases</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.dimensionKey}>
              <td>
                <div className="v1-table-primary">
                  <strong>
                    {item.ad?.name ??
                      item.metaAdExternalId ??
                      "Unresolved Meta ad"}
                  </strong>
                  <span>{item.metaAdExternalId ?? item.dimensionKey}</span>
                </div>
              </td>
              <td>{formatNumber(item.current.touchedSessions)}</td>
              <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
              <td>{formatPercent(item.current.touchToPurchaseRate)}</td>
              <td>{formatNumber(item.current.firstTouchPurchaseSessions)}</td>
              <td>{formatNumber(item.current.lastTouchPurchaseSessions)}</td>
              <td>{formatNumber(item.current.assistedPurchaseSessions)}</td>
              <td>{formatNumber(item.current.crossSessionPurchaseSessions)}</td>
              <td>{formatDuration(item.current.averageJourneyToPurchaseMs)}</td>
              <td>{formatChange(item.change.linkedPurchaseSessions)}</td>
              <td>
                {item.ad ? (
                  <Link
                    className="row-action"
                    href={`/app/ads/ads/${item.ad.id}`}
                  >
                    Inspect ad ↗
                  </Link>
                ) : (
                  ""
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PathTable({ data }: { data: PixelAttributionPaths }) {
  if (!data.items.length)
    return (
      <StatePanel
        title="No journey paths have been rolled up yet."
        description="Session paths are observed source sequences. Purchase-journey paths remain descriptive rather than causal attribution."
      />
    );
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead>
          <tr>
            <th>Observed path</th>
            <th>Kind</th>
            <th>Sessions</th>
            <th>Linked purchases</th>
            <th>Purchase rate</th>
            <th>Cross-session</th>
            <th>Avg journey</th>
            <th>vs prior purchases</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.path}>
              <td>
                <div className="v1-table-primary">
                  <strong>{prettyPath(item.path)}</strong>
                  <span>
                    {item.current.kind === "PURCHASE_JOURNEY"
                      ? "Purchase-only sequence"
                      : "Observed session sequence"}
                  </span>
                </div>
              </td>
              <td>
                <StatusBadge
                  status={item.current.kind}
                  tone={
                    item.current.kind === "PURCHASE_JOURNEY"
                      ? "info"
                      : "neutral"
                  }
                />
              </td>
              <td>
                {item.current.kind === "PURCHASE_JOURNEY"
                  ? "—"
                  : formatNumber(item.current.sessions)}
              </td>
              <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
              <td>{formatPercent(item.current.purchaseRate)}</td>
              <td>{formatNumber(item.current.crossSessionPurchaseSessions)}</td>
              <td>{formatDuration(item.current.averageJourneyToPurchaseMs)}</td>
              <td>{formatChange(item.change.linkedPurchaseSessions)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MappingEvidenceTable({
  data,
  targetType,
  onTargetType,
}: {
  data: PixelMappingEvidence;
  targetType: PixelMappingEvidenceTargetType;
  onTargetType(next: PixelMappingEvidenceTargetType): void;
}) {
  return (
    <>
      <div className="v1-data-toolbar border-t border-[var(--v3-border)]">
        <div>
          <span>Observed association</span>
          <h2>
            {targetType === "PRODUCT" ? "Product" : "Collection"} mapping
            suggestions
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            className={
              targetType === "PRODUCT" ? "filter-chip active" : "filter-chip"
            }
            type="button"
            onClick={() => onTargetType("PRODUCT")}
          >
            Products
          </button>
          <button
            className={
              targetType === "COLLECTION" ? "filter-chip active" : "filter-chip"
            }
            type="button"
            onClick={() => onTargetType("COLLECTION")}
          >
            Collections
          </button>
        </div>
      </div>

      <div className="v1-context-bar mx-4 mb-4">
        <div className="v1-context-main">
          <strong>Suggestion criteria</strong>
          <span>
            ≥ {data.thresholds.minimumInteractedSessions} interacted sessions ·
            ≥ {formatPercent(data.thresholds.minimumViewRate)} view rate
          </span>
        </div>
        <div className="v1-context-caveat">
          <span>
            Suggestions are review-only and never activate mappings
            automatically.
          </span>
        </div>
      </div>

      {!data.items.length ? (
        <StatePanel
          title="No first-party mapping evidence exists for this target type yet."
          description="Exact Meta touch identity and exact Shopify entity interaction must coexist in rolled-up sessions before this evidence appears."
        />
      ) : (
        <div className="table-wrap">
          <table className="v1-analytics-table">
            <thead>
              <tr>
                <th>Meta ad</th>
                <th>Observed Shopify target</th>
                <th>Sessions</th>
                <th>Views</th>
                <th>Add to cart</th>
                <th>Linked purchases</th>
                <th>View rate</th>
                <th>Purchase rate</th>
                <th>Suggestion</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, index) => {
                const target =
                  item.product?.title ??
                  item.collection?.title ??
                  item.productExternalId ??
                  item.collectionExternalId ??
                  "Unresolved Shopify identity";
                return (
                  <tr key={`${item.ad?.metaAdId ?? "ad"}:${target}:${index}`}>
                    <td>
                      <div className="v1-table-primary">
                        <strong>
                          {item.ad?.name ?? "Unresolved synced ad"}
                        </strong>
                        <span>
                          {item.ad?.metaAdId ?? "No current Meta entity"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="v1-table-primary">
                        <strong>{target}</strong>
                        <span>
                          {item.existingMapping
                            ? `${item.existingMapping.isMerchantConfirmed ? "Merchant-confirmed" : "Existing"} ${titleCase(item.existingMapping.source)}`
                            : "No active matching mapping"}
                        </span>
                      </div>
                    </td>
                    <td>{formatNumber(item.evidence.interactedSessions)}</td>
                    <td>{formatNumber(item.evidence.viewedSessions)}</td>
                    <td>{formatNumber(item.evidence.addToCartSessions)}</td>
                    <td>
                      {formatNumber(item.evidence.linkedPurchaseSessions)}
                    </td>
                    <td>{formatPercent(item.evidence.viewRate)}</td>
                    <td>{formatPercent(item.evidence.linkedPurchaseRate)}</td>
                    <td>
                      <StatusBadge
                        status={item.suggestion.status}
                        tone={mappingSuggestionTone(item.suggestion.status)}
                      />
                    </td>
                    <td>
                      <Link className="row-action" href="/app/mappings">
                        Review mapping ↗
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="data-footnote">
        <strong>Boundary:</strong> first-party behavioral association is mapping
        evidence, not exclusive-target proof. Merchant-confirmed mappings remain
        authoritative.
      </div>
    </>
  );
}

function Pagination({
  page,
  total,
  totalPages,
  onPage,
}: {
  page: number;
  total: number;
  totalPages: number;
  onPage(page: number): void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-sm opacity-70">
        {formatNumber(total)} rows · page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <button
          className="secondary-button"
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        <button
          className="secondary-button"
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function tabTitle(tab: AttributionTab) {
  if (tab === "CHANNELS") return "Source attribution";
  if (tab === "META_ADS") return "Exact Meta-ad attribution";
  if (tab === "PATHS") return "Journey paths";
  return "Mapping evidence";
}

function sourceLabel(source: string) {
  if (source.toUpperCase() === "GOOGLE_ADS") return "Google Ads";
  if (source.toUpperCase() === "META") return "Meta";
  if (source.toUpperCase() === "TIKTOK") return "TikTok";
  if (source.toUpperCase() === "UTM") return "Campaign link";
  if (source.toUpperCase() === "REFERRER") return "Referring site";
  return titleCase(source);
}

function prettyPath(path: string) {
  return path
    .replace(/^SESSION:/, "")
    .replace(/^JOURNEY:/, "")
    .split(">")
    .map((part) => sourceLabel(part))
    .join(" → ");
}

function formatDuration(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  const minutes = value / 60_000;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  const hours = minutes / 60;
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} hr`;
  return `${(hours / 24).toFixed(1)} days`;
}

function mappingSuggestionTone(status: string) {
  if (status === "SUPPORTS_EXISTING") return "good" as const;
  if (status === "CONFLICTS_WITH_MERCHANT_MAPPING") return "danger" as const;
  if (status === "REVIEW_SUGGESTION") return "warn" as const;
  if (status === "POSSIBLE_SHARED_SCOPE") return "info" as const;
  return "neutral" as const;
}
