"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { can } from "@/modules/team/roles";
import { RestrictedState } from "@/shared/design-system";
import { ApiRequestError } from "@/shared/lib/api";
import { MEMORY_KINDS, addMemory, deleteMemory, getMemory, resultDue, setMemoryAiWrite, updateMemory, type MemoryInput, type MemoryItem, type MemoryKind, type MemoryRelatedType } from "./memory.api";
import { DEMO_MEMORY } from "./memory-demo";
import "@/modules/tracking/components/event-sharing.css";
import "./memory.css";

/* Memory: what you and your connected AI have written down about the business. Read and write. Saving to it never changes Shopify or an ad account. */
const KIND_LABEL = Object.fromEntries(MEMORY_KINDS.map((k) => [k.id, k.label])) as Record<MemoryKind, string>;
const KIND_TONE: Record<MemoryKind, "neutral" | "success" | "warning" | "danger"> = { FACT: "neutral", PREFERENCE: "neutral", DECISION: "warning", OUTCOME: "success", NOTE: "neutral" };
const RELATED: { id: MemoryRelatedType; label: string }[] = [{ id: "PRODUCT", label: "Product" }, { id: "CAMPAIGN", label: "Campaign" }, { id: "AD", label: "Ad" }, { id: "COLLECTION", label: "Collection" }, { id: "CUSTOMER_SEGMENT", label: "Customer segment" }, { id: "OTHER", label: "Other" }];
const todayText = () => new Date().toISOString().slice(0, 10);
const dateText = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");
const failure = (e: unknown) => (e instanceof ApiRequestError && e.code === "MEMORY_SENSITIVE_TEXT" ? e.message : e instanceof ApiRequestError && e.status === 403 ? "Only owners and admins can change memory." : e instanceof Error ? e.message : "Could not save this.");

type Draft = { kind: MemoryKind; title: string; body: string; occurredOn: string; followUpOn: string; relatedType: MemoryRelatedType | ""; relatedLabel: string };
const emptyDraft = (kind: MemoryKind = "NOTE"): Draft => ({ kind, title: "", body: "", occurredOn: "", followUpOn: "", relatedType: "", relatedLabel: "" });
const draftOf = (i: MemoryItem): Draft => ({ kind: i.kind, title: i.title, body: i.body, occurredOn: i.occurredOn?.slice(0, 10) ?? "", followUpOn: i.followUpOn?.slice(0, 10) ?? "", relatedType: i.related?.type ?? "", relatedLabel: i.related?.label ?? "" });
const inputOf = (d: Draft): MemoryInput => ({ kind: d.kind, title: d.title.trim(), body: d.body.trim(), occurredOn: d.occurredOn || null, followUpOn: d.followUpOn || null, relatedType: d.relatedType || null, relatedLabel: d.relatedType ? d.relatedLabel.trim() || null : null });

export function MemoryPage() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  if (!can(store?.role, "viewMoney")) return <RestrictedState title="Memory" what="The notes, decisions and outcomes kept about this business." />;
  return source === "live" && store?.id ? <LiveMemory key={store.id} storeId={store.id} role={store.role} /> : <MemoryView demo items={DEMO_MEMORY} total={DEMO_MEMORY.length} aiWriteEnabled={false} canWrite={false} canToggle={false} filter={null} />;
}

