"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, DsPageHeader, EmptyState, LoadingState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { getBrainCoverage, type BrainCoverage } from "@/modules/settings/business-brain.api";
import { LiveBrainTab } from "@/modules/settings/components/LiveBrainTab";
import { CoveragePanel } from "./CoveragePanel";
import { sectionHref } from "./brain-topics";
import { QuestionCards } from "./QuestionCards";
import { TargetsPrompt } from "./TargetsPrompt";
import { MemoryPage } from "./MemoryPage";
import { PillNav } from "@/modules/business/PillNav";
import { useSearchParams } from "next/navigation";

const BRAIN_TABS = [{ id: "brain", label: "Brain" }, { id: "memory", label: "Memory" }] as const;

/* The Brain: what your AI knows about the business. How complete it is, the few questions only you can answer, and every section. An answer is saved into its section
   right here; the demo store shows how it looks and nothing is saved. */


export function BrainScreen() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const tab = useSearchParams().get("tab") === "memory" ? "memory" : "brain";
  return (
    <div className="mx-page" data-testid="brain-screen" data-tab={tab}>
      <PillNav base="/app/brain" tabs={BRAIN_TABS} active={tab} label="Brain sections" />
      <DsPageHeader title={tab === "memory" ? "Memory" : "Brain"} description={tab === "memory" ? "Notes, decisions and outcomes your AI can look back on." : "What your AI knows about your business, and what it still needs from you."} preview={source !== "live"} />
      {tab === "memory" ? <MemoryPage /> : store?.id ? <LiveBrain key={store.id} storeId={store.id} role={store.role} /> : null}
    </div>
  );
}

function LiveBrain({ storeId, role }: { storeId: string; role?: string | null }) {
  const [coverage, setCoverage] = useState<BrainCoverage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { getBrainCoverage(storeId).then((c) => { setCoverage(c); setError(null); }, (e: unknown) => setError(e instanceof Error ? e.message : "Could not load how complete the Brain is.")); }, [storeId]);
  useEffect(() => { load(); }, [load]);
  return (
    <LiveBrainTab
      storeId={storeId} role={role} onSaved={load}
      header={(api) => (
        <>
          <TargetsPrompt api={api} />
          {error ? <EmptyState title="Could not load how complete the Brain is" description={error} action={<Button onClick={load}>Try again</Button>} /> : !coverage ? <LoadingState lines={2} compact /> : (
            <>
              <CoveragePanel coverage={coverage} />
              <QuestionCards questions={coverage.questions} api={api} />
            </>
          )}
        </>
      )}
    />
  );
}
