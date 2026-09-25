"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import {
  getAdAnalyticsDetail,
  getAdSetAnalyticsDetail,
  getCampaignAnalyticsDetail,
  type AdvertisingAnalyticsRange,
} from "../ads-analytics.api";
import type { AdAnalyticsDetail, AdSetAnalyticsDetail, CampaignAnalyticsDetail } from "../ads-analytics.types";
import { advertisingDetailHref } from "../advertising-range";

export type MetaQuickViewTarget = {
  level: "campaigns" | "adsets" | "ads";
  id: string;
};

type QuickViewData =
  | { level: "campaigns"; response: CampaignAnalyticsDetail }
  | { level: "adsets"; response: AdSetAnalyticsDetail }
  | { level: "ads"; response: AdAnalyticsDetail };

const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";

export function MetaEntityQuickViewDrawer({
  target,
  range,
  accountId,
  onClose,
}: {
  target: MetaQuickViewTarget | null;
  range: AdvertisingAnalyticsRange;
  accountId?: string;
  onClose(): void;
}) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const key = target ? `${target.level}:${target.id}` : null;
  const resource = useApiResource<QuickViewData>(
    storeId && target ? `meta-entity-quick:${storeId}:${key}:${range.from ?? range.days ?? 30}:${range.to ?? ""}:${accountId ?? "all"}` : null,
    async () => {
      const query = { ...range, accountId };
      if (target!.level === "campaigns") return { level: "campaigns", response: await getCampaignAnalyticsDetail(storeId!, target!.id, query) };
      if (target!.level === "adsets") return { level: "adsets", response: await getAdSetAnalyticsDetail(storeId!, target!.id, query) };
      return { level: "ads", response: await getAdAnalyticsDetail(storeId!, target!.id, query) };
    },
  );

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!target) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    const raf = window.requestAnimationFrame(() => closeRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => element.tabIndex !== -1);
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return; }
      const first = focusable[0]!;
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [key, target]);

  if (!target || !store) return null;
  const data = resource.data;
  const response = data?.response;
  const title = response?.entity.name ?? "Meta details";
  const providerId = response ? entityProviderId(data!) : null;
  const routeLevel = target.level === "adsets" ? "ad-sets" : target.level;
  const detailHref = advertisingDetailHref(`/app/ads/${routeLevel}/${target.id}`, range, accountId);

  return (
    <>
      <button className="stride-detail-drawer-backdrop" type="button" aria-label="Close Meta details" onClick={onClose} />
      <aside className="stride-detail-drawer" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="meta-quick-title" tabIndex={-1}>
        <header className="stride-detail-drawer-header">
          <div><span className="drawer-eyebrow">Meta {levelLabel(target.level)}</span><h2 id="meta-quick-title">{title}</h2><p>Performance, delivery context and provider evidence without leaving the table.</p></div>
          <button ref={closeRef} className="drawer-close-button" type="button" aria-label="Close Meta details" onClick={onClose}>×</button>
        </header>
        <div className="stride-detail-drawer-body">
          {resource.loading && !data ? <StatePanel title="Loading Meta details…" /> : null}
          {resource.error ? <StatePanel tone="error" title="Meta details could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}
          {response ? (
            <>
              <section className="drawer-product-heading">
                <div className="drawer-product-avatar">M</div>
                <div><div className="flex flex-wrap items-center gap-2"><strong>{response.entity.name}</strong><StatusBadge status={entityStatus(data!)} /></div><span>{levelContext(data!)}</span></div>
              </section>

              <section className="drawer-kpi-grid">
                <DrawerKpi label="Spend" value={response.currency ? formatMoney(response.current.spend, response.currency) : "—"} detail={formatChange(response.change.spend) + " vs previous"} />
                <DrawerKpi label="Meta ROAS" value={formatRatio(response.current.providerRoas)} detail={`${formatNumber(response.current.purchases)} attributed purchases`} />
                <DrawerKpi label="CTR" value={formatPercent(response.current.ctr)} detail={`${formatNumber(response.current.clicks)} clicks`} />
                <DrawerKpi label="CPA" value={response.current.cpa == null || !response.currency ? "—" : formatMoney(response.current.cpa, response.currency)} detail={`${formatNumber(response.current.impressions)} impressions`} />
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Performance trend</span><h3>Daily spend and attributed value</h3></div><small>{response.window.current.from} → {response.window.current.to}</small></div>
                {response.daily.length ? <SimpleLineChart labels={response.daily.map((point) => point.date)} series={[{ key: "spend", label: "Spend", values: response.daily.map((point) => point.spend), tone: "paid" }, { key: "value", label: "Meta value", values: response.daily.map((point) => point.purchaseValue), tone: "commerce" }]} yLabel={response.currency ?? "value"} /> : <p className="drawer-muted-copy">No daily Meta rows were returned for this entity in the selected period.</p>}
              </section>

              <section className="drawer-section">
                <div className="drawer-section-head"><div><span>Provider evidence</span><h3>Meta identity and reporting context</h3></div></div>
                <div className="drawer-mapped-list">
                  <article className="drawer-mapped-row"><div><strong>Meta ID</strong><span>Raw provider identity is kept here instead of the primary table.</span></div><div><strong>{providerId ?? "Unavailable"}</strong><span>{levelLabel(target.level)}</span></div></article>
                  <article className="drawer-mapped-row"><div><strong>Attribution setting</strong><span>Meta reporting window observed for this entity.</span></div><div><strong>{response.attributionSettings[0] ?? "Meta default"}</strong><span>{response.attributionSettings.length > 1 ? `${response.attributionSettings.length} settings observed` : "provider reported"}</span></div></article>
                  {data?.level === "adsets" ? <article className="drawer-mapped-row"><div><strong>Campaign</strong><span>Parent campaign</span></div><div><strong>{data.response.entity.campaign.name}</strong><span>{titleCase(data.response.entity.optimizationGoal)}</span></div></article> : null}
                  {data?.level === "ads" ? <article className="drawer-mapped-row"><div><strong>Campaign / ad set</strong><span>Delivery hierarchy</span></div><div><strong>{data.response.entity.campaign.name}</strong><span>{data.response.entity.adSet.name}</span></div></article> : null}
                </div>
              </section>

              <div className="drawer-footer-actions"><Link className="secondary-button" href="/app/ads">Advertising overview</Link><Link className="primary-button" href={detailHref}>Open full detail</Link></div>
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}

function DrawerKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="drawer-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function levelLabel(level: MetaQuickViewTarget["level"]) {
  return level === "campaigns" ? "campaign" : level === "adsets" ? "ad set" : "ad";
}

function entityStatus(data: QuickViewData) {
  return data.response.entity.effectiveStatus ?? data.response.entity.configuredStatus ?? "UNKNOWN";
}

function entityProviderId(data: QuickViewData) {
  if (data.level === "campaigns") return data.response.entity.metaCampaignId;
  if (data.level === "adsets") return data.response.entity.metaAdSetId;
  return data.response.entity.metaAdId;
}

function levelContext(data: QuickViewData) {
  if (data.level === "campaigns") return data.response.entity.objective ? titleCase(data.response.entity.objective) : "Meta campaign";
  if (data.level === "adsets") return `${data.response.entity.campaign.name} · ${titleCase(data.response.entity.optimizationGoal)}`;
  return `${data.response.entity.campaign.name} · ${data.response.entity.adSet.name}`;
}
