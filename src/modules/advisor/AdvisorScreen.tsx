"use client";

import { guardMoney } from "@/shared/lib/money-access";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, ChannelMark, CreativeThumb, DsPageHeader, Drawer, EmptyState, FilterBar, Pips, ProductImage } from "@/shared/design-system";
import { SourceLabel, Value } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { getFindingsFeed } from "./advisor-feed.api";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { FINDING_GROUPS, type AdvisorData, type EvidenceRow, type Finding, type FindingGroup } from "@/modules/demo-data/types";
import { useSession } from "@/modules/session/SessionProvider";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";
import { formatStoreDate, storeToday } from "@/shared/lib/store-time";
import { useSearchParams } from "next/navigation";
import { SeverityIcon } from "./SeverityIcon";
import { AdvisorSummary } from "./AdvisorSummary";
import { LiveAdvisorScreen } from "./LiveAdvisorScreen";
import { DISMISS_REASONS, STATE_LABEL, askAiPrompt, effectiveStatus, markSeen, setStatus, type FindingState, type StatusMap } from "./advisor-status";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const FORMAT: Record<EvidenceRow["unit"], (n: number) => string> = {
  egp, pct: (n) => `${(n * 100).toFixed(1)}%`, count: (n) => String(Math.round(n)), units: (n) => `${Math.round(n)} units`, days: (n) => `${Math.round(n)} days`, ratio: (n) => n.toFixed(1),
};
const impactValue = (f: Finding) => ("value" in f.impact && typeof f.impact.value === "number" ? f.impact.value : -1);

const CONFIDENCE: Record<Finding["confidence"], number> = { low: 2, medium: 3, high: 5 };

/** What the finding is about, as pictures: the products and the ad creatives involved. */
function FindingVisual({ finding, size = "sm" }: { finding: Finding; size?: "sm" | "lg" }) {
  const v = finding.visual;
  if (!v || (!v.products?.length && !v.creatives?.length)) return null;
  return (
    <ul className={`mx-finding-visual mx-finding-visual-${size}`} aria-label="Involved in this finding">
      {v.products?.map((p) => (
        <li key={p.id}><ProductImage productId={p.id} title={p.title} size={size === "lg" ? "lg" : "md"} /><span>{p.title}</span></li>
      ))}
      {v.creatives?.map((c) => (
        <li key={c.id} className="mx-finding-visual-creative">
          <span className="mx-finding-visual-thumb"><CreativeThumb productId={c.productId} productTitle={c.productTitle} channel={c.channel} name={c.name} video={c.video} size={size === "lg" ? "lg" : "sm"} /></span>
          <span><ChannelMark channel={c.channel} size={14} /> {c.name}</span>
        </li>
      ))}
    </ul>
  );
}

function useLocalStatus(key: string): [StatusMap, (updater: (current: StatusMap) => StatusMap) => void] {
  const [map, setMap] = useState<StatusMap>({});
  useEffect(() => {
    try { setMap(JSON.parse(window.sessionStorage.getItem(key) ?? "{}") as StatusMap); } catch { setMap({}); }
  }, [key]);
  const update = useCallback((updater: (current: StatusMap) => StatusMap) => {
    setMap((current) => {
      const next = updater(current);
      try { window.sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* memory only */ }
      return next;
    });
  }, [key]);
  return [map, update];
}

export function AdvisorScreen() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  if (source === "live" && store?.id) return <LiveAdvisorScreen key={store.id} storeId={store.id} currency={store.currencyCode} role={store.role} />;
  return store?.id ? <DemoServerAdvisor storeId={store.id} currency={store.currencyCode ?? "EGP"} role={store.role} /> : <DemoAdvisorScreen />;
}

/** Demo: the findings the server's demo dataset produces (real rules on simulated data). A store with no demo catalogue, or a server that cannot answer, falls back to the local sample findings. */
function DemoServerAdvisor({ storeId, currency, role }: { storeId: string; currency: string; role?: string | null }) {
  const [scenario] = useDemoScenario(storeId);
  const [ok, setOk] = useState<{ key: string; ok: boolean } | null>(null);
  const key = `${storeId}|${scenario}`;
  useEffect(() => {
    let cancelled = false;
    getFindingsFeed(storeId, { status: "ALL", pageSize: 1 }).then((f) => { if (!cancelled) setOk({ key, ok: f.total > 0 }); }, () => { if (!cancelled) setOk({ key, ok: false }); });
    return () => { cancelled = true; };
  }, [key, storeId]);
  if (!ok || ok.key !== key) return <EmptyState title="Loading…" />;
  return ok.ok ? <LiveAdvisorScreen key={key} storeId={storeId} currency={currency} role={role} demo /> : <DemoAdvisorScreen />;
}

