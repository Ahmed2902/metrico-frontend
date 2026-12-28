"use client";

import { lockedReason } from "@/modules/team/roles";
import Link from "next/link";
import { useState } from "react";
import { Button, Card } from "@/shared/design-system";
import type { BrainCoverage } from "@/modules/settings/business-brain.api";
import type { BrainApi } from "@/modules/settings/components/LiveBrainTab";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { COSTS_HREF, sectionHref } from "./brain-topics";
import { VOICE_SUGGESTIONS } from "./voice-suggestions";
import "./brain.css";

/* Questions only the owner can answer, ranked by the server. Typing the answer here saves it into the same section as the card below, with the version it was loaded at, so a clash with
   someone else's edit is handled the same way. Product facts and product costs need more than one box, so they point to where they are filled in. */

type Question = BrainCoverage["questions"][number];
type Draft = Record<string, string>;
const POSITIONING = [["LOWER", "Cheaper than you"], ["SIMILAR", "Similar"], ["HIGHER", "More expensive"]] as const;

const positive = (text: string) => { const n = Number(text.replace(",", ".")); return text.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null; };

/** What one answer saves, or what is wrong with it. */
export async function submitAnswer(q: Question, d: Draft, api: BrainApi): Promise<string[]> {
  const s = api.brain.sections;
  switch (q.topic) {
    case "TARGET_MARGIN": { const n = positive(d.value ?? ""); if (n === null || n > 100) return ["Enter a margin above 0 and up to 100."]; return api.save("goals", { ...s.goals.value, targetMarginPercent: n }, s.goals.version); }
    case "TARGET_ROAS": { const n = positive(d.value ?? ""); if (n === null) return ["Enter a ROAS above 0."]; return api.save("goals", { ...s.goals.value, targetRoas: n }, s.goals.version); }
    case "MONTHLY_TARGET": { const n = positive(d.value ?? ""); if (n === null) return ["Enter a revenue target above 0."]; return api.save("goals", { ...s.goals.value, monthlyRevenueTarget: n }, s.goals.version); }
    case "BRAND_VOICE": { const v = (d.value ?? "").trim(); if (!v) return ["Describe your brand voice in a sentence."]; return api.save("brand-voice", { ...s["brand-voice"].value, voice: v }, s["brand-voice"].version); }
    case "RULES": { const v = (d.value ?? "").trim(); if (!v) return ["Write one rule."]; return api.save("rules", { items: [...s.rules.value.items, { text: v }] }, s.rules.version); }
    case "APPROVED_CLAIMS": { const v = (d.value ?? "").trim(); if (!v) return ["Write one claim your ads may make."]; return api.save("ad-policy", { ...s["ad-policy"].value, approvedClaims: [...s["ad-policy"].value.approvedClaims, v] }, s["ad-policy"].version); }
    case "COMPETITORS": { const name = (d.name ?? "").trim(); if (!name) return ["Give the competitor a name."]; return api.save("competitors", { items: [...s.competitors.value.items, { name, positioning: (d.positioning as "LOWER" | "SIMILAR" | "HIGHER") || "SIMILAR", note: "" }] }, s.competitors.version); }
    case "PERSONAS": { const name = (d.name ?? "").trim(), description = (d.description ?? "").trim(); if (!name || !description) return ["Give the customer group a name and a short description."]; return api.save("personas", { items: [...s.personas.value.items, { name, description }] }, s.personas.version); }
    case "SEASONALITY": {
      const name = (d.name ?? "").trim(), startDate = d.start ?? "", endDate = d.end ?? "", expectedEffect = (d.effect ?? "").trim();
      if (!name || !startDate || !endDate) return ["Give the season a name, a start date and an end date."];
      if (endDate < startDate) return ["The season cannot end before it starts."];
      return api.save("seasonality", { items: [...s.seasonality.value.items, { name, startDate, endDate, expectedEffect }] }, s.seasonality.version);
    }
    default: return ["This one is filled in on its own card."];
  }
}

