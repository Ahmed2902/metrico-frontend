"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useDemoData } from "@/modules/demo/DemoDataContext";
import { useSession } from "@/modules/session/SessionProvider";
import {
  getUnifiedAdvertisingOverview,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import type {
  UnifiedAnalyticsListQuery,
  UnifiedPaidEntityItem,
} from "@/modules/analytics/unified-analytics.types";
import {
  AnalyticsPeriodSelect,
  ANALYTICS_PERIOD_OPTIONS,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  currentAdvertisingProviderOptions,
  advertisingProviderFromQuery,
  type AdvertisingProviderFilter,
} from "./AdvertisingProviderScope";
import styles from "./marketing-workspace.module.css";

export { styles as marketingStyles };
export const channelName = (provider: string) =>
  ({
    ALL: "All channels",
    META: "Meta",
    TIKTOK: "TikTok",
    GOOGLE_ADS: "Google Ads",
  })[provider] ?? provider;

/** URL scope is shared by every marketing view, including back/forward navigation. */
export function useMarketingScope() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { store } = useSession();
  const { mode } = useDemoData();
  const provider =
    mode === "demo"
      ? "TIKTOK"
      : advertisingProviderFromQuery(params.get("provider"));
  const timeZone = store?.ianaTimezone ?? "UTC";
  const parsedPeriod = analyticsPeriodFromSearchParams(params, timeZone);
  const preset = ANALYTICS_PERIOD_OPTIONS.find(
    (option) => option.key === params.get("period"),
  );
  const period: AnalyticsPeriodSelection =
    preset && preset.key !== "CUSTOM"
      ? { ...parsedPeriod, key: preset.key, label: preset.label }
      : parsedPeriod;
  const accountId = params.get("accountId") || undefined;
  const currency = params.get("currency") || undefined;
  const request = { ...period.range, provider, accountId, currency };
  function update(
    values: Record<string, string | undefined>,
    clearHierarchy = false,
  ) {
    const next = new URLSearchParams(params.toString());
    // Hierarchy selection must not reset the campaign list's page or shrink it out from under the viewport.
    const hierarchy = ["campaignId", "groupId", "groupPage", "adPage"];
    if (!Object.keys(values).every((key) => hierarchy.includes(key)))
      next.delete("page");
    if ("campaignId" in values)
      for (const key of ["groupId", "groupPage", "adPage"]) next.delete(key);
    if ("groupId" in values) next.delete("adPage");
    if (clearHierarchy)
      for (const key of [
        "campaignId",
        "groupId",
        "ad",
        "accountId",
        "currency",
        "groupPage",
        "adPage",
      ])
        next.delete(key);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  }
  function changePeriod(value: AnalyticsPeriodSelection) {
    const next = applyAnalyticsPeriodToParams(
      new URLSearchParams(params.toString()),
      value,
    );
    next.set("period", value.key);
    next.delete("page");
    router.replace(`${pathname}?${next}`, { scroll: false });
  }
  function href(path: string, extra: Record<string, string | undefined> = {}) {
    const next = applyAnalyticsPeriodToParams(new URLSearchParams(), period);
    next.set("period", period.key);
    next.set("provider", provider);
    if (accountId) next.set("accountId", accountId);
    if (currency) next.set("currency", currency);
    for (const [key, value] of Object.entries(extra))
      if (value) next.set(key, value);
    return `${path}?${next}`;
  }
  return {
    store,
    mode,
    provider,
    timeZone,
    period,
    request,
    params,
    update,
    changePeriod,
    href,
  };
}
export type MarketingScope = ReturnType<typeof useMarketingScope>;

