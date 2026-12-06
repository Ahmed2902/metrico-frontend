"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, ScoreRing } from "@/shared/design-system";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSearchParams } from "next/navigation";
import { getDataQuality, type DataQuality } from "../data-quality.api";
import { AREA_LABEL, SCORE_FORMULA, SEVERITY, countText, fixHref, moneyText, scoreText, scoreTone } from "../data-quality.model";

const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;

/* Everything that makes the store's numbers less trustworthy, in one place, most serious first. An area that could not be read says so: it is never
   shown as clean. The money at stake is Unknown unless Metrico really knows it. */
export function LiveDataQuality({ storeId }: { storeId: string }) {
  const params = useSearchParams();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DataQuality | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getDataQuality(storeId, days)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load data quality."); });
    return () => { cancelled = true; };
  }, [storeId, days, attempt]);
  if (error) return <EmptyState title="Could not load data quality" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <EmptyState title="Loading…" />;
  const checked = data.areas.filter((a) => a.state === "AVAILABLE").length;
  return (
    <div className="mx-stack" data-testid="data-quality-live">
      <Card
        title="Data health"
        actions={<label className="mx-filter-field"><span>Period</span><select aria-label="Data quality period" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}</select></label>}
      >
        <div className="mx-quality-summary" data-testid="dq-summary">
          <span title={SCORE_FORMULA}><ScoreRing value={data.overallScore ?? 0} label={data.overallScore === null ? "unknown" : "trust"} tone={scoreTone(data.overallScore)} size={104} /></span>
          <div className="mx-stack" style={{ flex: 1, minInlineSize: 220 }}>
            <p style={{ margin: 0 }} data-testid="dq-overall"><strong>Trust score: {scoreText(data.overallScore)}</strong>{data.overallScore === null ? " (no area could be checked)" : ` (${checked} of ${data.areas.length} areas checked)`}</p>
            <p className="mx-note" style={{ margin: 0 }} data-testid="dq-formula">{SCORE_FORMULA}</p>
            <p style={{ margin: 0 }} data-testid="dq-counts"><Badge tone="danger">{data.counts.critical} critical</Badge> <Badge tone="warning">{data.counts.warning} need attention</Badge> <Badge tone="neutral">{data.counts.info} for information</Badge></p>
          </div>
        </div>
      </Card>

      <section aria-label="Areas" className="mx-grid" data-testid="dq-areas">
        {data.areas.map((a) => (
          <div key={a.area} className="mx-ai-card" data-area={a.area} data-state={a.state}>
            <h3 style={{ margin: 0 }}>{AREA_LABEL[a.area]}</h3>
            {a.state === "UNAVAILABLE" ? (
              <p style={{ margin: 0 }} data-testid={`dq-unavailable-${a.area}`}><Badge tone="warning">Could not check</Badge> <span className="mx-note">{a.reason ?? "This source could not be read."}</span></p>
            ) : (
              <p style={{ margin: 0 }} data-testid={`dq-score-${a.area}`}><strong>{scoreText(a.score)}</strong> <span className="mx-note">/ 100 · {a.items} {a.items === 1 ? "item" : "items"}</span></p>
            )}
          </div>
        ))}
      </section>

      <Card title={`${data.items.length} ${data.items.length === 1 ? "thing" : "things"} to know`} padded={false}>
        {data.items.length === 0 ? <EmptyState title="Nothing to flag" description={checked === data.areas.length ? "Every area was checked and nothing is making your numbers less trustworthy." : "The areas that could be checked are clear. The others say why they could not be."} /> : (
          <ul className="mx-finding-list" data-testid="dq-items">
            {data.items.map((i) => {
              const n = countText(i);
              return (
                <li key={i.id} data-testid={`dq-${i.id}`} data-severity={i.severity} data-area={i.area}>
                  <div className="mx-finding-head"><Badge tone={SEVERITY[i.severity].tone}>{SEVERITY[i.severity].label}</Badge><strong>{i.title}</strong><span className="mx-note">{AREA_LABEL[i.area]}</span></div>
                  <p>{i.message}</p>
                  <dl className="mx-finding-meta">
                    {n ? <div><dt>Affects</dt><dd>{n}</dd></div> : null}
                    <div><dt>Money affected</dt><dd data-testid={`dq-money-${i.id}`}>{i.moneyAffected === null ? unknown("Metrico cannot work out the amount from the data it has") : moneyText(i.moneyAffected)}</dd></div>
                  </dl>
                  {i.fix ? <Link className="mx-card-link" href={carryFilters(fixHref(i.fix.path), params)}>{i.fix.label}</Link> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {data.courierMode === "none" ? <p className="mx-note" style={{ margin: 0 }}>Without a courier, delivery checks stay off. They start once you connect one.</p> : null}
    </div>
  );
}

