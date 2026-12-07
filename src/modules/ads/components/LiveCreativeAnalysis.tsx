"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, BarList, Button, Card, ChannelChip, ChannelMark, DataTable, Drawer, EmptyState, ProductImage, type Column } from "@/shared/design-system";
import { getCreativeAnalysis, type CreativeAnalysis, type CreativeAnalysisResponse, type PeerBenchmark } from "../creative-analysis.api";
import { CREATIVE_PROVIDERS, type CreativeProvider } from "../creatives.api";
import { PROVIDER_CHANNEL, PROVIDER_LABEL } from "../creatives.model";
import { DIAGNOSIS_STATE_TEXT, STAGE_LABEL, isImpressionBased, retentionTitle, VIDEO_STATE_TEXT, amount, benchmarkFor, count, evidenceText, pointsChange, rate, retentionPoints, seconds, versusMedian } from "../creative-analysis.model";

const DAYS = [7, 14, 30, 90];
const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;
const orUnknown = (text: string, isNull: boolean, why: string | null = null) => (isNull ? unknown(why) : text);
const picture = (c: CreativeAnalysis) => c.creative?.thumbnailUrl ?? c.creative?.imageUrl ?? null;

/* What each creative is doing: hook, hold, retention, funnel and a diagnosis. Everything is the ad platform's own report, compared
   with this account's own median for the same platform and media type. Observed behaviour, not a cause. Advice only: nothing
   here changes an ad. */
