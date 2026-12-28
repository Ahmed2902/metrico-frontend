"use client";

import { lockedReason } from "@/modules/team/roles";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button, Card, EmptyState } from "@/shared/design-system";
import { formatDateTime } from "@/shared/lib/format";
import {
  EMPTY_BRAIN, canEditBrain, getBusinessBrain, isForbidden, isInvalidValue, isVersionConflict, saveBrainSection,
  type BrainSection, type BrainSlug, type BrainValues, type BusinessBrain, type CompetitorItem, type NoteItem, type PersonaItem, type Positioning, type ProductFactItem, type RuleItem, type SeasonItem,
} from "../business-brain.api";
import {
  GOAL_FIELDS, GUARDRAIL_FIELDS, buildAdPolicy, buildCompetitors, buildGoals, buildPersonas, buildSeasons, buildTextItems, buildVoice, messageFromInvalid, type Built,
} from "../brain-form";
import { Field, FormErrors } from "./form-kit";
import { BrainHistory } from "./BrainHistory";
import { TONE_SUGGESTIONS, VOICE_SUGGESTIONS } from "@/modules/brain/voice-suggestions";

/* The real Business Brain: what the store's AI reads. Each section saves on its own with the version it was loaded at.
   A section someone else changed meanwhile is reloaded and the person is told to reapply their edit. */

type Notice = { tone: "ok" | "warn"; text: string };
type Ctx = {
  storeId: string;
  currency: string;
  readOnly: boolean;
  limits: BusinessBrain["limits"];
  notices: Partial<Record<BrainSlug, Notice>>;
  save: <S extends BrainSlug>(slug: S, value: BrainValues[S], expectedVersion: number) => Promise<string[]>;
};

function SectionCard<S extends BrainSlug>({ title, hint, section, ctx, build, children }: { title: string; hint?: string; section: BrainSection<S>; ctx: Ctx; build: () => Built<BrainValues[S]>; children: ReactNode }) {
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const notice = ctx.notices[section.slug];
  async function save() {
    const built = build();
    if (built.errors) { setErrors(built.errors); return; }
    setErrors([]);
    setSaving(true);
    const failed = await ctx.save(section.slug, built.value as BrainValues[S], section.version);
    setSaving(false);
    setErrors(failed);
  }
  return (
    <Card title={title}>
      <div className="mx-stack" id={`brain-${section.slug}`} data-testid={`brain-${section.slug}`} data-version={section.version}>
        {hint ? <p className="mx-note" style={{ margin: 0 }}>{hint}</p> : null}
        {children}
        <FormErrors errors={errors} />
        <div className="mx-row">
          {ctx.readOnly ? null : <Button variant="primary" disabled={saving} onClick={save} aria-label={`Save ${title.toLowerCase()}`}>{saving ? "Saving…" : "Save"}</Button>}
          <span className="mx-note">{section.version ? `Version ${section.version}${section.updatedAt ? ` · saved ${formatDateTime(section.updatedAt)}` : ""}` : "Not saved yet"}</span>
          {notice ? <span className="mx-note" role="status" data-tone={notice.tone}>{notice.text}</span> : null}
        </div>
        <BrainHistory storeId={ctx.storeId} slug={section.slug} version={section.version} currency={ctx.currency} />
      </div>
    </Card>
  );
}

/* One row editor shared by every list section. */
function RowList<T>({ items, set, blank, max, noun, ctx, render }: { items: T[]; set: (next: T[]) => void; blank: () => T; max: number; noun: string; ctx: Ctx; render: (item: T, n: number, update: (patch: Partial<T>) => void) => ReactNode }) {
  return (
    <div className="mx-stack">
      {items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No {noun}s yet.</p> : null}
      {items.map((item, n) => (
        <div key={n} className="mx-row" style={{ alignItems: "flex-end" }} data-testid={`brain-row-${noun}-${n + 1}`}>
          {render(item, n, (patch) => set(items.map((x, i) => (i === n ? { ...x, ...patch } : x))))}
          {ctx.readOnly ? null : <Button variant="ghost" aria-label={`Remove ${noun} ${n + 1}`} onClick={() => set(items.filter((_, i) => i !== n))}>Remove</Button>}
        </div>
      ))}
      {ctx.readOnly ? null : <div><Button disabled={items.length >= max} onClick={() => set([...items, blank()])}>Add {noun}</Button>{items.length >= max ? <span className="mx-note"> Up to {max} {noun}s.</span> : null}</div>}
    </div>
  );
}

