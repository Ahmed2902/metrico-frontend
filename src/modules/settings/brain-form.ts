import { PERSONAL_DATA_MESSAGE, looksLikePersonalData, type AdPolicyValue, type BrainLimits, type BrandVoiceValue, type CompetitorItem, type GoalsValue, type NoteItem, type PersonaItem, type RuleItem, type SeasonItem } from "./business-brain.api";

/* Turns what a person typed into the value the Business Brain API accepts, and says what is wrong in plain words.
   Each builder returns { value } or { errors }. Nothing here calls the network. */

export type Built<T> = { value: T; errors?: undefined } | { errors: string[]; value?: undefined };
const fail = <T>(errors: string[]): Built<T> => ({ errors });

export const splitLines = (text: string) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
export const splitWords = (text: string) => text.split(/[\n,]/).map((w) => w.trim()).filter(Boolean);
const tooLong = (label: string, text: string, max: number) => (text.length > max ? [`${label} must be ${max} characters or fewer.`] : []);
const unique = (items: string[]) => [...new Set(items.map((i) => i.toLowerCase()))].length === items.length;

export function buildVoice(draft: BrandVoiceValue, limits: BrainLimits): Built<BrandVoiceValue> {
  const voice = draft.voice.trim(), tone = draft.tone.trim();
  const errors = [...tooLong("Brand voice", voice, limits.voice), ...tooLong("Tone", tone, limits.tone)];
  return errors.length ? fail(errors) : { value: { voice, tone } };
}

export const GOAL_FIELDS: { key: keyof GoalsValue; label: string; max: number }[] = [
  { key: "targetMarginPercent", label: "Target margin (%)", max: 100 },
  { key: "targetCostPerOrder", label: "Target cost per order", max: 1_000_000 },
  { key: "targetRoas", label: "Target ROAS", max: 1000 },
  { key: "monthlyRevenueTarget", label: "Monthly revenue target", max: 1_000_000_000 },
];
/** Guardrails: limits the app watches for (AHM-292). Empty means no limit is set. */
export const GUARDRAIL_FIELDS: { key: "maxDailyAdSpend" | "maxDailyAdSpendMeta" | "maxDailyAdSpendTiktok" | "maxDailyAdSpendGoogle" | "maxCampaignSpendSharePercent" | "minCashPosition" | "minContributionMarginPercent" | "maxRefusalRatePercent" | "adFundsWarningDays"; label: string; max: number }[] = [
  { key: "maxDailyAdSpend", label: "Most to spend on ads in a day", max: 1_000_000_000 },
  { key: "maxDailyAdSpendMeta", label: "Most to spend on Meta in a day", max: 1_000_000_000 },
  { key: "maxDailyAdSpendTiktok", label: "Most to spend on TikTok in a day", max: 1_000_000_000 },
  { key: "maxDailyAdSpendGoogle", label: "Most to spend on Google Ads in a day", max: 1_000_000_000 },
  { key: "maxCampaignSpendSharePercent", label: "Largest share of ad spend on one campaign (%)", max: 100 },
  { key: "minCashPosition", label: "Lowest cash position", max: 1_000_000_000 },
  { key: "minContributionMarginPercent", label: "Lowest contribution margin (%)", max: 100 },
  { key: "maxRefusalRatePercent", label: "Highest refusal rate (%)", max: 100 },
  { key: "adFundsWarningDays", label: "Warn below this many days of ad spend left", max: 30 },
];
/** An empty box means "no goal set" (null), never 0. The server replaces all the goals at once, so `saved` carries the ones this screen has no box for: they go back as they came. */
export function buildGoals(draft: Partial<Record<keyof GoalsValue, string>>, saved?: GoalsValue): Built<GoalsValue> {
  const errors: string[] = [];
  const value = { ...saved } as GoalsValue;
  // A guardrail is sent only when the screen has the box, so an older server is never sent a key it does not know.
  for (const f of [...GOAL_FIELDS, ...GUARDRAIL_FIELDS.filter((g) => g.key in draft)]) {
    const raw = (draft[f.key] ?? "").trim();
    if (raw === "") { value[f.key] = null; continue; }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) errors.push(`${f.label} must be a number, zero or more. Leave it empty if you have no goal.`);
    else if (n > f.max) errors.push(`${f.label} must be ${f.max.toLocaleString("en")} or less.`);
    else value[f.key] = n;
  }
  return errors.length ? fail(errors) : { value };
}