export function LiveCreativeAnalysis({ storeId, currency }: { storeId: string; currency: string }) {
  const [days, setDays] = useState(14);
  const [provider, setProvider] = useState<CreativeProvider | "">("");
  const [mediaType, setMediaType] = useState<"" | "VIDEO" | "IMAGE">("");
  const [data, setData] = useState<CreativeAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<CreativeAnalysis | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getCreativeAnalysis(storeId, { days, ...(provider ? { provider } : {}), ...(mediaType ? { mediaType } : {}), limit: 25 })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load creative analysis."); });
    return () => { cancelled = true; };
  }, [storeId, days, provider, mediaType, attempt]);

  const cols: Column<CreativeAnalysis>[] = [
    { key: "n", header: "Creative", render: (c) => <button type="button" className="mx-link-button" onClick={() => setOpen(c)} data-testid={`analysis-${c.adId}`}>{c.name}</button> },
    { key: "p", header: "Platform", render: (c) => <ChannelChip channel={PROVIDER_CHANNEL[c.provider]}>{PROVIDER_LABEL[c.provider]}</ChannelChip> },
    { key: "m", header: "Type", render: (c) => (c.mediaType === "VIDEO" ? "Video" : c.mediaType === "IMAGE" ? "Image" : "Unknown") },
    { key: "s", header: "Spend", align: "end", render: (c) => amount(c.delivery.spend, c.currency ?? currency) },
    { key: "h", header: "Hook rate", align: "end", render: (c) => (c.video ? orUnknown(rate(c.video.hook.rate), c.video.hook.rate === null, c.video.reason) : <span className="mx-note">n/a</span>) },
    { key: "o", header: "Hold rate", align: "end", render: (c) => (c.video ? orUnknown(rate(c.video.hold.rate), c.video.hold.rate === null, c.video.reason) : <span className="mx-note">n/a</span>) },
    { key: "c", header: "Click rate", align: "end", render: (c) => orUnknown(rate(c.clicks.linkCtr ?? c.clicks.ctr), (c.clicks.linkCtr ?? c.clicks.ctr) === null) },
    { key: "d", header: "Diagnosis", render: (c) => (c.diagnosis.state !== "READY" ? <span className="mx-note">Not judged</span> : c.diagnosis.items.length === 0 ? <span className="mx-note">Nothing stands out</span> : <Badge tone={c.diagnosis.items.some((i) => i.tone === "WATCH") ? "warning" : "success"}>{c.diagnosis.items.length === 1 ? c.diagnosis.items[0]!.title : `${c.diagnosis.items.length} findings`}</Badge>) },
  ];

  return (
    <Card
      title="Creative analysis"
      actions={
        <div className="mx-row">
          <label className="mx-filter-field"><span>Period</span>
            <select aria-label="Analysis period" value={days} onChange={(e) => setDays(Number(e.target.value))}>{DAYS.map((d) => <option key={d} value={d}>Last {d} days</option>)}</select>
          </label>
          <label className="mx-filter-field"><span>Channel</span>
            <select aria-label="Analysis channel" value={provider} onChange={(e) => setProvider(e.target.value as CreativeProvider | "")}>
              <option value="">All channels</option>{CREATIVE_PROVIDERS.map((p) => <option key={p} value={p}>{PROVIDER_LABEL[p]}</option>)}
            </select>
          </label>
          <label className="mx-filter-field"><span>Type</span>
            <select aria-label="Analysis media type" value={mediaType} onChange={(e) => setMediaType(e.target.value as "" | "VIDEO" | "IMAGE")}>
              <option value="">Video and image</option><option value="VIDEO">Video</option><option value="IMAGE">Image</option>
            </select>
          </label>
        </div>
      }
    >
      <div className="mx-stack" data-testid="creative-analysis-live">
        {error ? <EmptyState title="Could not load creative analysis" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : data.state === "BLOCKED" ? (
          <div className="mx-stack" data-testid="analysis-blocked">
            <strong>Choose an ad channel first</strong>
            <p style={{ margin: 0 }}>Your plan includes one ad channel and none is chosen yet, so Metrico cannot read your ads. This is not an empty list.</p>
            <div><Link className="mx-button mx-button-primary" href="/app/integrations">Choose an ad channel</Link></div>
          </div>
        ) : data.state === "NO_AD_ACCOUNT" ? (
          <EmptyState title="No ad account connected" description="Connect Meta, TikTok or Google Ads to see what your creatives are doing." action={<Link className="mx-card-link" href="/app/integrations">Open Connections</Link>} />
        ) : data.state === "NO_RESULTS" ? (
          <EmptyState title="No creatives to analyse" description={`No ads had enough impressions in this period. ${typeof data.excluded.belowImpressions === "string" ? data.excluded.belowImpressions : ""}`.trim()} />
        ) : (
          <>
            <p className="mx-note" style={{ margin: 0 }} data-testid="analysis-method">{data.method.summary}</p>
            <DataTable caption="Creative analysis" rows={data.items} rowKey={(c) => c.adId} columns={cols} />
            {data.benchmarks.length ? (
              <section aria-label="Your own medians">
                <h3 className="mx-section-title" style={{ margin: 0 }}>Your own medians</h3>
                <p className="mx-note" style={{ margin: 0 }}>Each creative is compared with the median of your other ads on the same platform and of the same type. Never an outside benchmark. A median needs at least {data.method.thresholds.MIN_PEERS ?? 3} comparable ads.</p>
                <DataTable caption="Account medians" rows={data.benchmarks} rowKey={(b) => `${b.provider}-${b.mediaType}`} columns={[
                  { key: "p", header: "Platform and type", render: (b) => `${PROVIDER_LABEL[b.provider]} · ${b.mediaType === "VIDEO" ? "video" : b.mediaType === "IMAGE" ? "image" : "unknown"}` },
                  { key: "n", header: "Ads compared", align: "end", render: (b) => count(b.peers) },
                  { key: "h", header: "Hook rate", align: "end", render: (b) => rate(b.hookRate) },
                  { key: "o", header: "Hold rate", align: "end", render: (b) => rate(b.holdRate) },
                  { key: "c", header: "Click rate", align: "end", render: (b) => rate(b.clickRate) },
                  { key: "a", header: "Add to cart per click", align: "end", render: (b) => rate(b.cartPerClick) },
                  { key: "x", header: "Cost per purchase", align: "end", render: (b) => amount(b.costPerPurchase, currency) },
                ]} />
              </section>
            ) : null}
            <p className="mx-note" style={{ margin: 0 }}>{data.items.length} of {data.total ?? data.items.length} creatives shown, biggest spend first. {data.range.from} to {data.range.to}, compared with {data.comparison.from} to {data.comparison.to}.</p>
          </>
        )}
      </div>
      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.name ?? "Creative"}>
        {open ? <AnalysisPanel c={open} benchmark={data ? benchmarkFor(data.benchmarks, open) : null} currency={currency} range={data ? `${data.range.from} to ${data.range.to}` : ""} /> : null}
      </Drawer>
    </Card>
  );
}

