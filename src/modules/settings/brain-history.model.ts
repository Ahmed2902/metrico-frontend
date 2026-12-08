import type { BrainHistoryVersion, BrainSlug } from "./business-brain.api";

/* The Business Brain's history in words: who changed a section, when, and what changed. Pure functions.
   The server keeps the new and the previous value of each version; this says what is different between them. */

export type HistoryEntry = { version: number; who: string; when: string | null; first: boolean; changes: string[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const clip = (text: unknown, n = 120) => { const t = String(text ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const quoted = (text: unknown) => `"${clip(text)}"`;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const GOAL_LABEL: Record<string, string> = { targetMarginPercent: "Target margin", targetCostPerOrder: "Target cost per order", targetRoas: "Target ROAS", monthlyRevenueTarget: "Monthly revenue target" };
function goalValue(key: string, v: unknown, currency: string): string {
  if (v === null || v === undefined || v === "") return "not set";
  const n = Number(v);
  if (!Number.isFinite(n)) return clip(v, 40);
  if (key === "targetMarginPercent") return `${n}%`;
  if (key === "targetRoas") return `${n}`;
  return `${currency} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

type ItemKind = { noun: string; label: (item: Obj) => string };
const ITEM_KIND: Partial<Record<BrainSlug, ItemKind>> = {
  rules: { noun: "Rule", label: (i) => quoted(i.text) },
  notes: { noun: "Note", label: (i) => quoted(i.text) },
  seasonality: { noun: "Season", label: (i) => quoted(i.name) },
  competitors: { noun: "Competitor", label: (i) => quoted(i.name) },
  personas: { noun: "Persona", label: (i) => quoted(i.name) },
  "product-facts": { noun: "Product facts", label: (i) => `for a product${i.hero ? " (hero)" : ""}` },
};

function itemChanges(kind: ItemKind, previous: unknown, next: unknown): string[] {
  const prev = list(isObj(previous) ? previous.items : []).filter(isObj);
  const cur = list(isObj(next) ? next.items : []).filter(isObj);
  const keyOf = (i: Obj) => (typeof i.id === "string" && i.id ? i.id : kind.label(i));
  const before = new Map(prev.map((i) => [keyOf(i), i]));
  const after = new Map(cur.map((i) => [keyOf(i), i]));
  const out: string[] = [];
  for (const [k, i] of after) {
    const was = before.get(k);
    if (!was) out.push(`${kind.noun} added: ${kind.label(i)}`);
    else if (JSON.stringify(was) !== JSON.stringify(i)) out.push(`${kind.noun} changed: ${kind.label(i)}`);
  }
  for (const [k, i] of before) if (!after.has(k)) out.push(`${kind.noun} removed: ${kind.label(i)}`);
  return out;
}

function wordChanges(noun: string, previous: unknown, next: unknown): string[] {
  const prev = new Set(list(previous).map(String));
  const cur = new Set(list(next).map(String));
  return [...[...cur].filter((w) => !prev.has(w)).map((w) => `${noun} added: ${quoted(w)}`), ...[...prev].filter((w) => !cur.has(w)).map((w) => `${noun} removed: ${quoted(w)}`)];
}

/** What is different between two values of one section. A first version has no previous value: it is the whole value, said as one line. */
export function describeChange(slug: BrainSlug, previous: unknown, next: unknown, currency = ""): string[] {
  if (previous === null || previous === undefined) return [];
  const a = isObj(previous) ? previous : {};
  const b = isObj(next) ? next : {};
  if (slug === "brand-voice") {
    return (["voice", "tone"] as const).filter((k) => String(a[k] ?? "") !== String(b[k] ?? "")).map((k) => `${k === "voice" ? "Brand voice" : "Tone"} changed${b[k] ? `: ${quoted(b[k])}` : " (now empty)"}`);
  }
  if (slug === "goals") {
    return Object.keys(GOAL_LABEL).filter((k) => (a[k] ?? null) !== (b[k] ?? null)).map((k) => `${GOAL_LABEL[k]}: ${goalValue(k, a[k], currency)} → ${goalValue(k, b[k], currency)}`);
  }
  if (slug === "ad-policy") return [...wordChanges("Approved claim", a.approvedClaims, b.approvedClaims), ...wordChanges("Banned word", a.bannedWords, b.bannedWords)];
  const kind = ITEM_KIND[slug];
  return kind ? itemChanges(kind, previous, next) : [];
}

/** One line per version, newest first as the server sent them. `names` maps a user id to a name; an id nobody can name is "A team member". */
export function historyEntries(slug: BrainSlug, versions: BrainHistoryVersion[], names: Record<string, string>, currency = ""): HistoryEntry[] {
  return versions.map((v) => {
    const first = v.previousValue === null || v.previousValue === undefined;
    const who = v.changedByName || (v.changedByUserId ? names[v.changedByUserId] : undefined) || (v.changedByUserId ? "A team member" : "Metrico");
    const changes = first ? [] : describeChange(slug, v.previousValue, v.value, currency);
    return { version: v.version, who, when: v.changedAt ?? v.createdAt ?? null, first, changes };
  });
}
