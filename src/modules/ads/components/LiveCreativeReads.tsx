"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, DataTable, Drawer, EmptyState, ProductImage, type Column, LoadingState, UnknownValue } from "@/shared/design-system";
import { AdPicture } from "./AdPicture";
import { getCreativeReads, type CreativeRead, type CreativeReads } from "../creative-reads.api";
import { CHECKPOINT_NOTE, EVIDENCE_LABEL, EVIDENCE_TONE, ageText, creativeName, creditedText, curveRows, fatigueHint, largestDropText, rateText, secondsText, videoSummary, weekRows } from "../creative-reads.model";
import { PROVIDER_CHANNEL, PROVIDER_LABEL } from "../creatives.model";
import { count, money, percent } from "../ads-read.model";

const unknown = (why?: string | null) => <UnknownValue title={why ?? undefined} />;
const picture = (c: CreativeRead) => c.thumbnailUrl ?? c.imageUrl;
const isForbidden = (e: unknown) => (e as { status?: number } | null)?.status === 403;

/* One read per creative, from the platform's own numbers over four whole weeks: spend and share, hook, hold, frequency, the retention curve and a weekly
   fatigue view. No frame analysis and no AI. Advice only. Needs the money capability, so a viewer never sees it. */
export function LiveCreativeReads({ storeId, currency }: { storeId: string; currency: string }) {
  const [data, setData] = useState<CreativeReads | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState<CreativeRead | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getCreativeReads(storeId, 25)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (cancelled) return; if (isForbidden(e)) setHidden(true); else setError(e instanceof Error ? e.message : "Could not load the creative reads."); });
    return () => { cancelled = true; };
  }, [storeId, attempt]);
  if (hidden) return null;

  const cols: Column<CreativeRead>[] = [
    { key: "n", header: "Creative", render: (c) => <span className="mx-pcell"><AdPicture className="mx-pimg mx-pimg-sm" src={picture(c)} names={[c.title, c.name]} alt={creativeName(c)} fallback={<ProductImage productId={null} title={creativeName(c)} size="sm" />} /><span className="mx-pcell-text"><button type="button" className="mx-link-button" onClick={() => setOpen(c)} data-testid={`read-${c.creativeId}`}>{creativeName(c)}</button><span className="mx-pcell-sub">{c.media === "VIDEO" ? "Video" : "Image"}{ageText(c.ageDays) ? ` · ${ageText(c.ageDays)}` : ""}</span></span></span> },
    { key: "p", header: "Platform", render: (c) => <ChannelChip channel={PROVIDER_CHANNEL[c.provider]}>{PROVIDER_LABEL[c.provider]}</ChannelChip> },
    { key: "s", header: "Spend this week", align: "end", render: (c) => <span>{money(c.current.spend, c.currency ?? currency)}{c.current.spendShare !== null ? <span className="mx-note"> · {percent(c.current.spendShare)} of the platform&apos;s creative spend{c.currency && c.currency !== currency ? ` in ${c.currency}` : ""}</span> : null}</span> },
    { key: "h", header: "Hook rate", align: "end", render: (c) => (c.video ? (c.video.state === "KNOWN" && c.video.hookRate !== null ? rateText(c.video.hookRate) : unknown(c.video.reason)) : <span className="mx-note">n/a</span>) },
    { key: "o", header: "Hold rate", align: "end", render: (c) => (c.video ? (c.video.state === "KNOWN" && c.video.holdRate !== null ? rateText(c.video.holdRate) : unknown(c.video.reason)) : <span className="mx-note">n/a</span>) },
    { key: "c", header: "Click rate", align: "end", render: (c) => (c.current.ctr === null ? unknown() : rateText(c.current.ctr)) },
    { key: "f", header: "Frequency", align: "end", render: (c) => (c.current.frequency === null ? unknown() : c.current.frequency.toLocaleString("en-US", { maximumFractionDigits: 2 })) },
    { key: "e", header: "Evidence", render: (c) => <Badge tone={EVIDENCE_TONE[c.evidence.level]}>{EVIDENCE_LABEL[c.evidence.level]}</Badge> },
  ];

  return (
    <Card title="Creative reads" padded={false}>
      <div data-testid="creative-reads">
        {error ? <EmptyState title="Could not load the creative reads" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />
          : !data ? <LoadingState />
          : data.state === "BLOCKED" ? <EmptyState title="Creatives are not available yet" description="Choose the ad channels your plan includes first, then the creatives can be read." />
          : data.items.length === 0 ? <EmptyState title="No creatives to read" description="No creative has spent in the last four weeks." />
          : (
            <>
              <DataTable caption="Creative reads" rows={data.items} rowKey={(c) => c.creativeId} columns={cols} />
              <p className="mx-note mx-cohort-note" style={{ margin: 0 }} data-testid="creative-reads-method">{data.method.summary} Four whole weeks, {data.window.from} to {data.window.to}.</p>
            </>
          )}
      </div>
      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open ? creativeName(open) : "Creative"}>
        {open ? <CreativeReadBody c={open} currency={currency} /> : null}
      </Drawer>
    </Card>
  );
}