function Picture({ c }: { c: CreativeAnalysis }) {
  const url = picture(c);
  const [broken, setBroken] = useState(false);
  const label = c.creative?.title ?? c.name;
  return (
    <span className="mx-creative-thumb mx-creative-thumb-lg" data-has-image={Boolean(url && !broken)}>
      <span className="mx-creative-art">
        {url && !broken
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="mx-pimg mx-pimg-fill mx-pimg-square" src={url} alt={`Preview of the ad “${label}”`} loading="lazy" onError={() => setBroken(true)} />
          : <ProductImage productId={null} title={`No preview for the ad “${label}”`} size="fill" rounded={false} />}
      </span>
      <span className="mx-creative-chip"><ChannelMark channel={PROVIDER_CHANNEL[c.provider]} size={18} /></span>
    </span>
  );
}

const Row = ({ label, children, title }: { label: string; children: React.ReactNode; title?: string }) => <div><dt title={title}>{label}</dt><dd>{children}</dd></div>;

/** Every field the analysis returns for one creative, in sections. */
function AnalysisPanel({ c, benchmark, currency, range }: { c: CreativeAnalysis; benchmark: PeerBenchmark | null; currency: string; range: string }) {
  const cur = c.currency ?? currency;
  const v = c.video;
  const impressionBased = v ? isImpressionBased(v) : false;
  const click = c.clicks.linkCtr ?? c.clicks.ctr;
  const clickBench = benchmark?.clickRate ?? null;
  const dState = DIAGNOSIS_STATE_TEXT[c.diagnosis.state];
  const changes = [["Hook rate", pointsChange(c.change.hookRatePoints)], ["Hold rate", pointsChange(c.change.holdRatePoints)], ["Click rate", pointsChange(c.change.clickRatePoints)]] as const;
  return (
    <div className="mx-stack" data-testid="analysis-drawer">
      <div className="mx-creative-detail-head">
        <Picture c={c} />
        <div className="mx-stack">
          <p style={{ margin: 0 }}><ChannelChip channel={PROVIDER_CHANNEL[c.provider]}>{PROVIDER_LABEL[c.provider]}</ChannelChip>{c.campaign ? ` · ${c.campaign.name}` : ""}</p>
          <p className="mx-note" style={{ margin: 0 }}>{c.format ?? "Format unknown"}{c.status ? ` · ${c.status.toLowerCase()}` : ""} · {c.mediaType === "VIDEO" ? "video" : c.mediaType === "IMAGE" ? "image" : "type unknown"}{range ? ` · ${range}` : ""}</p>
        </div>
      </div>
      {c.creative && (c.creative.title || c.creative.body || c.creative.callToAction) ? (
        <section aria-label="Ad copy" className="mx-stack" data-testid="analysis-copy">
          {c.creative.title ? <strong>{c.creative.title}</strong> : null}
          {c.creative.body ? <p style={{ margin: 0 }}>{c.creative.body}</p> : null}
          {c.creative.callToAction ? <p className="mx-note" style={{ margin: 0 }}>Button: {c.creative.callToAction.replace(/_/g, " ").toLowerCase()}</p> : null}
        </section>
      ) : <p className="mx-note" style={{ margin: 0 }}>The platform did not return this ad’s text or picture.</p>}

      <section aria-label="Diagnosis" data-testid="analysis-diagnosis">
        <h3 className="mx-section-title">What stands out</h3>
        {dState ? <p className="mx-note" style={{ margin: 0 }}>{dState}</p> : c.diagnosis.items.length === 0 ? <p style={{ margin: 0 }}>Nothing stands out against your own median. That is not the same as performing well.</p> : (
          <ul className="mx-plain">
            {c.diagnosis.items.map((d) => (
              <li key={d.code} className="mx-stack" data-testid={`diagnosis-${d.code}`}>
                <strong><Badge tone={d.tone === "GOOD" ? "success" : "warning"}>{d.tone === "GOOD" ? "Working" : "Look at"}</Badge> {d.title}</strong>
                <span>{d.summary}</span>
                <ul className="mx-plain">{d.evidence.map((e) => <li key={e.metric} className="mx-note">{e.metric}: {evidenceText(e, cur)}</li>)}</ul>
              </li>
            ))}
          </ul>
        )}
        <p className="mx-note" style={{ margin: 0 }}>Observed behaviour, not a cause. Nothing here changes your ad.</p>
      </section>

      <section aria-label="Delivery">
        <h3 className="mx-section-title">Delivery</h3>
        <dl className="mx-finding-meta">
          <Row label="Spend">{amount(c.delivery.spend, cur)}</Row>
          <Row label="Impressions">{count(c.delivery.impressions)}</Row>
          <Row label="Frequency">{orUnknown(c.delivery.frequency === null ? "" : String(c.delivery.frequency), c.delivery.frequency === null, "This platform does not report frequency.")}</Row>
          <Row label="CPM">{amount(c.delivery.cpm, cur)}</Row>
          <Row label="Clicks">{count(c.clicks.clicks)}</Row>
          <Row label="Link clicks">{count(c.clicks.linkClicks)}</Row>
          <Row label="Click rate (all clicks)">{rate(c.clicks.ctr)}</Row>
          <Row label="Link click rate">{rate(c.clicks.linkCtr)}</Row>
          <Row label="Cost per click">{amount(c.clicks.cpc, cur)}</Row>
        </dl>
        {versusMedian(click, clickBench) ? <p className="mx-note" style={{ margin: 0 }}>Click rate: {versusMedian(click, clickBench)}.</p> : null}
      </section>

      {v ? (
        <section aria-label="Video" data-testid="analysis-video">
          <h3 className="mx-section-title">Video</h3>
          {v.state !== "KNOWN" ? <p className="mx-note" style={{ margin: 0 }} data-testid="video-state">{VIDEO_STATE_TEXT[v.state]} {v.reason}</p> : v.reason ? <p className="mx-note" style={{ margin: 0 }}>{v.reason}</p> : null}
          {impressionBased ? (
            <dl className="mx-finding-meta" data-testid="video-google">
              <Row label="Video views" title={v.definitions?.views ?? undefined}>{count(v.plays)}</Row>
              <Row label="View rate (views ÷ impressions)" title={v.definitions?.views ?? undefined}>{orUnknown(rate(v.viewRate ?? null), (v.viewRate ?? null) === null, v.reason)}</Row>
              <Row label="Watched to the end (of impressions)">{rate(v.completionRate)}</Row>
              <Row label="Average watch time">{seconds(v.averageWatchSeconds)}</Row>
            </dl>
          ) : (
            <dl className="mx-finding-meta">
              <Row label={`Hook rate${v.hook.seconds ? ` (${v.hook.seconds}-second plays)` : ""}`} title={v.definitions?.hook ?? undefined}>{orUnknown(rate(v.hook.rate), v.hook.rate === null, v.reason)}</Row>
              <Row label={`Hold rate${v.hold.label ? ` (${v.hold.label})` : ""}`} title={v.definitions?.hold ?? undefined}>{orUnknown(rate(v.hold.rate), v.hold.rate === null, v.reason)}</Row>
              <Row label="Plays">{count(v.plays)}</Row>
              <Row label={`${v.hook.seconds ?? ""}${v.hook.seconds ? "-second " : ""}views`.trim()}>{count(v.hook.views)}</Row>
              <Row label={v.hold.label ?? "Hold views"}>{count(v.hold.views)}</Row>
              <Row label="Cost per hook view">{amount(v.hook.costPerView, cur)}</Row>
              <Row label="Cost per hold view">{amount(v.hold.costPerView, cur)}</Row>
              <Row label="Average watch time">{seconds(v.averageWatchSeconds)}</Row>
              <Row label="Watched to the end">{rate(v.completionRate)}</Row>
            </dl>
          )}
          {v.definitions && (v.definitions.hook || v.definitions.hold || v.definitions.views || v.definitions.retention) ? (
            <ul className="mx-plain" data-testid="video-definitions">
              {v.definitions.hook ? <li className="mx-note"><strong>Hook rate:</strong> {v.definitions.hook}.</li> : null}
              {v.definitions.hold ? <li className="mx-note"><strong>Hold rate:</strong> {v.definitions.hold}.</li> : null}
              {v.definitions.views ? <li className="mx-note"><strong>View rate:</strong> {v.definitions.views}.</li> : null}
              {v.definitions.retention ? <li className="mx-note"><strong>Watch quartiles:</strong> {v.definitions.retention}.</li> : null}
            </ul>
          ) : null}
          {!impressionBased && v.hook.rate !== null && benchmark?.hookRate != null ? <p className="mx-note" style={{ margin: 0 }}>Hook rate: {versusMedian(v.hook.rate, benchmark.hookRate)}. Does the hook work? Compare these two.</p> : null}
          {!impressionBased && v.hold.rate !== null && benchmark?.holdRate != null ? <p className="mx-note" style={{ margin: 0 }}>Hold rate: {versusMedian(v.hold.rate, benchmark.holdRate)}.</p> : null}
          {v.state === "KNOWN" ? (
            <>
              <BarList ariaLabel={retentionTitle(v)} max={1} items={retentionPoints(v).map(([key, label, value]) => ({ key, label, value: value ?? 0, display: rate(value), sub: value === null ? "Not reported by the platform" : undefined, color: "var(--mx-chart-1)" }))} />
              {impressionBased ? <p className="mx-note" style={{ margin: 0 }}>Measured against impressions, so the first step mostly counts people who scrolled past. It is not called a drop-off.</p> : null}
              {v.largestDrop ? <p className="mx-note" style={{ margin: 0 }} data-testid="largest-drop">Most viewers leave {STAGE_LABEL[v.largestDrop.stage]} ({rate(v.largestDrop.rate)} of those still watching).</p> : null}
            </>
          ) : null}
        </section>
      ) : null}

      <section aria-label="Funnel" data-testid="analysis-funnel">
        <h3 className="mx-section-title">From impression to purchase</h3>
        <BarList
          ariaLabel="Funnel from impressions to platform-reported purchases"
          items={c.funnel.map((s) => ({ key: s.key, label: s.label, value: s.count ?? 0, display: count(s.count), sub: s.count === null ? "Not reported by this platform: Unknown, not 0" : s.rateFromPrevious === null ? undefined : `${rate(s.rateFromPrevious)} of the step before`, color: s.key === "purchases" ? "var(--mx-chart-3)" : "var(--mx-chart-1)" }))}
        />
        <p className="mx-note" style={{ margin: 0 }}>A step the platform does not report is skipped; the next one is measured against the last known step.</p>
      </section>

      <section aria-label="Results" data-testid="analysis-results">
        <h3 className="mx-section-title">Results <Badge tone="neutral">{c.results.label}</Badge></h3>
        <dl className="mx-finding-meta">
          <Row label="Purchases">{count(c.results.purchases)}</Row>
          <Row label="Purchase value">{amount(c.results.purchaseValue, cur)}</Row>
          <Row label="ROAS">{c.results.roas === null ? unknown(null) : c.results.roas.toFixed(2)}</Row>
          <Row label="Cost per purchase">{amount(c.results.costPerPurchase, cur)}</Row>
        </dl>
        <p className="mx-note" style={{ margin: 0 }}>These are the ad platform’s own numbers, not Shopify truth. The Shopify-backed view is the top creatives ranking.</p>
      </section>

      <section aria-label="Change" data-testid="analysis-change">
        <h3 className="mx-section-title">{c.change.label}</h3>
        <dl className="mx-finding-meta">
          {changes.map(([label, text]) => <Row key={label} label={label}>{text ?? unknown("One of the two periods had no rate to compare.")}</Row>)}
          <Row label="Spend">{`${c.change.spend >= 0 ? "+" : "−"}${amount(Math.abs(c.change.spend), cur)}`}</Row>
        </dl>
      </section>
    </div>
  );
}
