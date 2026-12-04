"use client";

import { currentAdvertisingProviderOptions } from "@/modules/ads/components/AdvertisingProviderScope";

import { useEffect, useRef, type ReactNode } from "react";
import {
  useMarketingScope,
  channelName,
} from "@/modules/ads/components/MarketingWorkspace";
import { AnalyticsPeriodSelect } from "@/shared/components/analytics/AnalyticsPeriodSelect";
import {
  getUnifiedAdvertisingOverview,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import type { CommerceSnapshot } from "@/modules/analytics/commerce-analysis.types";
import { api } from "@/shared/lib/api";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import styles from "./intelligence-workspace.module.css";

export { styles, useMarketingScope as useIntelligenceScope };
export type IntelligenceScope = ReturnType<typeof useMarketingScope>;
export function IntelligenceHeader({
  scope,
  title,
  description,
  channels = true,
  refresh,
  busy = false,
  children,
}: {
  scope: IntelligenceScope;
  title: string;
  description: string;
  channels?: boolean;
  refresh(): void;
  busy?: boolean;
  children?: ReactNode;
}) {
  const request = {
    ...scope.period.range,
    provider: scope.mode === "demo" ? ("TIKTOK" as const) : ("ALL" as const),
  };
  const catalog = useApiResource(
    channels && scope.store
      ? `unified-advertising:${scope.store.id}:${unifiedRangeKey(request)}`
      : null,
    () => getUnifiedAdvertisingOverview(scope.store!.id, request),
  );
  const accounts = (catalog.data?.accounts ?? []).filter(
    (account) =>
      scope.provider === "ALL" || account.provider === scope.provider,
  );
  const currencies = [
    ...new Set(
      accounts.flatMap((account) =>
        account.currency ? [account.currency] : [],
      ),
    ),
  ];
  return (
    <header className={styles.header}>
      <div>
        <span className={styles.eyebrow}>Intelligence</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className={styles.controls}>
        {channels ? (
          <select
            aria-label="Intelligence channel"
            value={scope.provider}
            onChange={(event) =>
              scope.update({ provider: event.target.value }, true)
            }
          >
            {(scope.mode === "demo"
              ? ["TIKTOK"]
              : currentAdvertisingProviderOptions().map(item => item.value)
            ).map((value) => (
              <option key={value} value={value}>
                {channelName(value)}
              </option>
            ))}
          </select>
        ) : null}
        <AnalyticsPeriodSelect
          value={scope.period}
          timeZone={scope.timeZone}
          onChange={scope.changePeriod}
        />
        <button className="secondary-button" disabled={busy} onClick={refresh}>
          {busy ? "Refreshing…" : "Refresh"}
        </button>
        {channels ? (
          <details className={styles.filters}>
            <summary>
              More filters
              {scope.request.accountId || scope.request.currency
                ? " · applied"
                : ""}
            </summary>
            <div>
              <label>
                Account
                <select
                  aria-label="Intelligence account"
                  value={scope.request.accountId ?? ""}
                  onChange={(event) =>
                    scope.update({ accountId: event.target.value })
                  }
                >
                  <option value="">All selected accounts</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name} · {channelName(account.provider)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Currency
                <select
                  aria-label="Intelligence currency"
                  value={scope.request.currency ?? ""}
                  onChange={(event) =>
                    scope.update({ currency: event.target.value })
                  }
                >
                  <option value="">All currencies</option>
                  {[
                    ...new Set([
                      ...currencies,
                      ...(scope.request.currency
                        ? [scope.request.currency]
                        : []),
                    ]),
                  ].map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
            </div>
          </details>
        ) : null}
        {children}
      </div>
    </header>
  );
}
export function IntelligenceState({
  resource,
  title,
}: {
  resource: {
    data: unknown;
    error: string | null;
    loading: boolean;
    reload(): Promise<unknown>;
  };
  title: string;
}) {
  if (resource.error)
    return (
      <StatePanel
        tone="error"
        title={`${title} could not be loaded`}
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
export function ReviewPanel({
  title,
  close,
  children,
}: {
  title: string;
  close(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      trigger?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.drawer}
      aria-labelledby="intelligence-review-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (
          event.target === event.currentTarget &&
          event.clientX < event.currentTarget.getBoundingClientRect().left
        )
          close();
      }}
    >
      <header className={styles.drawerHeader}>
        <h2 id="intelligence-review-title">{title}</h2>
        <button
          className="secondary-button"
          onClick={close}
          autoFocus
          aria-label="Close review"
        >
          Close
        </button>
      </header>
      <div className={styles.drawerBody}>{children}</div>
    </dialog>
  );
}

/** Shares normal reads while forwarding explicit refreshes to the analytical API. */
export function useCommerceSnapshot(scope: IntelligenceScope) {
  const path = `/commerce/snapshot?${new URLSearchParams({ from: scope.period.range.from!, to: scope.period.range.to! })}`;
  return useApiResource<CommerceSnapshot>(
    scope.store ? `store:${scope.store.id}:${path}` : null,
    ({ fresh }) =>
      api<CommerceSnapshot>(
        `/v1/stores/${scope.store!.id}${path}${fresh ? "&fresh=true" : ""}`,
      ),
  );
}
