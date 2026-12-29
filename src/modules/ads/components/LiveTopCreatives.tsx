"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, ChannelMark, Drawer, EmptyState, KpiTile, LoadingState } from "@/shared/design-system";
import { ProductImage } from "@/shared/design-system";
import { getTopCreatives, CREATIVE_PROVIDERS, type CreativeProvider, type TopCreative, type TopCreativesResponse } from "../creatives.api";
import { PROVIDER_CHANNEL, PROVIDER_LABEL, WEEK_OPTIONS, costPerPurchaseText, ctrText, fatigueChanges, fatigueReason, frequencyText, isShopifyBacked, money, picture, showFatigueTag } from "../creatives.model";
import { formatStoreDate } from "@/shared/lib/store-time";

/* Top creatives of the last full week, from the store's own ad accounts. Every item says where its purchase count comes from:
   Shopify (Metrico Pixel last touch) or the ad platform's own number, which is not Shopify truth. Advice only: no button here
   changes an ad. */

/** On the overview: the four best as cards, with a way to the rest. `full`: every ranked ad, the choice of week and channel, and how they are ranked. */
export function LiveTopCreatives({ storeId, currency, timeZone, full = false, onAll }: { storeId: string; currency: string; timeZone: string; full?: boolean; onAll?: () => void }) {
  const [weeksAgo, setWeeksAgo] = useState(0);
  const [provider, setProvider] = useState<CreativeProvider | "">("");
  const [data, setData] = useState<TopCreativesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<TopCreative | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getTopCreatives(storeId, { weeksAgo, ...(provider ? { provider } : {}), limit: full ? 10 : 4 })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load top creatives."); });
    return () => { cancelled = true; };
  }, [storeId, weeksAgo, provider, attempt, full]);

  const range = data ? `${formatStoreDate(data.range.from, timeZone, { month: "short", day: "numeric" })} to ${formatStoreDate(data.range.to, timeZone, { month: "short", day: "numeric", year: "numeric" })}` : null;

  return (
    <div className="mx-stack" data-testid="top-creatives-live">
      <Card
        title={full ? "Every ranked creative of a week" : "Top creatives of the week"}
        actions={!full ? (onAll ? <button type="button" className="mx-card-link mx-link-button" onClick={onAll}>See all creatives</button> : undefined) :
          <div className="mx-row">
            <label className="mx-filter-field"><span>Week</span>
              <select aria-label="Creatives week" value={weeksAgo} onChange={(e) => setWeeksAgo(Number(e.target.value))}>{WEEK_OPTIONS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</select>
            </label>
            <label className="mx-filter-field"><span>Channel</span>
              <select aria-label="Creatives channel" value={provider} onChange={(e) => setProvider(e.target.value as CreativeProvider | "")}>
                <option value="">All channels</option>
                {CREATIVE_PROVIDERS.map((p) => <option key={p} value={p}>{PROVIDER_LABEL[p]}</option>)}
              </select>
            </label>
          </div>
        }
      >
        {error ? <EmptyState title="Could not load top creatives" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : (
          <div className="mx-stack">
            <p className="mx-note" style={{ margin: 0 }} data-testid="creatives-range">{range}{full ? ", compared with the week before" : ""}</p>
            {data.state === "BLOCKED" ? (
              <div className="mx-stack" data-testid="creatives-blocked">
                <strong>Choose an ad channel first</strong>
                <p style={{ margin: 0 }}>Your plan includes one ad channel and none is chosen yet, so Metrico cannot rank your ads. This is not an empty list.</p>
                <div><Link className="mx-button mx-button-primary" href="/app/integrations">Choose an ad channel</Link></div>
              </div>
            ) : data.state === "NO_AD_ACCOUNT" ? (
              <EmptyState title="No ad account connected" description="Connect Meta, TikTok or Google Ads to see your top creatives." action={<Link className="mx-card-link" href="/app/integrations">Open Connections</Link>} />
            ) : data.state === "NO_RESULTS" ? (
              <EmptyState title="No ads with a result this week" description={data.excluded.withoutResult + data.excluded.belowImpressions === 0 ? "No ad ran in this week." : `${data.excluded.withoutResult} ads reported no purchases and ${data.excluded.belowImpressions} had fewer than ${data.basis.minimumImpressionsToRank} impressions, so none are ranked.`} />
            ) : (
              <>
                {data.mixedBasis ? <p className="mx-note" role="status" data-testid="creatives-mixed-basis" style={{ margin: 0 }}>These purchase counts come from different sources: some are Shopify purchases tied to the ad (Metrico Pixel), the rest are what the ad platform says. Compare them with care.</p> : null}
                <ul className="mx-creative-grid" data-row={full ? undefined : "4"} data-testid="creatives-list">
                  {data.items.map((c) => <li key={c.adId}><CreativeCardLive c={c} currency={currency} onOpen={setOpen} /></li>)}
                </ul>
                {full ? <p className="mx-note" style={{ margin: 0 }}>{data.ranked} ranked{data.excluded.withoutResult || data.excluded.belowImpressions ? `, ${data.excluded.withoutResult} left out for having no result and ${data.excluded.belowImpressions} for fewer than ${data.basis.minimumImpressionsToRank} impressions` : ""}.</p> : null}
              </>
            )}
          </div>
        )}
      </Card>
      {data && full ? (
        <Card title="How these are ranked">
          <div className="mx-stack">
            <p className="mx-note" style={{ margin: 0 }}>{data.basis.ranking}</p>
            <p className="mx-note" style={{ margin: 0 }}>{data.basis.fatigue} A fatigue tag appears only when frequency is up {Math.round(data.basis.fatigueThresholds.frequencyRise * 100)}% or more, click-through is down {Math.round(data.basis.fatigueThresholds.ctrFall * 100)}% or more and cost per purchase is up {Math.round(data.basis.fatigueThresholds.cpaRise * 100)}% or more.</p>
          </div>
        </Card>
      ) : null}
      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.name ?? "Creative"}>
        {open ? <CreativeDetailLive c={open} currency={currency} /> : null}
      </Drawer>
    </div>
  );
}

