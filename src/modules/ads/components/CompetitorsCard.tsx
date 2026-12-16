"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, EmptyState } from "@/shared/design-system";
import { getBusinessBrain, type BrainSection } from "@/modules/settings/business-brain.api";

/* Competitors you have noted in the Business Brain (AHM-305), with a link to each one's Meta Ad Library page. Editing happens in the Brain. */
export function CompetitorsCard({ storeId }: { storeId: string }) {
  const [section, setSection] = useState<BrainSection<"competitors"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let off = false;
    getBusinessBrain(storeId).then((b) => { if (!off) { setSection(b.sections.competitors); setError(null); } }).catch((e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { off = true; };
  }, [storeId, n]);
  const items = section?.value.items ?? [];
  return (
    <Card title="Competitors" actions={<Link className="mx-card-link" href="/app/settings?tab=brain#brain-competitors">Edit in Business Brain</Link>}>
      <div data-testid="ads-competitors">
        {error ? <EmptyState title="Could not load competitors" description={error} action={<Button onClick={() => setN((v) => v + 1)}>Try again</Button>} />
          : !section ? <p className="mx-note">Loading…</p>
          : !items.length ? <p className="mx-note" style={{ margin: 0 }}>No competitors added yet. Add them in the Business Brain.</p>
          : (
            <ul className="mx-plain" aria-label="Competitors">
              {items.map((c, i) => {
                const link = section.adLibraryLinks?.[i];
                return (
                  <li key={c.id ?? i} data-testid={`ads-competitor-${i}`}>
                    <strong>{c.name}</strong>{c.priceNotes?.length ? <span className="mx-note"> · {c.priceNotes[c.priceNotes.length - 1]!.date}: {c.priceNotes[c.priceNotes.length - 1]!.text}</span> : null}
                    {link ? <> <a className="mx-card-link" href={link.url} target="_blank" rel="noopener noreferrer">Open in Meta Ad Library</a></> : null}
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </Card>
  );
}