function DemoAdvisorScreen() {
  const { store } = useSession();
  const { timeZone } = useSharedFilters();
  const params = useSearchParams();
  const { data, loading, error, scenario } = useAreaData<AdvisorData>("advisor", (c, r) => c.advisor(r));
  const today = useMemo(() => storeToday(timeZone), [timeZone]);
  const [statuses, update] = useLocalStatus(`metrico:advisor-status:${store?.id ?? "none"}:${scenario}`);
  const [open, setOpen] = useState<Finding | null>(null);
  const [show, setShow] = useState<"active" | "all">("active");
  const [copied, setCopied] = useState<string | null>(null);

  const visible = useMemo(() => {
    const findings = data?.findings ?? [];
    return findings.filter((f) => show === "all" || ["new", "seen"].includes(effectiveStatus(statuses, f.id, today).state));
  }, [data, statuses, today, show]);

  function openFinding(f: Finding) { update((m) => markSeen(m, f.id, today)); setOpen(f); }
  function change(f: Finding, state: FindingState, extra?: { reason?: string; until?: string }) {
    update((m) => setStatus(m, f.id, { state, ...extra }));
  }
  async function copyPrompt(f: Finding) {
    const text = askAiPrompt(f);
    try { await navigator.clipboard.writeText(text); } catch { /* shown below as text */ }
    setCopied(`${f.id}: ${text}`);
  }

  const grouped: [FindingGroup, Finding[]][] = FINDING_GROUPS.map((group) => [group, visible.filter((f) => f.group === group).sort((a, b) => impactValue(b) - impactValue(a))] as [FindingGroup, Finding[]]).filter(([, list]) => list.length > 0);
  const link = (href: string) => carryFilters(href, params);

  return (
    <div className="mx-page" data-testid="advisor-screen">
      <DsPageHeader title="Advisor" description="What needs attention, why it matters and what to check next. Advice only: Metrico never changes your ads, orders or shipments." preview actions={<ScenarioSwitch live />} />
      {error ? <EmptyState title="Could not load the Advisor" description={error} /> : loading || !data ? <EmptyState title="Loading…" /> : (
        <div className="mx-stack">
          {(() => {
            const n = (sev: string) => visible.filter((f) => f.severity === sev).length;
            const amounts = visible.map((f) => (f.impact.kind !== "unknown" && "value" in f.impact && typeof f.impact.value === "number" ? f.impact.value : null));
            const known = amounts.filter((v): v is number => v !== null);
            return <AdvisorSummary high={n("high")} medium={n("medium")} low={n("low")} impact={known.length ? `${egp(known.reduce((a, b) => a + b, 0))}` : null} unknownImpact={amounts.length - known.length} />;
          })()}
          <FilterBar label="Advisor view">
            <label className="mx-filter-field"><span>Show</span>
              <select aria-label="Show findings" value={show} onChange={(e) => setShow(e.target.value as "active" | "all")}>
                <option value="active">New and seen</option><option value="all">All, including done, dismissed and snoozed</option>
              </select>
            </label>
            <span className="mx-filter-meta">{visible.length} of {data.findings.length} findings</span>
          </FilterBar>

          {grouped.length === 0 ? <EmptyState title="Nothing needs attention" description="Findings you finished, dismissed or snoozed are hidden. Show all to see them again." /> : null}
          {grouped.map(([group, list]) => (
            <Card key={group} title={group} padded={false}>
              <ul className="mx-finding-list">
                {list.map((f) => {
                  const status = effectiveStatus(statuses, f.id, today);
                  return (
                    <li key={f.id} id={f.id} data-testid={`finding-${f.id}`} data-status={status.state} data-severity={f.severity} className="mx-finding-row">
                      <SeverityIcon severity={f.severity} />
                      <div className="mx-finding-body">
                      <div className="mx-finding-head">
                        <Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge>
                        <strong>{f.title}</strong>
                        <Badge tone={status.state === "new" ? "info" : "neutral"}>{STATE_LABEL[status.state]}{status.state === "snoozed" && status.until ? ` until ${formatStoreDate(status.until, timeZone)}` : ""}</Badge>
                      </div>
                      <p>{f.why}</p>
                      <FindingVisual finding={f} />
                      <dl className="mx-finding-meta">
                        <div><dt>Estimated impact</dt><dd className="mx-finding-impact"><Value state={f.impact} format={(n) => `${egp(n)} / month`} /></dd></div>
                        <div><dt>Confidence</dt><dd>{f.confidence} <Pips value={CONFIDENCE[f.confidence]} label="Confidence" /></dd></div>
                        <div><dt>Data as of</dt><dd>{formatStoreDate(f.freshness, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</dd></div>
                      </dl>
                      <p className="mx-finding-next"><strong>Next check:</strong> {f.nextCheck}</p>
                      {status.state === "dismissed" && status.reason ? <p className="mx-finding-reason">Dismissed: {status.reason}</p> : null}
                      <div className="mx-row">
                        <Button onClick={() => openFinding(f)}>View evidence</Button>
                        <Button variant="ghost" onClick={() => void copyPrompt(f)}>Ask your AI about this</Button>
                      </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
          {copied ? (
            <Card title="Prompt copied for your AI">
              <p data-testid="ai-prompt" style={{ margin: 0 }}>{copied.slice(copied.indexOf(": ") + 2)}</p>
            </Card>
          ) : null}
        </div>
      )}

      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? "Evidence"}>
        {open ? <EvidenceBody finding={open} status={effectiveStatus(statuses, open.id, today)} today={today} onChange={(state, extra) => change(open, state, extra)} link={link} /> : null}
      </Drawer>
    </div>
  );
}

function EvidenceBody({ finding, status, today, onChange, link }: { finding: Finding; status: ReturnType<typeof effectiveStatus>; today: string; onChange(state: FindingState, extra?: { reason?: string; until?: string }): void; link(href: string): string }) {
  const [reason, setReason] = useState<string>(DISMISS_REASONS[0]);
  const [until, setUntil] = useState(() => new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10));
  return (
    <div className="mx-stack" data-testid="evidence-drawer">
      <div className="mx-evidence-summary" data-severity={finding.severity}>
        <SeverityIcon severity={finding.severity} />
        <div>
          <span className="mx-evidence-summary-label">Estimated impact</span>
          <strong className="mx-evidence-summary-value"><Value state={finding.impact} format={(n) => `${egp(n)} / month`} /></strong>
        </div>
        <div className="mx-evidence-summary-side"><span className="mx-evidence-summary-label">Confidence: {finding.confidence}</span><Pips value={CONFIDENCE[finding.confidence]} label="Confidence" /></div>
      </div>
      <FindingVisual finding={finding} size="lg" />
      <p style={{ margin: 0 }}>{finding.evidence}</p>
      <ul className="mx-evidence mx-evidence-tiles" aria-label="Numbers behind this finding">
        {finding.evidenceRows.map((r) => (
          <li key={r.label}>
            <span className="mx-evidence-label">{r.label}</span>
            <span className="mx-evidence-value"><Value state={r.value} format={FORMAT[r.unit]} />{r.source ? <SourceLabel source={r.source} /> : r.sourceLabel ? <span className="mx-source">{r.sourceLabel}</span> : null}</span>
          </li>
        ))}
      </ul>
      <p style={{ margin: 0 }}><strong>Suggestion:</strong> {finding.suggestion}</p>
      <Link className="mx-card-link" href={link(finding.href)}>{finding.linkLabel}</Link>
      <fieldset className="mx-status-box">
        <legend>Status: {STATE_LABEL[status.state]}</legend>
        <div className="mx-row">
          <Button onClick={() => onChange("done")}>Mark done</Button>
          <Button onClick={() => onChange("new")}>Mark as new</Button>
        </div>
        <div className="mx-row">
          <label className="mx-filter-field"><span>Reason</span>
            <select aria-label="Dismiss reason" value={reason} onChange={(e) => setReason(e.target.value)}>{DISMISS_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <Button onClick={() => onChange("dismissed", { reason })}>Dismiss</Button>
        </div>
        <div className="mx-row">
          <label className="mx-filter-field"><span>Snooze until</span><input type="date" aria-label="Snooze until" value={until} min={today} onChange={(e) => setUntil(e.target.value)} /></label>
          <Button onClick={() => until >= today && onChange("snoozed", { until })}>Snooze</Button>
        </div>
      </fieldset>
    </div>
  );
}