function VoiceSection({ section, ctx }: { section: BrainSection<"brand-voice">; ctx: Ctx }) {
  const [voice, setVoice] = useState(section.value.voice);
  const [tone, setTone] = useState(section.value.tone);
  return (
    <SectionCard title="Brand voice" hint="How the AI should sound when it writes for your store." section={section} ctx={ctx} build={() => buildVoice({ voice, tone }, ctx.limits)}>
      <Field label="Brand voice"><textarea aria-label="Brand voice" rows={3} maxLength={ctx.limits.voice} disabled={ctx.readOnly} value={voice} onChange={(e) => setVoice(e.target.value)} /></Field>
      {ctx.readOnly ? null : <div className="mx-suggest" role="group" aria-label="Brand voice suggestions"><span className="mx-note">Suggestions:</span>{VOICE_SUGGESTIONS.map((x) => <button key={x.label} type="button" className="mx-chip" onClick={() => setVoice(x.text.slice(0, ctx.limits.voice))}>{x.label}</button>)}</div>}
      <Field label="Tone"><input aria-label="Tone" maxLength={ctx.limits.tone} disabled={ctx.readOnly} value={tone} onChange={(e) => setTone(e.target.value)} /></Field>
      {ctx.readOnly ? null : <div className="mx-suggest" role="group" aria-label="Tone suggestions"><span className="mx-note">Suggestions:</span>{TONE_SUGGESTIONS.map((t) => <button key={t} type="button" className="mx-chip" onClick={() => setTone(t.slice(0, ctx.limits.tone))}>{t}</button>)}</div>}
    </SectionCard>
  );
}

function GoalsSection({ section, ctx, currency }: { section: BrainSection<"goals">; ctx: Ctx; currency: string }) {
  const all = [...GOAL_FIELDS, ...GUARDRAIL_FIELDS];
  const [draft, setDraft] = useState(() => Object.fromEntries(all.map((f) => [f.key, section.value[f.key] == null ? "" : String(section.value[f.key])])) as Record<keyof typeof section.value, string>);
  return (
    <SectionCard title="Goals" hint={`Leave a box empty if you have no goal for it. Money goals are in ${currency}.`} section={section} ctx={ctx} build={() => buildGoals(draft, section.value)}>
      <div className="mx-row">
        {GOAL_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}><input aria-label={f.label} inputMode="decimal" disabled={ctx.readOnly} value={draft[f.key] ?? ""} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} /></Field>
        ))}
      </div>
      <h4 className="mx-section-title" style={{ marginBlockStart: "var(--mx-space-3)" }}>Guardrails</h4>
      <p className="mx-note" style={{ margin: 0 }}>Limits Metrico watches for you. When one is crossed it shows as an alert on Home. Leave a box empty for no limit; the ad spend warning is then 2 days. Cash position is the cash collected and card payouts after fees, less fixed costs, over the last 30 days. It is not your bank balance.</p>
      <div className="mx-row" data-testid="guardrail-fields">
        {GUARDRAIL_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}><input aria-label={f.label} inputMode="decimal" disabled={ctx.readOnly} value={draft[f.key] ?? ""} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} /></Field>
        ))}
      </div>
    </SectionCard>
  );
}

