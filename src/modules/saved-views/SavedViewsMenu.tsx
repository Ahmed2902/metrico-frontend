"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge, Button } from "@/shared/design-system";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";
import { createSavedView, deleteSavedView, isForbidden, isGone, isLimit, isNameTaken, listSavedViews, updateSavedView, type SavedView, type Visibility } from "./saved-views.api";
import { LIMIT_TEXT, NAME_TAKEN, TEAM_NAME_TAKEN, VISIBILITY_LABEL, isCurrent, paramsFromSearch, savedViewArea, validateName, viewHref } from "./saved-views.model";

/* A saved view is this screen's filters under a name. It keeps the filters, never the numbers, so opening it shows today's data. Real data only: a demo store
   has no backend to keep views in. */
/** `standalone` puts the menu in its own slim row, for screens that have no shared filter bar. */
export function SavedViewsMenu({ standalone = false }: { standalone?: boolean }) {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const pathname = usePathname();
  const params = useSearchParams();
  const area = savedViewArea(pathname, params);
  if (source !== "live" || !store?.id || !area) return null;
  const menu = <Menu key={`${store.id}:${area}`} align={standalone ? "end" : "start"} storeId={store.id} area={area} pathname={pathname} search={params.toString()} />;
  return standalone ? <div className="mx-saved-views-row" data-testid="saved-views-row" style={{ display: "flex", justifyContent: "flex-end", paddingBlockEnd: "var(--mx-space-2)" }}>{menu}</div> : menu;
}

