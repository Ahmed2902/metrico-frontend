"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, DsPageHeader, EmptyState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { SettingsDetail } from "@/modules/demo-data/types";
import { getBrainCoverage, type BrainCoverage } from "@/modules/settings/business-brain.api";
import { LiveBrainTab } from "@/modules/settings/components/LiveBrainTab";
import { BrainTab } from "@/modules/settings/components/BrainTab";
import { CoveragePanel } from "./CoveragePanel";
import { sectionHref } from "./brain-topics";
import { QuestionCards } from "./QuestionCards";
import { TargetsPrompt } from "./TargetsPrompt";
import { MemoryPage } from "./MemoryPage";
import { PillNav } from "@/modules/business/PillNav";
import { useSearchParams } from "next/navigation";

const BRAIN_TABS = [{ id: "brain", label: "Brain" }, { id: "memory", label: "Memory" }] as const;

/* The Brain: what your AI knows about the business. How complete it is, the few questions only you can answer, and every section. On real data an answer is saved into its section
   right here; on sample data the page shows how it looks and nothing is saved. */

const DEMO_COVERAGE: BrainCoverage = {
  score: 64, topics: 11, filled: 7, summary: "Brain 64% complete, 4 questions", costsNotJudged: false,
  items: [
    { topic: "BRAND_VOICE", filled: 1 }, { topic: "TARGET_MARGIN", filled: 1 }, { topic: "TARGET_ROAS", filled: 1 }, { topic: "MONTHLY_TARGET", filled: 0 }, { topic: "RULES", filled: 1 },
    { topic: "SEASONALITY", filled: 0 }, { topic: "COMPETITORS", filled: 1 }, { topic: "APPROVED_CLAIMS", filled: 1 }, { topic: "PERSONAS", filled: 0 }, { topic: "PRODUCT_FACTS", filled: 0 }, { topic: "PRODUCT_COSTS", filled: 0.8 },
  ],
  questions: [
    { topic: "MONTHLY_TARGET", question: "Set a monthly revenue target.", unlocks: "Home shows whether this month is on pace for your target.", where: "GOALS", weight: 40 },
    { topic: "SEASONALITY", question: "Add your busy and slow seasons.", unlocks: "Stock and ad advice stops treating a seasonal spike or dip as a trend.", where: "SEASONALITY", weight: 35 },
    { topic: "PERSONAS", question: "Describe your typical customers.", unlocks: "Creative and audience advice fits who actually buys.", where: "PERSONAS", weight: 12 },
  ],
};

export function BrainScreen() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const tab = useSearchParams().get("tab") === "memory" ? "memory" : "brain";
  return (
    <div className="mx-page" data-testid="brain-screen" data-tab={tab}>
      <PillNav base="/app/brain" tabs={BRAIN_TABS} active={tab} label="Brain sections" />
      <DsPageHeader title={tab === "memory" ? "Memory" : "Brain"} description={tab === "memory" ? "Notes, decisions and outcomes your AI can look back on." : "What your AI knows about your business, and what it still needs from you."} preview={source !== "live"} />
      {tab === "memory" ? <MemoryPage /> : source === "live" && store?.id ? <LiveBrain key={store.id} storeId={store.id} role={store.role} /> : <DemoBrain />}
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
          {error ? <EmptyState title="Could not load how complete the Brain is" description={error} action={<Button onClick={load}>Try again</Button>} /> : !coverage ? <p className="mx-note">Loading…</p> : (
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

function DemoBrain() {
  const { store, user } = useSession();
  const detail = useAreaData<SettingsDetail>("settings", (c) => c.settingsDetail());
  const storeKey = `${store?.id ?? "none"}:${detail.scenario}`;
  return (
    <div className="mx-stack">
      <CoveragePanel coverage={DEMO_COVERAGE} />
      <Card title="Questions only you can answer">
        <ol className="mx-brain-questions" style={{ listStyle: "none", margin: 0, padding: 0 }} data-testid="brain-questions">
          {DEMO_COVERAGE.questions.map((q) => (
            <li key={q.topic} className="mx-brain-q" data-topic={q.topic}>
              <h3>{q.question}</h3>
              <p className="mx-brain-q-unlocks"><strong>Unlocks:</strong> {q.unlocks}</p>
              <a className="mx-card-link" href={sectionHref(q.topic)}>Fill in below</a>
            </li>
          ))}
        </ol>
        <p className="mx-note" data-testid="brain-demo-note" style={{ margin: "var(--mx-space-3) 0 0" }}>Sample data: these are example questions. On real data you type the answer here and it is saved.</p>
      </Card>
      {detail.error ? <EmptyState title="Could not load the Brain" description={detail.error} /> : !detail.data ? <EmptyState title="Loading…" /> : <BrainTab key={storeKey} seed={detail.data.brain} storeKey={storeKey} author={user?.name ?? "You"} />}
    </div>
  );
}