function RulesSection({ section, ctx }: { section: BrainSection<"rules">; ctx: Ctx }) {
  const [items, setItems] = useState<RuleItem[]>(section.value.items);
  const { rule } = ctx.limits;
  return (
    <SectionCard title="Rules" hint="Things the AI must always or never do. One rule per row." section={section} ctx={ctx} build={() => buildTextItems(items, "Rule", rule.text, rule.items)}>
      <RowList items={items} set={setItems} blank={() => ({ text: "" })} max={rule.items} noun="rule" ctx={ctx} render={(item, n, update) => (
        <Field label={`Rule ${n + 1}`}><input aria-label={`Rule ${n + 1}`} maxLength={rule.text} disabled={ctx.readOnly} style={{ minInlineSize: 280 }} value={item.text} onChange={(e) => update({ text: e.target.value })} /></Field>
      )} />
    </SectionCard>
  );
}

function NotesSection({ section, ctx }: { section: BrainSection<"notes">; ctx: Ctx }) {
  const [items, setItems] = useState<NoteItem[]>(section.value.items);
  const { note } = ctx.limits;
  return (
    <SectionCard title="Notes" hint="Anything else your AI should know. Each note keeps the name of the person who wrote it." section={section} ctx={ctx} build={() => buildTextItems(items, "Note", note.text, note.items)}>
      <RowList<NoteItem> items={items} set={setItems} blank={() => ({ text: "" })} max={note.items} noun="note" ctx={ctx} render={(item, n, update) => (
        <div className="mx-stack" style={{ flex: 1, minInlineSize: 240 }}>
          <Field label={`Note ${n + 1}`}><textarea aria-label={`Note ${n + 1}`} rows={2} maxLength={note.text} disabled={ctx.readOnly} value={item.text} onChange={(e) => update({ text: e.target.value })} /></Field>
          {item.id ? <span className="mx-note" data-testid={`note-author-${n + 1}`}>{item.authorName ?? "Unknown author"}{item.createdAt ? ` · ${formatDateTime(item.createdAt)}` : ""}</span> : <span className="mx-note">New note: saved under your name.</span>}
        </div>
      )} />
    </SectionCard>
  );
}

function SeasonalitySection({ section, ctx }: { section: BrainSection<"seasonality">; ctx: Ctx }) {
  const [items, setItems] = useState<SeasonItem[]>(section.value.items);
  const { season } = ctx.limits;
  return (
    <SectionCard title="Seasonality" hint="Busy or slow periods, so the AI does not read a seasonal swing as a trend." section={section} ctx={ctx} build={() => buildSeasons(items, ctx.limits)}>
      <RowList items={items} set={setItems} blank={() => ({ name: "", startDate: "", endDate: "", expectedEffect: "" })} max={season.items} noun="season" ctx={ctx} render={(item, n, update) => (
        <>
          <Field label={`Season ${n + 1} name`}><input aria-label={`Season ${n + 1} name`} maxLength={season.name} disabled={ctx.readOnly} value={item.name} onChange={(e) => update({ name: e.target.value })} /></Field>
          <Field label={`Season ${n + 1} start`}><input type="date" aria-label={`Season ${n + 1} start`} disabled={ctx.readOnly} value={item.startDate} onChange={(e) => update({ startDate: e.target.value })} /></Field>
          <Field label={`Season ${n + 1} end`}><input type="date" aria-label={`Season ${n + 1} end`} disabled={ctx.readOnly} value={item.endDate} onChange={(e) => update({ endDate: e.target.value })} /></Field>
          <Field label={`Season ${n + 1} expected effect`}><input aria-label={`Season ${n + 1} expected effect`} maxLength={season.effect} disabled={ctx.readOnly} value={item.expectedEffect} onChange={(e) => update({ expectedEffect: e.target.value })} /></Field>
        </>
      )} />
    </SectionCard>
  );
}