function Menu({ storeId, area, pathname, search, align }: { align: "start" | "end"; storeId: string; area: NonNullable<ReturnType<typeof savedViewArea>>; pathname: string; search: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [views, setViews] = useState<SavedView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [name, setName] = useState("");
  const { store } = useSession();
  const mayShare = can(store?.role, "shareViews");
  const [visibility, setVisibility] = useState<Visibility>("PERSONAL");
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    setError(null);
    listSavedViews(storeId, area).then((r) => setViews(r.views)).catch((e: unknown) => { setViews(null); setError(e instanceof Error ? e.message : "Could not load saved views."); });
  }, [storeId, area]);
  useEffect(() => { if (open) load(); }, [open, load]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey); document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const fail = (e: unknown, team: boolean) => setNotice({ tone: "danger", text: isNameTaken(e) ? (team ? TEAM_NAME_TAKEN : NAME_TAKEN) : isLimit(e) ? LIMIT_TEXT : isForbidden(e) ? "You are not allowed to change this view." : isGone(e) ? "This view no longer exists." : e instanceof Error ? e.message : "Could not save this view." });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateName(name);
    if (!v.ok) { setNotice({ tone: "danger", text: v.error }); return; }
    setBusy(true); setNotice(null);
    try { const made = await createSavedView(storeId, { name: v.name, area, visibility, params: paramsFromSearch(search) }); setViews((cur) => [...(cur ?? []), made]); setName(""); setNotice({ tone: "success", text: `Saved “${made.name}”.` }); }
    catch (err) { fail(err, visibility === "TEAM"); if (isGone(err)) load(); }
    finally { setBusy(false); }
  };
  const apply = (v: SavedView) => { setOpen(false); router.push(viewHref(pathname, v)); };
  const rename = async () => {
    if (!renaming) return;
    const v = validateName(renaming.name);
    if (!v.ok) { setNotice({ tone: "danger", text: v.error }); return; }
    setBusy(true); setNotice(null);
    try { const next = await updateSavedView(storeId, renaming.id, { name: v.name }); setViews((cur) => (cur ?? []).map((x) => (x.id === next.id ? next : x))); setRenaming(null); setNotice({ tone: "success", text: "Renamed." }); }
    catch (err) { fail(err, views?.find((x) => x.id === renaming.id)?.visibility === "TEAM"); }
    finally { setBusy(false); }
  };
  const share = async (v: SavedView) => {
    const next: Visibility = v.visibility === "TEAM" ? "PERSONAL" : "TEAM";
    setBusy(true); setNotice(null);
    try { const out = await updateSavedView(storeId, v.id, { visibility: next }); setViews((cur) => (cur ?? []).map((x) => (x.id === out.id ? out : x))); setNotice({ tone: "success", text: next === "TEAM" ? `“${v.name}” is now shared with the team.` : `“${v.name}” is now only yours.` }); }
    catch (err) { fail(err, next === "TEAM"); }
    finally { setBusy(false); }
  };
  const remove = async (v: SavedView) => {
    setBusy(true); setNotice(null);
    try { await deleteSavedView(storeId, v.id); setViews((cur) => (cur ?? []).filter((x) => x.id !== v.id)); setNotice({ tone: "success", text: `Deleted “${v.name}”.` }); }
    catch (err) { fail(err, false); if (isGone(err)) load(); }
    finally { setBusy(false); }
  };

  return (
    <div ref={root} className="mx-saved-views" data-testid="saved-views" style={{ position: "relative" }}>
      <Button variant="ghost" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>Saved views</Button>
      {open ? (
        <div role="dialog" aria-label="Saved views" data-testid="saved-views-panel" data-align={align} className="mx-saved-views-panel mx-stack">
          <p className="mx-note" style={{ margin: 0 }}>A saved view keeps this screen&apos;s filters, not its numbers, so it always shows today&apos;s data.</p>
          {error ? <p role="alert" style={{ margin: 0 }}>{error} <Button variant="ghost" onClick={load}>Try again</Button></p> : !views ? <p className="mx-note" style={{ margin: 0 }}>Loading…</p> : views.length === 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="saved-views-empty">No saved views here yet.</p> : (
            <ul className="mx-plain" data-testid="saved-views-list">
              {views.map((v) => (
                <li key={v.id} data-view={v.id} data-visibility={v.visibility} className="mx-stack" style={{ gap: "var(--mx-space-1)" }}>
                  {renaming?.id === v.id ? (
                    <div className="mx-row">
                      <input aria-label="New name" value={renaming.name} maxLength={80} onChange={(e) => setRenaming({ id: v.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void rename(); }} />
                      <Button onClick={() => void rename()} disabled={busy}>Save name</Button>
                      <Button variant="ghost" onClick={() => setRenaming(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <div className="mx-row">
                      <button type="button" className="mx-link-button" onClick={() => apply(v)} aria-current={isCurrent(v, search) ? "true" : undefined} data-testid={`view-${v.id}`}>{v.name}</button>
                      <Badge tone={v.visibility === "TEAM" ? "info" : "neutral"}>{v.visibility === "TEAM" ? "Team" : "Only me"}</Badge>
                      {isCurrent(v, search) ? <span className="mx-note">showing now</span> : null}
                    </div>
                  )}
                  {v.canEdit || v.canChangeVisibility ? (
                    <div className="mx-row">
                      {v.canEdit ? <Button variant="ghost" onClick={() => setRenaming({ id: v.id, name: v.name })} aria-label={`Rename ${v.name}`}>Rename</Button> : null}
                      {v.canChangeVisibility ? <Button variant="ghost" disabled={busy} onClick={() => void share(v)} aria-label={`${v.visibility === "TEAM" ? "Make private" : "Share with the team"}: ${v.name}`}>{v.visibility === "TEAM" ? "Make private" : "Share with the team"}</Button> : null}
                      {v.canEdit ? <Button variant="ghost" disabled={busy} onClick={() => void remove(v)} aria-label={`Delete ${v.name}`}>Delete</Button> : null}
                    </div>
                  ) : <span className="mx-note">{v.isMine ? "" : "Shared by a teammate. Only they or an admin can change it."}</span>}
                </li>
              ))}
            </ul>
          )}
          <form className="mx-stack" onSubmit={save} aria-label="Save this view">
            <label className="mx-filter-field"><span>Save these filters as</span><input aria-label="View name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="For example: Last 30 days, Meta only" /></label>
            {mayShare ? <label className="mx-filter-field"><span>Who can see it</span>
              <select aria-label="Who can see this view" value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>{(Object.keys(VISIBILITY_LABEL) as Visibility[]).map((k) => <option key={k} value={k}>{VISIBILITY_LABEL[k]}</option>)}</select>
            </label> : <p className="mx-note" style={{ margin: 0 }} data-testid="views-personal-only">Your role can save views for yourself only.</p>}
            <div><Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save view"}</Button></div>
          </form>
          {notice ? <p role="status" data-tone={notice.tone} className="mx-note" style={{ margin: 0 }} data-testid="saved-views-notice">{notice.text}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