function Picture({ c, size }: { c: TopCreative; size: "card" | "detail" }) {
  const url = picture(c);
  const [broken, setBroken] = useState(false);
  const label = c.creative?.title ?? c.name;
  return (
    <span className={`mx-creative-thumb mx-creative-thumb-${size === "detail" ? "lg" : "md"}`} data-creative={c.name} data-has-image={Boolean(url && !broken)}>
      <span className="mx-creative-art">
        {url && !broken
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="mx-pimg mx-pimg-fill mx-pimg-square" src={url} alt={`Preview of the ad “${label}”`} loading="lazy" onError={() => setBroken(true)} />
          : <ProductImage productId={null} title={`No preview for the ad “${label}”`} size="fill" rounded={false} />}
      </span>
      <span className="mx-creative-chip"><ChannelMark channel={PROVIDER_CHANNEL[c.provider]} size={18} /></span>
      {c.creative?.hasVideo ? <span className="mx-creative-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span> : null}
      {showFatigueTag(c) ? <span className="mx-creative-flag">Fatigued</span> : null}
    </span>
  );
}

export function CreativeCardLive({ c, currency, onOpen }: { c: TopCreative; currency: string; onOpen: (c: TopCreative) => void }) {
  return (
    <button type="button" className="mx-creative-card mx-creative-button" onClick={() => onOpen(c)} aria-label={`Open ${c.name}`} data-testid={`creative-${c.adId}`}>
      <Picture c={c} size="card" />
      <strong><span className="mx-note">#{c.rank} </span>{c.name}</strong>
      <span className="mx-creative-meta"><ChannelMark channel={PROVIDER_CHANNEL[c.provider]} size={16} /> {PROVIDER_LABEL[c.provider]}{c.campaign ? ` · ${c.campaign.name}` : ""}</span>
      <dl>
        <div><dt>Spend</dt><dd>{money(c.spend, c.currency, currency)}</dd></div>
        <div><dt>Purchases</dt><dd data-testid={`purchases-${c.adId}`}>{c.result.purchases}</dd></div>
      </dl>
      <Badge tone={isShopifyBacked(c) ? "success" : "neutral"}>{isShopifyBacked(c) ? "Shopify purchases (Metrico Pixel)" : "Platform-reported, not Shopify truth"}</Badge>
      {showFatigueTag(c) ? <Badge tone="warning">Fatigue symptoms: refresh soon</Badge> : null}
    </button>
  );
}

function CreativeDetailLive({ c, currency }: { c: TopCreative; currency: string }) {
  const changes = fatigueChanges(c);
  const reason = fatigueReason(c);
  return (
    <div className="mx-stack" data-testid="creative-drawer">
      <div className="mx-creative-detail-head">
        <Picture c={c} size="detail" />
        <div className="mx-stack">
          <p style={{ margin: 0 }}><ChannelChip channel={PROVIDER_CHANNEL[c.provider]}>{PROVIDER_LABEL[c.provider]}</ChannelChip>{c.campaign ? ` · ${c.campaign.name}` : ""}</p>
          <p className="mx-note" style={{ margin: 0 }}>{c.format ?? "Format unknown"}{c.status ? ` · ${c.status.toLowerCase()}` : ""}{c.creative?.hasVideo ? " · video" : ""}</p>
        </div>
      </div>
      {c.creative && (c.creative.title || c.creative.body || c.creative.callToAction) ? (
        <div className="mx-stack" data-testid="creative-copy">
          {c.creative.title ? <strong>{c.creative.title}</strong> : null}
          {c.creative.body ? <p style={{ margin: 0 }}>{c.creative.body}</p> : null}
          {c.creative.callToAction ? <p className="mx-note" style={{ margin: 0 }}>Button: {c.creative.callToAction.replace(/_/g, " ").toLowerCase()}</p> : null}
        </div>
      ) : <p className="mx-note" style={{ margin: 0 }}>The platform did not return this ad’s text or picture.</p>}
      <div className="mx-grid">
        <KpiTile label="Spend" state={{ kind: "number", value: c.spend }} format={(n) => money(n, c.currency, currency)} />
        <KpiTile label="Purchases" state={{ kind: "number", value: c.result.purchases, source: isShopifyBacked(c) ? "shopify" : undefined }} hint={c.result.basisLabel} />
        <KpiTile label="Cost per purchase" state={c.result.costPerPurchase === null ? { kind: "unknown" } : { kind: "number", value: c.result.costPerPurchase }} format={(n) => costPerPurchaseText(n, c.currency, currency)} />
        <KpiTile label="Impressions" state={{ kind: "number", value: c.impressions }} />
        <KpiTile label="Click-through rate" state={c.ctr === null ? { kind: "unknown" } : { kind: "number", value: c.ctr }} format={ctrText} />
        <KpiTile label="Frequency" state={c.frequency === null ? { kind: "unknown" } : { kind: "number", value: c.frequency }} format={frequencyText} hint="Average times a person saw it" />
      </div>
      {c.result.providerReportedPurchases !== null && isShopifyBacked(c) ? <p className="mx-note" style={{ margin: 0 }}>The ad platform itself reports {c.result.providerReportedPurchases} purchases for this ad. That number is not Shopify truth.</p> : null}
      {showFatigueTag(c) ? (
        <div className="mx-stack" data-testid="fatigue-detail">
          <Badge tone="warning">Fatigue symptoms: refresh soon</Badge>
          <ul className="mx-plain">{changes.map((t) => <li key={t}>{t} against the week before</li>)}</ul>
          <p className="mx-note" style={{ margin: 0 }}>These are symptoms, not a prediction.</p>
        </div>
      ) : reason ? <p className="mx-note" style={{ margin: 0 }} data-testid="fatigue-reason">Fatigue: not judged. {reason}</p> : null}
    </div>
  );
}
