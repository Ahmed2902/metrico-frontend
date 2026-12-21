"use client";

import { useState } from "react";
import { Button, Card } from "@/shared/design-system";
import type { BrainApi } from "@/modules/settings/components/LiveBrainTab";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import "./brain.css";

/* First run: three numbers the advisor needs to judge anything (target ROAS, target margin, monthly revenue). Shown at the top of Brain while any of them is missing; saves only the
   ones typed, into the same Goals section, with the version it was loaded at. */
const positive = (text: string) => { const n = Number(text.trim().replace(",", ".")); return text.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null; };

export function TargetsPrompt({ api }: { api: BrainApi }) {
  const goals = api.brain.sections.goals.value;
  const missing = { roas: goals.targetRoas == null, margin: goals.targetMarginPercent == null, revenue: goals.monthlyRevenueTarget == null };
  const [d, setD] = useState({ roas: "", margin: "", revenue: "" });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if (!missing.roas && !missing.margin && !missing.revenue) return null;
  async function save() {
    const next = { ...goals };
    const bad: string[] = [];
    if (missing.roas && d.roas.trim()) { const n = positive(d.roas); if (n === null) bad.push("Enter a target ROAS above 0."); else next.targetRoas = n; }
    if (missing.margin && d.margin.trim()) { const n = positive(d.margin); if (n === null || n > 100) bad.push("Enter a target margin above 0 and up to 100."); else next.targetMarginPercent = n; }
    if (missing.revenue && d.revenue.trim()) { const n = positive(d.revenue); if (n === null) bad.push("Enter a revenue target above 0."); else next.monthlyRevenueTarget = n; }
    if (bad.length) { setErrors(bad); return; }
    if (next.targetRoas === goals.targetRoas && next.targetMarginPercent === goals.targetMarginPercent && next.monthlyRevenueTarget === goals.monthlyRevenueTarget) { setErrors(["Type at least one target."]); return; }
    setBusy(true); setErrors([]);
    const result = await api.save("goals", next, api.brain.sections.goals.version);
    setBusy(false);
    if (result.length) setErrors(result);
  }
  return (
    <Card title="Set your targets">
      <form className="mx-stack" data-testid="targets-prompt" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <p className="mx-note" style={{ margin: 0 }}>Your advisor needs these to tell what is working. Until a target ROAS is set, campaign verdicts say they need a target.</p>
        <div className="mx-memory-grid" style={{ display: "grid", gap: "var(--mx-space-3)", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          {missing.roas ? <Field label="Target ROAS"><input aria-label="Target ROAS" inputMode="decimal" placeholder="For example 3" value={d.roas} disabled={api.readOnly} onChange={(e) => setD({ ...d, roas: e.target.value })} /></Field> : null}
          {missing.margin ? <Field label="Target margin (%)"><input aria-label="Target margin (%)" inputMode="decimal" placeholder="For example 25" value={d.margin} disabled={api.readOnly} onChange={(e) => setD({ ...d, margin: e.target.value })} /></Field> : null}
          {missing.revenue ? <Field label="Monthly revenue target"><input aria-label="Monthly revenue target" inputMode="decimal" placeholder="For example 500000" value={d.revenue} disabled={api.readOnly} onChange={(e) => setD({ ...d, revenue: e.target.value })} /></Field> : null}
        </div>
        <FormErrors errors={errors} />
        {api.readOnly ? <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can set targets.</p> : <div><Button variant="primary" type="submit" disabled={busy}>Save targets</Button></div>}
      </form>
    </Card>
  );
}