/** Rules and notes: blank rows are dropped; stored ids are kept so a row keeps its history. */
export function buildTextItems<T extends RuleItem | NoteItem>(items: T[], label: string, max: number, maxItems: number): Built<{ items: { id?: string; text: string }[] }> {
  const kept = items.map((i) => ({ ...(i.id ? { id: i.id } : {}), text: i.text.trim() })).filter((i) => i.text);
  const errors = kept.flatMap((i, n) => tooLong(`${label} ${n + 1}`, i.text, max));
  if (kept.length > maxItems) errors.push(`You can keep up to ${maxItems} ${label.toLowerCase()}s.`);
  return errors.length ? fail(errors) : { value: { items: kept } };
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
export function buildSeasons(items: SeasonItem[], limits: BrainLimits): Built<{ items: SeasonItem[] }> {
  const rows = items.filter((s) => s.name.trim() || s.startDate || s.endDate || s.expectedEffect.trim());
  const errors: string[] = [];
  if (rows.length > limits.season.items) errors.push(`You can keep up to ${limits.season.items} seasons.`);
  const value = rows.map((s, n): SeasonItem => {
    const who = s.name.trim() || `Season ${n + 1}`;
    if (!s.name.trim()) errors.push(`Season ${n + 1} needs a name.`);
    errors.push(...tooLong(`${who} name`, s.name.trim(), limits.season.name), ...tooLong(`${who} effect`, s.expectedEffect.trim(), limits.season.effect));
    if (!isDate(s.startDate) || !isDate(s.endDate)) errors.push(`${who} needs a real start and end date.`);
    else if (s.startDate > s.endDate) errors.push(`${who}: the end date must not be before the start date.`);
    return { ...(s.id ? { id: s.id } : {}), name: s.name.trim(), startDate: s.startDate, endDate: s.endDate, expectedEffect: s.expectedEffect.trim() };
  });
  return errors.length ? fail(errors) : { value: { items: value } };
}

export function buildCompetitors(items: CompetitorItem[], limits: BrainLimits): Built<{ items: CompetitorItem[] }> {
  const rows = items.filter((c) => c.name.trim() || (c.website ?? "").trim() || c.note.trim());
  const errors: string[] = [];
  if (rows.length > limits.competitor.items) errors.push(`You can keep up to ${limits.competitor.items} competitors.`);
  const value = rows.map((c, n): CompetitorItem => {
    const who = c.name.trim() || `Competitor ${n + 1}`;
    const website = (c.website ?? "").trim();
    if (!c.name.trim()) errors.push(`Competitor ${n + 1} needs a name.`);
    errors.push(...tooLong(`${who} name`, c.name.trim(), limits.competitor.name), ...tooLong(`${who} note`, c.note.trim(), limits.competitor.note));
    if (website) {
      if (!/^https?:\/\/\S+\.\S+$/i.test(website)) errors.push(`${who}: the website must be a full link starting with http:// or https://.`);
      else if (website.length > limits.competitor.website) errors.push(`${who}: the website link is too long.`);
    }
    const fb = (c.facebookPage ?? "").trim(), fbId = (c.facebookPageId ?? "").trim();
    if (fb && !/^https?:\/\/([a-z0-9-]+\.)?(facebook|fb)\.com\/\S+$/i.test(fb)) errors.push(`${who}: the Facebook page must be a facebook.com link.`);
    if (fbId && !/^\d{5,25}$/.test(fbId)) errors.push(`${who}: the Facebook page id is 5 to 25 digits.`);
    const notes = (c.priceNotes ?? []).filter((x) => x.date.trim() || x.text.trim());
    if (notes.length > 30) errors.push(`${who}: keep up to 30 price notes.`);
    for (const x of notes) { if (!isDate(x.date.trim())) errors.push(`${who}: each price note needs a date like 2026-12-01.`); errors.push(...tooLong(`${who} price note`, x.text.trim(), 400)); }
    return { ...(c.id ? { id: c.id } : {}), name: c.name.trim(), ...(website ? { website } : {}), positioning: c.positioning, note: c.note.trim(), ...(fb ? { facebookPage: fb } : {}), ...(fbId ? { facebookPageId: fbId } : {}), ...(notes.length ? { priceNotes: notes.map((x) => ({ date: x.date.trim(), text: x.text.trim() })) } : {}) };
  });
  return errors.length ? fail(errors) : { value: { items: value } };
}

export function buildAdPolicy(claimsText: string, bannedText: string, limits: BrainLimits): Built<AdPolicyValue> {
  const approvedClaims = splitLines(claimsText), bannedWords = splitWords(bannedText);
  const errors: string[] = [];
  if (approvedClaims.length > limits.adPolicy.claims) errors.push(`You can keep up to ${limits.adPolicy.claims} approved claims.`);
  if (bannedWords.length > limits.adPolicy.words) errors.push(`You can keep up to ${limits.adPolicy.words} banned words.`);
  approvedClaims.forEach((c, n) => errors.push(...tooLong(`Approved claim ${n + 1}`, c, limits.adPolicy.claim)));
  bannedWords.forEach((w) => errors.push(...tooLong(`Banned word “${w.slice(0, 20)}”`, w, limits.adPolicy.word)));
  if (!unique(approvedClaims)) errors.push("Each approved claim should appear once.");
  return errors.length ? fail(errors) : { value: { approvedClaims, bannedWords: bannedWords.filter((w, i) => bannedWords.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i) } };
}

export function buildPersonas(items: PersonaItem[], limits: BrainLimits): Built<{ items: PersonaItem[] }> {
  const rows = items.filter((p) => p.name.trim() || p.description.trim());
  const errors: string[] = [];
  if (rows.length > limits.persona.items) errors.push(`You can keep up to ${limits.persona.items} personas.`);
  const value = rows.map((p, n): PersonaItem => {
    const who = p.name.trim() || `Persona ${n + 1}`;
    if (!p.name.trim()) errors.push(`Persona ${n + 1} needs a name.`);
    errors.push(...tooLong(`${who} name`, p.name.trim(), limits.persona.name), ...tooLong(`${who} description`, p.description.trim(), limits.persona.description));
    if (looksLikePersonalData(p.name) || looksLikePersonalData(p.description)) errors.push(`${who}: ${PERSONAL_DATA_MESSAGE}`);
    return { ...(p.id ? { id: p.id } : {}), name: p.name.trim(), description: p.description.trim() };
  });
  return errors.length ? fail(errors) : { value: { items: value } };
}

/** The server's own message is the best explanation of a 400; fall back to a generic one. */
export function messageFromInvalid(e: unknown): string {
  const m = e && typeof e === "object" ? (e as { message?: string }).message : undefined;
  return m && m.trim() ? m : "The server did not accept this. Check the fields and try again.";
}