function Inputs({ q, d, set }: { q: Question; d: Draft; set: (patch: Draft) => void }) {
  const text = (key: string, label: string, placeholder?: string) => <Field label={label}><input aria-label={`${label} (${q.topic})`} value={d[key] ?? ""} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} /></Field>;
  switch (q.topic) {
    case "TARGET_MARGIN": return text("value", "Target margin (%)", "For example 25");
    case "TARGET_ROAS": return text("value", "Target ROAS", "For example 3");
    case "MONTHLY_TARGET": return text("value", "Monthly revenue target", "For example 500000");
    case "BRAND_VOICE": return (
      <>
        {text("value", "Brand voice", "Warm, direct, a little playful")}
        <div className="mx-suggest" role="group" aria-label="Brand voice suggestions"><span className="mx-note">Suggestions:</span>{VOICE_SUGGESTIONS.map((x) => <button key={x.label} type="button" className="mx-chip" onClick={() => set({ value: x.text })}>{x.label}</button>)}</div>
      </>
    );
    case "RULES": return text("value", "A rule you always follow", "Never discount the hero products");
    case "APPROVED_CLAIMS": return text("value", "A claim your ads may make", "Pre-washed linen");
    case "COMPETITORS": return (
      <>
        {text("name", "Competitor name")}
        <Field label="Compared with you"><select aria-label={`Positioning (${q.topic})`} value={d.positioning ?? "SIMILAR"} onChange={(e) => set({ positioning: e.target.value })}>{POSITIONING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      </>
    );
    case "PERSONAS": return <>{text("name", "Customer group", "Gift buyers")}{text("description", "Who they are", "Buy for others, mostly before holidays")}</>;
    case "SEASONALITY": return (
      <>
        {text("name", "Season", "Ramadan")}
        <Field label="Starts"><input type="date" aria-label={`Starts (${q.topic})`} value={d.start ?? ""} onChange={(e) => set({ start: e.target.value })} /></Field>
        <Field label="Ends"><input type="date" aria-label={`Ends (${q.topic})`} value={d.end ?? ""} onChange={(e) => set({ end: e.target.value })} /></Field>
        {text("effect", "What usually happens", "Sales double")}
      </>
    );
    default: return null;
  }
}

function QuestionCard({ q, api }: { q: Question; api: BrainApi }) {
  const [d, setD] = useState<Draft>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const inline = q.topic !== "PRODUCT_FACTS" && q.topic !== "PRODUCT_COSTS";
  async function send() {
    setBusy(true); setErrors([]);
    const failed = await submitAnswer(q, d, api);
    setBusy(false); setErrors(failed);
  }
  return (
    <li className="mx-brain-q" data-topic={q.topic} data-testid={`brain-question-${q.topic}`}>
      <h3>{q.question}</h3>
      <p className="mx-brain-q-unlocks"><strong>Unlocks:</strong> {q.unlocks}</p>
      {inline ? (
        <form className="mx-brain-q-form" aria-label={`Answer: ${q.question}`} onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <Inputs q={q} d={d} set={(patch) => setD((x) => ({ ...x, ...patch }))} />
          {api.readOnly ? <span className="mx-note">{lockedReason("Only owners and admins can answer.")}</span> : <Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save answer"}</Button>}
        </form>
      ) : q.topic === "PRODUCT_COSTS" ? <Link className="mx-card-link" href={COSTS_HREF}>Add the missing costs</Link> : <a className="mx-card-link" href={sectionHref(q.topic)}>Fill in product facts below</a>}
      <FormErrors errors={errors} />
    </li>
  );
}

export function QuestionCards({ questions, api }: { questions: Question[]; api: BrainApi }) {
  return (
    <Card title="Questions only you can answer">
      {questions.length === 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="brain-no-questions">Nothing more to add right now. Your AI has what it needs.</p> : (
        <ol className="mx-brain-questions" style={{ listStyle: "none", margin: 0, padding: 0 }} data-testid="brain-questions">
          {questions.map((q) => <QuestionCard key={q.topic} q={q} api={api} />)}
        </ol>
      )}
    </Card>
  );
}
