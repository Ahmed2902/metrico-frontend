"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card } from "@/shared/design-system";
import type { SettingsDetail } from "@/modules/demo-data/types";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { validateBrain } from "../settings-tools";
import { Field, FormErrors } from "./form-kit";
import { VOICE_SUGGESTIONS } from "@/modules/brain/voice-suggestions";

type Brain = SettingsDetail["brain"];
const lines = (items: string[]) => items.join("\n");
const split = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

export function BrainTab({ seed, storeKey, author }: { seed: Brain; storeKey: string; author: string }) {
  const [saved, setSaved] = useLocalState<Brain | null>(`metrico:brain:${storeKey}`, null);
  const brain = saved ?? seed;
  const [draft, setDraft] = useState({ targetMargin: String(Math.round(brain.goals.targetMargin * 100)), targetCostPerOrder: String(brain.goals.targetCostPerOrder), targetRoas: String(brain.targetRoas) });
  const [voice, setVoice] = useState(brain.brandVoice);
  const [rules, setRules] = useState(lines(brain.rules));
  const [claims, setClaims] = useState(lines(brain.approvedClaims));
  const [banned, setBanned] = useState(brain.bannedWords.join(", "));
  const [facts, setFacts] = useState(lines(brain.productFacts));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  function save() {
    const found = validateBrain(draft);
    setErrors(found);
    if (found.length) return;
    setSaved(() => ({ ...brain, brandVoice: voice.trim(), goals: { targetMargin: Number(draft.targetMargin) / 100, targetCostPerOrder: Number(draft.targetCostPerOrder) }, targetRoas: Number(draft.targetRoas), rules: split(rules), approvedClaims: split(claims), bannedWords: banned.split(",").map((w) => w.trim()).filter(Boolean), productFacts: split(facts) }));
    setMessage("Business Brain saved for this demo. Your AI reads it over MCP once this is connected to real data.");
  }
  function addNote() {
    if (!note.trim()) { setErrors(["Write the note first."]); return; }
    setErrors([]);
    setSaved(() => ({ ...brain, notes: [...brain.notes, { author, date: new Date().toISOString().slice(0, 10), text: note.trim() }] }));
    setNote("");
  }

  return (
    <div className="mx-stack" data-testid="brain-tab">
      <Card title="Goals">
        <div className="mx-row">
          <Field label="Target margin (%)"><input aria-label="Target margin" inputMode="decimal" value={draft.targetMargin} onChange={(e) => setDraft({ ...draft, targetMargin: e.target.value })} /></Field>
          <Field label="Target cost per order (EGP)"><input aria-label="Target cost per order" inputMode="decimal" value={draft.targetCostPerOrder} onChange={(e) => setDraft({ ...draft, targetCostPerOrder: e.target.value })} /></Field>
          <Field label="Target ROAS"><input aria-label="Target ROAS" inputMode="decimal" value={draft.targetRoas} onChange={(e) => setDraft({ ...draft, targetRoas: e.target.value })} /></Field>
        </div>
      </Card>
      <Card title="Brand voice, rules and claims">
        <div className="mx-stack">
          <Field label="Brand voice"><textarea aria-label="Brand voice" rows={2} value={voice} onChange={(e) => setVoice(e.target.value)} /></Field>
          <div className="mx-suggest" role="group" aria-label="Brand voice suggestions"><span className="mx-note">Suggestions:</span>{VOICE_SUGGESTIONS.map((x) => <button key={x.label} type="button" className="mx-chip" onClick={() => setVoice(x.text)}>{x.label}</button>)}</div>
          <Field label="Rules (one per line)"><textarea aria-label="Rules" rows={3} value={rules} onChange={(e) => setRules(e.target.value)} /></Field>
          <Field label="Approved claims (one per line)"><textarea aria-label="Approved claims" rows={3} value={claims} onChange={(e) => setClaims(e.target.value)} /></Field>
          <Field label="Banned words (comma separated)"><input aria-label="Banned words" value={banned} onChange={(e) => setBanned(e.target.value)} /></Field>
          <Field label="Key product facts (one per line)"><textarea aria-label="Key product facts" rows={3} value={facts} onChange={(e) => setFacts(e.target.value)} /></Field>
        </div>
      </Card>
      <FormErrors errors={errors} />
      <div className="mx-row"><Button variant="primary" onClick={save}>Save Business Brain</Button>{message ? <span className="mx-note" role="status">{message}</span> : null}</div>

      <Card title="Notes" padded={false}>
        <ul className="mx-finding-list">
          {brain.notes.map((n) => <li key={`${n.date}-${n.text}`}><strong>{n.author}</strong> <span className="mx-note">{n.date}</span><p>{n.text}</p></li>)}
        </ul>
        <div className="mx-row mx-cohort-note">
          <Field label="Add a note"><input aria-label="New note" style={{ minInlineSize: 320 }} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <Button onClick={addNote}>Add note</Button>
        </div>
      </Card>

      <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <Card title="Seasonality calendar"><ul className="mx-plain">{brain.seasonality.map((s) => <li key={s.label}><strong>{s.label}</strong> <span className="mx-note">{s.start} to {s.end}</span></li>)}</ul></Card>
        <Card title="Competitors and price positioning"><ul className="mx-plain">{brain.competitors.map((c) => <li key={c.name}><strong>{c.name}</strong> <span className="mx-note">{c.positioning}</span></li>)}</ul></Card>
        <Card title="Personas"><ul className="mx-plain">{brain.personas.map((p) => <li key={p.name}><strong>{p.name}</strong> <span className="mx-note">{p.description}</span></li>)}</ul></Card>
        <Card title="Supplier lead times">
          <ul className="mx-plain">{brain.supplierLeadTimes.map((s) => <li key={s.supplier}><strong>{s.supplier}</strong> <span className="mx-note">{s.days} days</span></li>)}</ul>
          <Link className="mx-card-link" href="/app/business?tab=products&view=inventory">Edit lead time and safety buffer per product</Link>
        </Card>
      </div>
    </div>
  );
}
