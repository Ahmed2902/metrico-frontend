"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/design-system";
import { formatDateTime } from "@/shared/lib/format";
import { listMembers } from "@/modules/team/team.api";
import { getBrainHistory, type BrainSlug } from "../business-brain.api";
import { historyEntries, type HistoryEntry } from "../brain-history.model";

/* Who changed a Business Brain section, when, and what changed, newest first. Loaded when it is opened, so a page of nine sections asks the server for nothing until someone looks. */

const LIMIT = 20;
const memberNames = new Map<string, Promise<Record<string, string>>>();
function namesFor(storeId: string): Promise<Record<string, string>> {
  let p = memberNames.get(storeId);
  if (!p) {
    // A role that cannot list members still gets the history: the people are just "A team member".
    p = listMembers(storeId).then((r) => Object.fromEntries(r.members.map((m) => [m.userId, m.name || m.email || "A team member"]))).catch(() => { memberNames.delete(storeId); return {}; });
    memberNames.set(storeId, p);
  }
  return p;
}

export function BrainHistory({ storeId, slug, version, currency }: { storeId: string; slug: BrainSlug; version: number; currency: string }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setEntries(null); setError(null);
    Promise.all([getBrainHistory(storeId, slug, LIMIT), namesFor(storeId)])
      .then(([res, names]) => { if (!cancelled) { setEntries(historyEntries(slug, res.versions, names, currency)); setMore(res.versions.length >= LIMIT); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the history."); });
    return () => { cancelled = true; };
  }, [open, storeId, slug, version, currency, attempt]);
  if (version === 0) return null;
  return (
    <div className="mx-stack" data-testid={`brain-history-${slug}`}>
      <div className="mx-row"><button type="button" className="mx-link-button" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} history of ${slug.replace(/-/g, " ")}`} onClick={() => setOpen(!open)}>{open ? "Hide history" : "History"}</button></div>
      {open ? (
        error ? <p className="mx-note" role="alert">{error} <Button onClick={() => setAttempt(attempt + 1)}>Try again</Button></p>
        : entries === null ? <p className="mx-note">Loading the history…</p>
        : entries.length === 0 ? <p className="mx-note">No changes recorded yet.</p> : (
          <ol className="mx-finding-list" data-testid={`brain-history-list-${slug}`}>
            {entries.map((e) => (
              <li key={e.version} data-version={e.version}>
                <strong>Version {e.version}</strong> <span className="mx-note">{e.who}{e.when ? ` · ${formatDateTime(e.when)}` : ""}</span>
                {e.first ? <div className="mx-note">First saved version.</div> : e.changes.length === 0 ? <div className="mx-note">The wording changed in a way this list cannot summarise.</div> : <ul className="mx-plain">{e.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>}
              </li>
            ))}
            {more ? <li className="mx-note">Showing the newest {LIMIT} versions.</li> : null}
          </ol>
        )
      ) : null}
    </div>
  );
}
