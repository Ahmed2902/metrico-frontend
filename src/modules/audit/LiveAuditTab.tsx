"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { formatStoreDate, storeDayBound } from "@/shared/lib/store-time";
import { listMembers, type StoreMember } from "@/modules/team/team.api";
import { getAuditCatalogue, listAudit, type AuditCatalogue, type AuditEntry } from "./audit.api";
import { EMPTY, NO_MATCH, READ_ONLY_NOTE, actionsFor, actorLabel, categoryLabel, metadataFacts, peopleIn, type Person } from "./audit.model";

const PAGE = 50;

/* Who changed what in this store, newest first. Read-only. The summary is the row's title. System entries are Metrico or Shopify. */
export function LiveAuditTab({ storeId, timeZone, demo = false }: { storeId: string; timeZone: string; /** The demo store: its people are the ones in its history, never the real store's members. */ demo?: boolean }) {
  const [catalogue, setCatalogue] = useState<AuditCatalogue | null>(null);
  const [members, setMembers] = useState<StoreMember[]>([]);
  const [seen, setSeen] = useState<Person[]>([]);
  const [category, setCategory] = useState("");
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [items, setItems] = useState<AuditEntry[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => { getAuditCatalogue(storeId).then(setCatalogue).catch(() => setCatalogue(null)); if (!demo) listMembers(storeId).then((r) => setMembers(r.members)).catch(() => setMembers([])); }, [storeId, demo]);

  const query = useCallback((c?: string) => ({
    category: category || undefined, action: action || undefined, actor: actor || undefined,
    from: from ? storeDayBound(from, "start", timeZone) : undefined, to: to ? storeDayBound(to, "end", timeZone) : undefined, limit: PAGE, cursor: c,
  }), [category, action, actor, from, to, timeZone]);

  useEffect(() => {
    let cancelled = false;
    setItems(null); setError(null); setCursor(null);
    listAudit(storeId, query()).then((r) => { if (!cancelled) { setItems(r.items); setCursor(r.nextCursor); setSeen((cur) => peopleIn(r.items, cur)); } }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the history."); });
    return () => { cancelled = true; };
  }, [storeId, query, attempt]);

  const showMore = async () => {
    if (!cursor) return;
    setMore(true);
    try { const r = await listAudit(storeId, query(cursor)); setItems((cur) => [...(cur ?? []), ...r.items]); setCursor(r.nextCursor); setSeen((cur) => peopleIn(r.items, cur)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load more."); }
    finally { setMore(false); }
  };
  const people: Person[] = demo ? seen : members.map((m) => ({ id: m.userId, name: m.name ?? m.email ?? "Unknown person" }));
  const filtered = !!(category || action || actor || from || to);
  const actions = catalogue ? actionsFor(catalogue.actions, category) : [];

  return (
    <div className="mx-stack" data-testid="audit-live">
      <Card title="History" padded={false}>
        <div className="mx-stack" style={{ padding: "var(--mx-space-3) var(--mx-space-4)" }}>
          <p className="mx-note" style={{ margin: 0 }} data-testid="audit-note">{READ_ONLY_NOTE}</p>
          <div className="mx-row">
            <label className="mx-filter-field"><span>Category</span>
              <select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setAction(""); }}>
                <option value="">All categories</option>
                {(catalogue?.categories ?? []).map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
              </select>
            </label>
            <label className="mx-filter-field"><span>Action</span>
              <select aria-label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
                <option value="">All actions</option>
                {actions.map((a) => <option key={a.action} value={a.action}>{a.label}</option>)}
              </select>
            </label>
            <label className="mx-filter-field"><span>Who</span>
              <select aria-label="Who" value={actor} onChange={(e) => setActor(e.target.value)}>
                <option value="">Everyone</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="mx-filter-field"><span>From</span><input type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="mx-filter-field"><span>To</span><input type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
            {filtered ? <Button variant="ghost" onClick={() => { setCategory(""); setAction(""); setActor(""); setFrom(""); setTo(""); }}>Clear filters</Button> : null}
          </div>
        </div>
        {error ? <div role="alert" data-testid="audit-error" style={{ padding: "var(--mx-space-4)" }}>{error} <Button variant="ghost" onClick={() => setAttempt((a) => a + 1)}>Try again</Button></div>
          : !items ? <p className="mx-note" role="status" style={{ padding: "var(--mx-space-4)", margin: 0 }}>Loading…</p>
          : items.length === 0 ? <EmptyState title={filtered ? NO_MATCH : EMPTY} description={filtered ? "Try a wider period or fewer filters." : "Changes to connections, costs, the team, sharing and settings appear here."} />
          : (
            <ul className="mx-finding-list" data-testid="audit-list">
              {items.map((e) => {
                const facts = metadataFacts(e.metadata);
                return (
                  <li key={e.id} data-entry={e.id} data-actor={e.actor.kind}>
                    <div className="mx-finding-head"><strong>{e.summary}</strong><Badge tone="neutral">{categoryLabel(e.category)}</Badge></div>
                    <p className="mx-note" style={{ margin: 0 }}>{actorLabel(e.actor, e.action)} · {formatStoreDate(e.at, timeZone, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                    {facts.length ? <p className="mx-note" style={{ margin: 0 }}>{facts.map((f) => f.text).join(" · ")}</p> : null}
                  </li>
                );
              })}
            </ul>
          )}
        {cursor ? <div style={{ padding: "var(--mx-space-3) var(--mx-space-4)" }}><Button onClick={() => void showMore()} disabled={more}>{more ? "Loading…" : "Show more"}</Button></div> : null}
      </Card>
    </div>
  );
}