function LiveMemory({ storeId, role }: { storeId: string; role?: string | null }) {
  const [kind, setKind] = useState<MemoryKind | "">("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [data, setData] = useState<{ items: MemoryItem[]; total: number; aiWriteEnabled: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const reload = useCallback(() => setN((v) => v + 1), []);
  useEffect(() => { const t = setTimeout(() => setSearch(query), 250); return () => clearTimeout(t); }, [query]);
  useEffect(() => {
    let off = false;
    getMemory(storeId, { kind, query: search, includeArchived: archived }).then((d) => { if (!off) { setData(d); setError(null); } }, (e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load memory."); });
    return () => { off = true; };
  }, [storeId, kind, search, archived, n]);
  if (error) return <EmptyState title="Could not load memory" description={error} action={<Button onClick={reload}>Try again</Button>} />;
  if (!data) return <p className="mx-note">Loading…</p>;
  return <MemoryView storeId={storeId} items={data.items} total={data.total} aiWriteEnabled={data.aiWriteEnabled} canWrite={can(role, "editSettings")} canToggle={can(role, "manageAdmins")} reload={reload} filter={{ kind, setKind, query, setQuery, archived, setArchived }} />;
}

type Filter = { kind: MemoryKind | ""; setKind: (k: MemoryKind | "") => void; query: string; setQuery: (q: string) => void; archived: boolean; setArchived: (a: boolean) => void } | null;

function MemoryView({ storeId, demo = false, items, total, aiWriteEnabled, canWrite, canToggle, reload, filter }: { storeId?: string; demo?: boolean; items: MemoryItem[]; total: number; aiWriteEnabled: boolean; canWrite: boolean; canToggle: boolean; reload?: () => void; filter: Filter }) {
  const [adding, setAdding] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<{ id: string; draft: Draft } | null>(null);
  const [aiOn, setAiOn] = useState(aiWriteEnabled);
  useEffect(() => setAiOn(aiWriteEnabled), [aiWriteEnabled]);
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = useMemo(todayText, []);
  // The demo shows how it looks; its filters work on the sample entries and nothing is saved.
  const [dKind, setDKind] = useState<MemoryKind | "">(""); const [dQuery, setDQuery] = useState(""); const [dArch, setDArch] = useState(false);
  const f: NonNullable<Filter> = filter ?? { kind: dKind, setKind: setDKind, query: dQuery, setQuery: setDQuery, archived: dArch, setArchived: setDArch };
  const shown = demo ? items.filter((i) => (!f.kind || i.kind === f.kind) && (dArch || !i.archived) && `${i.title} ${i.body}`.toLowerCase().includes(f.query.trim().toLowerCase())) : items;
  const sorted = [...shown].sort((a, b) => (b.occurredOn ?? b.createdAt).localeCompare(a.occurredOn ?? a.createdAt));

  async function run(task: () => Promise<unknown>, done: string, after?: () => void) {
    if (!storeId) return;
    setBusy(true); setErrors(null); setNotice(null);
    try { await task(); setNotice(done); after?.(); reload?.(); } catch (e) { setErrors(failure(e)); } finally { setBusy(false); }
  }
  const toggleAi = (next: boolean) => storeId && run(async () => { await setMemoryAiWrite(storeId, next); setAiOn(next); }, next ? "Your connected AI can now save notes here." : "Your connected AI can no longer save notes here.");
  const save = (d: Draft, id?: string) => {
    if (!d.title.trim() || !d.body.trim()) { setErrors("Add a title and some text."); return; }
    return run(() => (id ? updateMemory(storeId!, id, inputOf(d)) : addMemory(storeId!, inputOf(d))), id ? "Saved." : "Added to memory.", () => { setAdding(null); setEditing(null); });
  };

  return (
    <div className="mx-stack" data-testid="memory-page">
      <Card title="Memory">
        <div className="mx-memory-head">
          <p className="mx-note" style={{ margin: 0 }}>Things you want your AI to remember about this business: facts, preferences, decisions and how they turned out. When on, your connected AI (Claude etc.) can save and archive notes here. It never changes Shopify or your ad accounts.</p>
          <label className="mx-memory-toggle">
            <button type="button" role="switch" aria-checked={aiOn} aria-label="Let my AI save to memory" className="mx-switch" disabled={demo || !canToggle || busy} onClick={() => void toggleAi(!aiOn)}><span aria-hidden="true" /></button>
            <span>Let my AI save to memory</span>
          </label>
          {!demo && !canToggle ? <p className="mx-note" style={{ margin: 0 }} data-testid="memory-toggle-owner">Only the store owner can change this.</p> : null}
        </div>
      </Card>
      {demo ? <p className="mx-note" role="status" data-testid="memory-demo-note">These are sample entries. Nothing you do here is saved in the demo.</p> : null}
      {notice ? <p role="status" className="mx-note" style={{ margin: 0 }} data-testid="memory-notice">{notice}</p> : null}
      {errors ? <p role="alert" className="mx-note" style={{ margin: 0, color: "var(--mx-danger)" }} data-testid="memory-error">{errors}</p> : null}
      <div className="mx-row mx-memory-bar">
        <div className="mx-chips" role="group" aria-label="Memory kinds">
          {[{ id: "", label: "All" }, ...MEMORY_KINDS].map((k) => <button key={k.id} type="button" className="mx-chip" aria-pressed={f.kind === k.id} onClick={() => f.setKind(k.id as MemoryKind | "")}>{k.label}</button>)}
        </div>
        <input type="search" aria-label="Search memory" placeholder="Search memory" value={f.query} onChange={(e) => f.setQuery(e.target.value)} />
        <label className="mx-note" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={f.archived} onChange={(e) => f.setArchived(e.target.checked)} /> Archived</label>
        {canWrite && !demo ? <Button variant="primary" onClick={() => { setAdding(emptyDraft()); setEditing(null); }}>Add memory</Button> : null}
        {!canWrite && !demo ? <span className="mx-note">Only owners and admins can add or change memory.</span> : null}
      </div>
      {adding ? <MemoryForm title="Add memory" draft={adding} busy={busy} onChange={setAdding} onCancel={() => setAdding(null)} onSave={() => save(adding)} /> : null}
      {sorted.length === 0 ? (
        <EmptyState title={f.query || f.kind || f.archived ? "Nothing matches" : "Memory is empty"} description={f.query || f.kind ? "Try another kind or search." : "Memory is where you keep what your AI should not forget: a supplier you trust, a price you will never go under, a decision you made and how it went. Add the first note, or let your AI save notes when you turn that on."} />
      ) : (
        <ol className="mx-memory-list" aria-label="Memory timeline">
          {sorted.map((i) => (
            <li key={i.id} className="mx-memory-item" data-kind={i.kind} data-archived={i.archived} data-testid={`memory-${i.id}`}>
              {editing?.id === i.id ? (
                <MemoryForm title="Edit memory" draft={editing.draft} busy={busy} onChange={(d) => setEditing({ id: i.id, draft: d })} onCancel={() => setEditing(null)} onSave={() => save(editing.draft, i.id)} />
              ) : (
                <>
                  <div className="mx-memory-top">
                    <Badge tone={KIND_TONE[i.kind]}>{KIND_LABEL[i.kind]}</Badge>
                    <strong>{i.title}</strong>
                    {i.archived ? <Badge tone="neutral">Archived</Badge> : null}
                    {resultDue(i, today) ? <Badge tone="warning">Result due</Badge> : null}
                  </div>
                  <p className="mx-memory-body">{i.body}</p>
                  <p className="mx-note mx-memory-meta">
                    <span data-testid="memory-source">{i.source === "AI" ? `Saved by ${i.sourceClient ?? "your AI"}` : "Saved by you"}</span>
                    {" · "}{dateText(i.occurredOn ?? i.createdAt)}
                    {i.related ? <> · {RELATED.find((r) => r.id === i.related!.type)?.label ?? "Related"}: {i.related.label ?? "—"}</> : null}
                    {i.kind === "DECISION" && i.followUpOn ? <> · Follow up {dateText(i.followUpOn)}</> : null}
                  </p>
                  {canWrite && !demo ? (
                    <div className="mx-row mx-memory-actions">
                      <Button onClick={() => { setEditing({ id: i.id, draft: draftOf(i) }); setAdding(null); }}>Edit</Button>
                      {i.kind === "DECISION" ? <Button onClick={() => { setAdding({ ...emptyDraft("OUTCOME"), title: `Result: ${i.title}`.slice(0, 120), body: `Outcome of the decision "${i.title}" (${dateText(i.occurredOn ?? i.createdAt)}): `, relatedType: i.related?.type ?? "", relatedLabel: i.related?.label ?? "" }); setEditing(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Add outcome</Button> : null}
                      <Button disabled={busy} onClick={() => void run(() => updateMemory(storeId!, i.id, { archived: !i.archived }), i.archived ? "Restored." : "Archived.")}>{i.archived ? "Restore" : "Archive"}</Button>
                      <Button disabled={busy} onClick={() => { if (window.confirm(`Delete "${i.title}" for good? This cannot be undone.`)) void run(() => deleteMemory(storeId!, i.id), "Deleted."); }}>Delete</Button>
                    </div>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="mx-note" style={{ margin: 0 }}>{total} {total === 1 ? "entry" : "entries"}{f.archived ? ", archived included" : ""}. Do not save emails, card numbers, passwords or tokens here.</p>
    </div>
  );
}

function MemoryForm({ title, draft, busy, onChange, onCancel, onSave }: { title: string; draft: Draft; busy: boolean; onChange: (d: Draft) => void; onCancel: () => void; onSave: () => void }) {
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => onChange({ ...draft, [k]: v });
  return (
    <form className="mx-memory-form" aria-label={title} onSubmit={(e) => { e.preventDefault(); onSave(); }}>
      <h3 className="mx-section-title" style={{ margin: 0 }}>{title}</h3>
      <div className="mx-memory-grid">
        <label className="mx-filter-field"><span>Kind</span><select aria-label="Kind" value={draft.kind} onChange={(e) => set("kind", e.target.value as MemoryKind)}>{MEMORY_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
        <label className="mx-filter-field"><span>Title</span><input aria-label="Title" maxLength={120} value={draft.title} onChange={(e) => set("title", e.target.value)} /></label>
        <label className="mx-filter-field"><span>Date (optional)</span><input aria-label="Date" type="date" value={draft.occurredOn} onChange={(e) => set("occurredOn", e.target.value)} /></label>
        {draft.kind === "DECISION" ? <label className="mx-filter-field"><span>Check the result on</span><input aria-label="Follow-up date" type="date" value={draft.followUpOn} onChange={(e) => set("followUpOn", e.target.value)} /></label> : null}
        <label className="mx-filter-field"><span>About (optional)</span><select aria-label="Related to" value={draft.relatedType} onChange={(e) => set("relatedType", e.target.value as MemoryRelatedType | "")}><option value="">Nothing in particular</option>{RELATED.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
        {draft.relatedType ? <label className="mx-filter-field"><span>Name</span><input aria-label="Related name" maxLength={120} value={draft.relatedLabel} onChange={(e) => set("relatedLabel", e.target.value)} /></label> : null}
      </div>
      <label className="mx-filter-field"><span>What to remember</span><textarea aria-label="What to remember" rows={4} maxLength={2000} value={draft.body} onChange={(e) => set("body", e.target.value)} /></label>
      <div className="mx-row"><Button variant="primary" type="submit" disabled={busy}>Save</Button><Button type="button" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}