function CreativeReadBody({ c, currency }: { c: CreativeRead; currency: string }) {
  const cur = c.currency ?? currency;
  const video = videoSummary(c.video);
  const drop = c.video ? largestDropText(c.video) : null;
  const hint = fatigueHint(c.series);
  const credited = creditedText(c.current.creditedOrders);
  const rows = weekRows(c.series);
  return (
    <div className="mx-stack" data-testid="creative-read-drawer">
      <p style={{ margin: 0 }}><ChannelChip channel={PROVIDER_CHANNEL[c.provider]}>{PROVIDER_LABEL[c.provider]}</ChannelChip> <Badge tone="neutral">{c.media === "VIDEO" ? "Video" : "Image"}</Badge> <Badge tone={EVIDENCE_TONE[c.evidence.level]}>{EVIDENCE_LABEL[c.evidence.level]}</Badge></p>
      <dl className="mx-kv-grid" data-testid="creative-read-figures">
        <div><dt>Spend this week</dt><dd>{money(c.current.spend, cur)}</dd></div>
        <div><dt>Impressions</dt><dd>{count(c.current.impressions)}</dd></div>
        <div><dt>CPM</dt><dd>{c.current.cpm === null ? unknown() : money(c.current.cpm, cur)}</dd></div>
        <div><dt>Click rate</dt><dd>{c.current.ctr === null ? unknown() : rateText(c.current.ctr)}</dd></div>
        <div><dt>Frequency</dt><dd>{c.current.frequency === null ? unknown() : c.current.frequency.toLocaleString("en-US", { maximumFractionDigits: 2 })}</dd></div>
        <div><dt>Platform purchases</dt><dd>{c.current.platformPurchases === null ? unknown() : count(c.current.platformPurchases)}</dd></div>
        <div><dt>Orders Metrico credits</dt><dd data-testid="creative-read-credited">{credited ?? unknown("Metrico credited no paid order to any ad in this week")}</dd></div>
      </dl>
      {c.video ? (
        <section aria-label="The video" data-testid="creative-read-video" data-state={c.video.state}>
          <h3 className="mx-section-title">The video</h3>
          {video.kind !== "known" ? <p className="mx-note" style={{ margin: 0 }} data-testid="creative-read-video-note">{video.text}</p> : (
            <>
              <dl className="mx-kv-grid">
                <div><dt>Hook rate{c.video.hookSeconds !== null ? ` (first ${secondsText(c.video.hookSeconds)})` : ""}</dt><dd>{c.video.hookRate === null ? unknown() : rateText(c.video.hookRate)}</dd></div>
                <div><dt>Hold rate{c.video.holdLabel ? ` (${c.video.holdLabel})` : ""}</dt><dd>{c.video.holdRate === null ? unknown() : rateText(c.video.holdRate)}</dd></div>
                <div><dt>Video length</dt><dd>{c.video.lengthSeconds === null ? unknown("The platform did not give the length, so the checkpoints are shown as shares of the video") : secondsText(c.video.lengthSeconds)}</dd></div>
                <div><dt>Average watch</dt><dd>{c.video.averageWatchSeconds !== null ? secondsText(c.video.averageWatchSeconds) : c.video.averageWatchShare !== null ? `${rateText(c.video.averageWatchShare)} of the video` : unknown()}</dd></div>
              </dl>
              {c.video.curve.length ? (
                <ul className="mx-plain" aria-label="How many viewers reached each checkpoint" data-testid="creative-read-curve">
                  {curveRows(c.video.curve).map((r) => <li key={r.key} data-testid={`curve-${r.key}`}><span>{r.where}</span> {r.reached === null ? unknown() : <strong>{r.reached}</strong>}</li>)}
                </ul>
              ) : null}
              {drop ? <p style={{ margin: 0 }} data-testid="creative-read-drop">{drop}</p> : null}
            </>
          )}
          <p className="mx-note" style={{ margin: 0 }} data-testid="creative-read-checkpoint-note">{CHECKPOINT_NOTE}</p>
        </section>
      ) : null}
      <section aria-label="Week by week" data-testid="creative-read-weeks">
        <h3 className="mx-section-title">Week by week</h3>
        <div className="mx-table-wrap"><table className="mx-table mx-table-numeric">
          <caption className="mx-visually-hidden">Four whole weeks, oldest first</caption>
          <thead><tr><th scope="col">Week of</th><th scope="col">Spend</th><th scope="col">Frequency</th><th scope="col">Click rate</th><th scope="col">CPM</th>{c.video ? <><th scope="col">Hook</th><th scope="col">Hold</th></> : null}</tr></thead>
          <tbody>{rows.map((w) => (
            <tr key={w.weekStart}><th scope="row">{w.weekStart}</th><td>{money(w.spend, cur)}</td><td>{w.frequency ?? unknown()}</td><td>{w.ctr ?? unknown()}</td><td>{w.cpm ?? unknown()}</td>{c.video ? <><td>{w.hook ?? unknown()}</td><td>{w.hold ?? unknown()}</td></> : null}</tr>
          ))}</tbody>
        </table></div>
        {hint ? <p className="mx-note" role="note" data-testid="creative-read-fatigue">{hint}</p> : null}
      </section>
      {c.evidence.limits.length ? (
        <section aria-label="What limits this read" data-testid="creative-read-limits">
          <h3 className="mx-section-title">What limits this read</h3>
          <ul className="mx-plain">{c.evidence.limits.map((l) => <li key={l} className="mx-note">{l}</li>)}</ul>
        </section>
      ) : null}
      <p className="mx-note" style={{ margin: 0 }}>The platform&apos;s own numbers, with no frame analysis and no AI. Advice only: nothing here changes an ad.</p>
    </div>
  );
}