const POSITIONING: { id: Positioning; label: string }[] = [{ id: "LOWER", label: "Cheaper than us" }, { id: "SIMILAR", label: "Similar price" }, { id: "HIGHER", label: "More expensive than us" }];
function CompetitorsSection({ section, ctx }: { section: BrainSection<"competitors">; ctx: Ctx }) {
  const [items, setItems] = useState<CompetitorItem[]>(section.value.items);
  const { competitor } = ctx.limits;
  return (
    <SectionCard title="Competitors" hint="Who you compete with and how they are priced against you." section={section} ctx={ctx} build={() => buildCompetitors(items, ctx.limits)}>
      <RowList items={items} set={setItems} blank={() => ({ name: "", website: "", positioning: "SIMILAR" as Positioning, note: "" })} max={competitor.items} noun="competitor" ctx={ctx} render={(item, n, update) => (
        <>
          <Field label={`Competitor ${n + 1} name`}><input aria-label={`Competitor ${n + 1} name`} maxLength={competitor.name} disabled={ctx.readOnly} value={item.name} onChange={(e) => update({ name: e.target.value })} /></Field>
          <Field label={`Competitor ${n + 1} website`}><input aria-label={`Competitor ${n + 1} website`} inputMode="url" placeholder="https://" maxLength={competitor.website} disabled={ctx.readOnly} value={item.website ?? ""} onChange={(e) => update({ website: e.target.value })} /></Field>
          <Field label={`Competitor ${n + 1} price position`}>
            <select aria-label={`Competitor ${n + 1} price position`} disabled={ctx.readOnly} value={item.positioning} onChange={(e) => update({ positioning: e.target.value as Positioning })}>
              {POSITIONING.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </Field>
          <Field label={`Competitor ${n + 1} note`}><input aria-label={`Competitor ${n + 1} note`} maxLength={competitor.note} disabled={ctx.readOnly} value={item.note} onChange={(e) => update({ note: e.target.value })} /></Field>
          <Field label={`Competitor ${n + 1} Facebook page`}><input aria-label={`Competitor ${n + 1} Facebook page`} inputMode="url" placeholder="https://facebook.com/" disabled={ctx.readOnly} value={item.facebookPage ?? ""} onChange={(e) => update({ facebookPage: e.target.value })} /></Field>
          <Field label={`Competitor ${n + 1} Facebook page id`}><input aria-label={`Competitor ${n + 1} Facebook page id`} inputMode="numeric" disabled={ctx.readOnly} value={item.facebookPageId ?? ""} onChange={(e) => update({ facebookPageId: e.target.value })} /></Field>
          <Field label={`Competitor ${n + 1} price notes`} hint="One per line, like 2026-12-01: dropped the linen shirt to 900">
            <textarea aria-label={`Competitor ${n + 1} price notes`} rows={2} disabled={ctx.readOnly} value={(item.priceNotes ?? []).map((x) => `${x.date}: ${x.text}`).join("\n")} onChange={(e) => update({ priceNotes: e.target.value.split("\n").filter((l) => l.trim()).map((l) => { const k = l.indexOf(":"); return k < 0 ? { date: l.trim(), text: "" } : { date: l.slice(0, k).trim(), text: l.slice(k + 1).trim() }; }) })} />
          </Field>
          {section.adLibraryLinks?.[n] && item.id ? <a className="mx-card-link" data-testid={`ad-library-${n}`} href={section.adLibraryLinks[n]!.url} target="_blank" rel="noopener noreferrer">Open in Meta Ad Library</a> : null}
        </>
      )} />
    </SectionCard>
  );
}

function AdPolicySection({ section, ctx }: { section: BrainSection<"ad-policy">; ctx: Ctx }) {
  const [claims, setClaims] = useState(section.value.approvedClaims.join("\n"));
  const [banned, setBanned] = useState(section.value.bannedWords.join(", "));
  return (
    <SectionCard title="Ad policy" hint="Claims ads may make, and words they must never use." section={section} ctx={ctx} build={() => buildAdPolicy(claims, banned, ctx.limits)}>
      <Field label="Approved claims (one per line)"><textarea aria-label="Approved claims" rows={3} disabled={ctx.readOnly} value={claims} onChange={(e) => setClaims(e.target.value)} /></Field>
      <Field label="Banned words (comma separated)"><input aria-label="Banned words" disabled={ctx.readOnly} value={banned} onChange={(e) => setBanned(e.target.value)} /></Field>
    </SectionCard>
  );
}

function PersonasSection({ section, ctx }: { section: BrainSection<"personas">; ctx: Ctx }) {
  const [items, setItems] = useState<PersonaItem[]>(section.value.items);
  const { persona } = ctx.limits;
  return (
    <SectionCard title="Personas" hint="Describe groups of customers, never one person. No emails or phone numbers." section={section} ctx={ctx} build={() => buildPersonas(items, ctx.limits)}>
      <RowList items={items} set={setItems} blank={() => ({ name: "", description: "" })} max={persona.items} noun="persona" ctx={ctx} render={(item, n, update) => (
        <>
          <Field label={`Persona ${n + 1} name`}><input aria-label={`Persona ${n + 1} name`} maxLength={persona.name} disabled={ctx.readOnly} value={item.name} onChange={(e) => update({ name: e.target.value })} /></Field>
          <Field label={`Persona ${n + 1} description`}><textarea aria-label={`Persona ${n + 1} description`} rows={2} maxLength={persona.description} disabled={ctx.readOnly} style={{ minInlineSize: 260 }} value={item.description} onChange={(e) => update({ description: e.target.value })} /></Field>
        </>
      )} />
    </SectionCard>
  );
}

/* Facts are added per product from the product's own page; here the existing ones can be edited or removed. */
function ProductFactsSection({ section, ctx }: { section: BrainSection<"product-facts">; ctx: Ctx }) {
  const [items, setItems] = useState<ProductFactItem[]>(section.value.items);
  const { productFact } = ctx.limits;
  return (
    <SectionCard title="Product facts" hint="Facts the AI can rely on for a product. Mark a product as a hero to tell the AI it matters most." section={section} ctx={ctx} build={() => {
      const errors = items.flatMap((i, n) => (i.facts.trim().length > productFact.facts ? [`Facts for product ${n + 1} must be ${productFact.facts} characters or fewer.`] : []));
      return errors.length ? { errors } : { value: { items: items.map((i) => ({ ...(i.id ? { id: i.id } : {}), productId: i.productId, hero: i.hero, facts: i.facts.trim() })) } };
    }}>
      {items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No product facts yet.</p> : (
        <div className="mx-stack">
          {items.map((item, n) => (
            <div key={item.id ?? item.productId} className="mx-row" style={{ alignItems: "flex-end" }} data-testid={`brain-row-fact-${n + 1}`}>
              <Field label={`Product ${n + 1} facts`}><textarea aria-label={`Product ${n + 1} facts`} rows={2} maxLength={productFact.facts} disabled={ctx.readOnly} style={{ minInlineSize: 260 }} value={item.facts} onChange={(e) => setItems(items.map((x, i) => (i === n ? { ...x, facts: e.target.value } : x)))} /></Field>
              <label className="mx-checkbox"><input type="checkbox" aria-label={`Product ${n + 1} is a hero`} disabled={ctx.readOnly} checked={item.hero} onChange={(e) => setItems(items.map((x, i) => (i === n ? { ...x, hero: e.target.checked } : x)))} /> Hero</label>
              <span className="mx-note">Product {item.productId.slice(0, 8)}</span>
              {ctx.readOnly ? null : <Button variant="ghost" aria-label={`Remove facts for product ${n + 1}`} onClick={() => setItems(items.filter((_, i) => i !== n))}>Remove</Button>}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

/** What the page above the section cards needs: the Brain as loaded, the same save the cards use, and whether the person may change it. */
export type BrainApi = { brain: BusinessBrain; save: <S extends BrainSlug>(slug: S, value: BrainValues[S], expectedVersion: number) => Promise<string[]>; readOnly: boolean };

export function LiveBrainTab({ storeId, role, header, onSaved }: { storeId: string; role?: string | null; header?: (api: BrainApi) => ReactNode; onSaved?: () => void }) {
  const [brain, setBrain] = useState<BusinessBrain | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [notices, setNotices] = useState<Ctx["notices"]>({});
  const readOnly = forbidden || !canEditBrain(role);

  const load = useCallback(() => {
    setError(null);
    getBusinessBrain(storeId).then(setBrain).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load the Business Brain."));
  }, [storeId]);
  useEffect(() => { setBrain(null); load(); }, [load]);

  const put = useCallback(<S extends BrainSlug>(slug: S, patch: Partial<BrainSection<S>>) => {
    setBrain((b) => (b ? { ...b, sections: { ...b.sections, [slug]: { ...b.sections[slug], ...patch } } } : b));
  }, []);
  const tell = (slug: BrainSlug, notice: Notice | null) => setNotices((n) => ({ ...n, [slug]: notice ?? undefined }));

  const save: Ctx["save"] = useCallback(async (slug, value, expectedVersion) => {
    tell(slug, null);
    try {
      const res = await saveBrainSection(storeId, slug, value, expectedVersion);
      put(slug, { value: { ...EMPTY_BRAIN[slug], ...(res.value as object) } as never, version: res.version, updatedAt: res.updatedAt, updatedByUserId: res.updatedByUserId });
      tell(slug, { tone: "ok", text: res.changed ? "Saved." : "Nothing changed, so no new version was made." });
      onSaved?.();
      return [];
    } catch (e) {
      if (isVersionConflict(e)) {
        // Someone else saved first. Load their version of this one section (other sections keep any unsaved edits).
        try {
          const fresh = await getBusinessBrain(storeId);
          put(slug, fresh.sections[slug] as never);
        } catch { /* the notice below still tells the person what happened */ }
        tell(slug, { tone: "warn", text: "Someone else changed this section while you were editing. Their version is loaded now. Reapply your change and save again." });
        return [];
      }
      if (isForbidden(e)) { setForbidden(true); return ["Only owners and admins can change the Business Brain."]; }
      if (isInvalidValue(e)) return [messageFromInvalid(e)];
      return [e instanceof Error && e.message ? e.message : "Could not save. Try again."];
    }
  }, [storeId, put, onSaved]);

  if (error) return <EmptyState title="Could not load the Business Brain" description={error} action={<Button onClick={load}>Try again</Button>} />;
  if (!brain) return <EmptyState title="Loading the Business Brain…" />;

  const ctx: Ctx = { storeId, currency: brain.currencyCode, readOnly, limits: brain.limits, notices, save };
  const s = brain.sections;
  return (
    <div className="mx-stack" data-testid="brain-live">
      {readOnly ? <p className="mx-note" role="status" data-testid="brain-readonly">{lockedReason("You can read the Business Brain. Only owners and admins can change it.")}</p> : null}
      {header ? header({ brain, save, readOnly }) : null}
      <VoiceSection key={`brand-voice:${s["brand-voice"].version}`} section={s["brand-voice"]} ctx={ctx} />
      <GoalsSection key={`goals:${s.goals.version}`} section={s.goals} ctx={ctx} currency={brain.currencyCode} />
      <RulesSection key={`rules:${s.rules.version}`} section={s.rules} ctx={ctx} />
      <NotesSection key={`notes:${s.notes.version}`} section={s.notes} ctx={ctx} />
      <SeasonalitySection key={`seasonality:${s.seasonality.version}`} section={s.seasonality} ctx={ctx} />
      <CompetitorsSection key={`competitors:${s.competitors.version}`} section={s.competitors} ctx={ctx} />
      <AdPolicySection key={`ad-policy:${s["ad-policy"].version}`} section={s["ad-policy"]} ctx={ctx} />
      <PersonasSection key={`personas:${s.personas.version}`} section={s.personas} ctx={ctx} />
      <ProductFactsSection key={`product-facts:${s["product-facts"].version}`} section={s["product-facts"]} ctx={ctx} />
    </div>
  );
}