export function MarketingHeader({
  scope,
  title,
  description,
  refresh,
  busy = false,
}: {
  scope: MarketingScope;
  title: string;
  description: string;
  refresh(): void;
  busy?: boolean;
}) {
  const catalogRequest = { ...scope.period.range, provider: scope.provider };
  const catalog = useApiResource(
    scope.store
      ? `unified-advertising:${scope.store.id}:${unifiedRangeKey(catalogRequest)}`
      : null,
    () => getUnifiedAdvertisingOverview(scope.store!.id, catalogRequest),
  );
  const accounts = (catalog.data?.accounts ?? []).filter(
    (item) => scope.provider === "ALL" || item.provider === scope.provider,
  );
  const currencies = [
    ...new Set(
      accounts
        .map((item) => item.currency)
        .filter((code): code is string => Boolean(code)),
    ),
  ];
  return (
    <header className="workspace-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="workspace-controls">
        <select
          aria-label="Marketing channel"
          value={scope.provider}
          onChange={(event) =>
            scope.update({ provider: event.target.value }, true)
          }
        >
          {(scope.mode === "demo"
            ? ["TIKTOK"]
            : currentAdvertisingProviderOptions().map((item) => item.value)
          ).map((value) => (
            <option key={value} value={value}>
              {channelName(value)}
            </option>
          ))}
        </select>
        <AnalyticsPeriodSelect
          value={scope.period}
          timeZone={scope.timeZone}
          onChange={scope.changePeriod}
        />
        {accounts.length > 1 ? (
          <select
            aria-label="Marketing account"
            value={scope.request.accountId ?? ""}
            onChange={(event) =>
              scope.update({
                accountId: event.target.value,
                campaignId: undefined,
                groupId: undefined,
                ad: undefined,
              })
            }
          >
            <option value="">All accounts</option>
            {accounts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        ) : null}
        {currencies.length > 1 ? (
          <select
            aria-label="Marketing currency"
            value={scope.request.currency ?? ""}
            onChange={(event) => scope.update({ currency: event.target.value })}
          >
            <option value="">All currencies</option>
            {currencies.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        ) : null}
        <button className="secondary-button" disabled={busy} onClick={refresh}>
          Refresh
        </button>
      </div>
    </header>
  );
}

export function MarketingState({
  resource,
  title,
}: {
  resource: {
    data: unknown;
    loading: boolean;
    error: string | null;
    reload(): Promise<unknown>;
  };
  title: string;
}) {
  if (resource.error)
    return (
      <StatePanel
        tone="error"
        title={`${title} could not be loaded.`}
        description={resource.error}
        action={
          <button
            className="secondary-button"
            onClick={() => void resource.reload()}
          >
            Retry
          </button>
        }
      />
    );
  if (resource.loading && !resource.data)
    return (
      <div
        className={styles.skeleton}
        role="status"
        aria-label={`Loading ${title.toLowerCase()}`}
      >
        <span />
        <span />
        <span />
      </div>
    );
  return null;
}

export type ProductLink = {
  productId: string;
  title: string;
  imageUrl: string | null;
  variantId: string | null;
  variantTitle: string | null;
  confirmed: boolean;
};
export function adProductLinks(item: UnifiedPaidEntityItem): ProductLink[] {
  const links = item.entity.metadata.productLinks;
  return Array.isArray(links)
    ? links.filter((link): link is ProductLink =>
        Boolean(
          link &&
          typeof link === "object" &&
          typeof link.productId === "string" &&
          typeof link.title === "string",
        ),
      )
    : [];
}
function textMetadata(item: UnifiedPaidEntityItem, name: string) {
  const value = item.entity.metadata[name];
  return typeof value === "string" && /^https?:\/\//i.test(value)
    ? value
    : null;
}
/** An ad preview and a catalog photograph are deliberately labeled differently. */
export function MarketingAdMedia({
  item,
  compact = false,
}: {
  item: UnifiedPaidEntityItem;
  compact?: boolean;
}) {
  const product = adProductLinks(item)[0];
  const candidates = [
    ...new Set(
      [
        textMetadata(item, "thumbnailUrl"),
        textMetadata(item, "imageUrl"),
        product?.imageUrl,
      ].filter((value): value is string => Boolean(value)),
    ),
  ];
  const key = candidates.join("|");
  return (
    <AdMedia
      key={key}
      candidates={candidates}
      productImage={product?.imageUrl ?? null}
      name={item.entity.name}
      compact={compact}
    />
  );
}
function AdMedia({
  candidates,
  productImage,
  name,
  compact,
}: {
  candidates: string[];
  productImage: string | null;
  name: string;
  compact: boolean;
}) {
  const [index, setIndex] = useState(0);
  const source = candidates[index];
  return (
    <div className={`${styles.media} ${compact ? styles.mediaCompact : ""}`}>
      {source ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={source}
            alt={
              source === productImage
                ? `Linked product for ${name}`
                : `Ad preview for ${name}`
            }
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setIndex((value) => value + 1)}
          />
          {!compact ? (
            <small>
              {source === productImage
                ? "Product image · ad preview unavailable"
                : "Ad preview"}
            </small>
          ) : null}
        </>
      ) : (
        <span>{compact ? "—" : "Ad preview unavailable"}</span>
      )}
    </div>
  );
}
export function MarketingPagination({
  data,
  scope,
  busy = false,
}: {
  data: { page: number; totalPages: number; total: number };
  scope: MarketingScope;
  busy?: boolean;
}) {
  if (data.totalPages <= 1)
    return (
      <footer className={`${styles.pagination} report-results-footer`}>
        <span>
          {data.total} result{data.total === 1 ? "" : "s"}
        </span>
      </footer>
    );
  return (
    <footer className={`${styles.pagination} report-results-footer`}>
      <span>
        Page {data.page} of {data.totalPages} · {data.total} results
      </span>
      <div>
        <button
          className="secondary-button"
          disabled={busy || data.page <= 1}
          onClick={() => scope.update({ page: String(data.page - 1) })}
        >
          Previous
        </button>
        <button
          className="secondary-button"
          disabled={busy || data.page >= data.totalPages}
          onClick={() => scope.update({ page: String(data.page + 1) })}
        >
          Next
        </button>
      </div>
    </footer>
  );
}
export function MarketingSearch({
  scope,
  placeholder,
  children,
}: {
  scope: MarketingScope;
  placeholder: string;
  children?: ReactNode;
}) {
  const search = scope.params.get("search") ?? "";
  const [value, setValue] = useState(search);
  useEffect(() => {
    setValue(search);
  }, [search]);
  return (
    <form
      className={styles.searchBar}
      onSubmit={(event) => {
        event.preventDefault();
        scope.update({ search: value.trim() || undefined });
      }}
    >
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={150}
        type="search"
      />
      <button className="secondary-button" type="submit">
        Search
      </button>
      {children}
    </form>
  );
}
export function marketingListRequest(
  scope: MarketingScope,
): UnifiedAnalyticsListQuery {
  const rawPage = Number(scope.params.get("page"));
  return {
    ...scope.request,
    page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
    limit: 24,
    search: scope.params.get("search") || undefined,
  };
}
export function MarketingSourceNote() {
  return null;
}
export function ChannelBadge({
  provider,
}: {
  provider: AdvertisingProviderFilter | string;
}) {
  return <span className={styles.channel}>{channelName(provider)}</span>;
}
