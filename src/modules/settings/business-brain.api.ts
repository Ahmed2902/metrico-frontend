import { demoDataOn } from "@/shared/lib/demo-guard";
import { api } from "@/shared/lib/api";

/* Business Brain (backend AHM-174): the store's own context for the AI — voice, goals, rules, notes, seasons,
   competitors, ad policy, personas and per-product facts.
   GET  /v1/stores/:storeId/business-brain                 -> every section with its version
   PUT  /v1/stores/:storeId/business-brain/:slug           -> { value, expectedVersion }
   GET  /v1/stores/:storeId/business-brain/:slug/history   -> past versions
   A section that was never saved reads as its empty value at version 0. Saving sends the version the editor was looking at;
   a different current version is a 409 (BRAIN_VERSION_CONFLICT), so nobody overwrites another person's change. */

export type BrainSlug = "brand-voice" | "goals" | "rules" | "notes" | "seasonality" | "competitors" | "ad-policy" | "personas" | "product-facts";
export const BRAIN_SLUGS: BrainSlug[] = ["brand-voice", "goals", "rules", "notes", "seasonality", "competitors", "ad-policy", "personas", "product-facts"];
export type BrainSectionKey = "BRAND_VOICE" | "GOALS" | "RULES" | "NOTES" | "SEASONALITY" | "COMPETITORS" | "AD_POLICY" | "PERSONAS" | "PRODUCT_FACTS";

export type Positioning = "LOWER" | "SIMILAR" | "HIGHER";
export type BrandVoiceValue = { voice: string; tone: string };
export type GoalsValue = { targetMarginPercent: number | null; targetCostPerOrder: number | null; targetRoas: number | null; monthlyRevenueTarget: number | null; /** Guardrails (backend AHM-292): a limit that is not set is null. Absent on an older server. */ maxDailyAdSpend?: number | null; maxDailyAdSpendMeta?: number | null; maxDailyAdSpendTiktok?: number | null; maxDailyAdSpendGoogle?: number | null; maxCampaignSpendSharePercent?: number | null; /** Money in less the fixed costs due; not a bank balance. */ minCashPosition?: number | null; minContributionMarginPercent?: number | null; maxRefusalRatePercent?: number | null; /** Warn when an ad account has fewer days of spend left (backend AHM-298). Null: 2 days. */ adFundsWarningDays?: number | null };
export type RuleItem = { id?: string; text: string };
export type NoteItem = { id?: string; text: string; authorName?: string | null; authorUserId?: string | null; createdAt?: string | null };
export type SeasonItem = { id?: string; name: string; startDate: string; endDate: string; expectedEffect: string };
export type PriceNote = { date: string; text: string };
/** facebookPage, facebookPageId and priceNotes are optional (backend AHM-305); an older server never sends them. */
export type CompetitorItem = { id?: string; name: string; website?: string; positioning: Positioning; note: string; facebookPage?: string; facebookPageId?: string; priceNotes?: PriceNote[] };
export type AdLibraryLink = { id: string; name: string; url: string };
export type AdPolicyValue = { approvedClaims: string[]; bannedWords: string[] };
export type PersonaItem = { id?: string; name: string; description: string };
export type ProductFactItem = { id?: string; productId: string; hero: boolean; facts: string };

export type BrainValues = {
  "brand-voice": BrandVoiceValue;
  goals: GoalsValue;
  rules: { items: RuleItem[] };
  notes: { items: NoteItem[] };
  seasonality: { items: SeasonItem[] };
  competitors: { items: CompetitorItem[] };
  "ad-policy": AdPolicyValue;
  personas: { items: PersonaItem[] };
  "product-facts": { items: ProductFactItem[] };
};

export type BrainSection<S extends BrainSlug = BrainSlug> = { slug: S; value: BrainValues[S]; version: number; updatedAt: string | null; updatedByUserId: string | null; /** Competitors only: a Meta Ad Library link for each competitor, in the same order as the items. */ adLibraryLinks?: AdLibraryLink[] };

/** The server sends its own limits; these are the documented defaults for when it does not. */
export type BrainLimits = {
  voice: number; tone: number;
  rule: { text: number; items: number };
  note: { text: number; items: number };
  season: { name: number; effect: number; items: number };
  competitor: { name: number; website: number; note: number; items: number };
  adPolicy: { claim: number; claims: number; word: number; words: number };
  persona: { name: number; description: number; items: number };
  productFact: { facts: number; items: number };
};
export const DEFAULT_BRAIN_LIMITS: BrainLimits = {
  voice: 1500, tone: 600,
  rule: { text: 300, items: 50 },
  note: { text: 1000, items: 100 },
  season: { name: 80, effect: 300, items: 24 },
  competitor: { name: 80, website: 200, note: 300, items: 20 },
  adPolicy: { claim: 160, claims: 50, word: 60, words: 100 },
  persona: { name: 80, description: 600, items: 12 },
  productFact: { facts: 800, items: 100 },
};

type RawSection = { slug: BrainSlug; value: unknown; version: number; updatedAt: string | null; updatedByUserId: string | null };
export type BusinessBrainResponse = { currencyCode: string; sections: Record<BrainSectionKey, RawSection>; limits?: Partial<BrainLimits> };
export type BusinessBrain = { currencyCode: string; sections: { [S in BrainSlug]: BrainSection<S> }; limits: BrainLimits };

export type SaveBrainResponse = { section: BrainSectionKey; slug: BrainSlug; value: unknown; version: number; updatedAt: string | null; updatedByUserId: string | null; changed: boolean };
export type BrainHistoryVersion = { version: number; value: unknown; previousValue: unknown; changedByUserId?: string | null; changedByName?: string | null; changedAt?: string | null; createdAt?: string | null };
export type BrainHistoryResponse = { section: BrainSectionKey; slug: BrainSlug; versions: BrainHistoryVersion[] };

const SECTION_BY_SLUG: Record<BrainSlug, BrainSectionKey> = { "brand-voice": "BRAND_VOICE", goals: "GOALS", rules: "RULES", notes: "NOTES", seasonality: "SEASONALITY", competitors: "COMPETITORS", "ad-policy": "AD_POLICY", personas: "PERSONAS", "product-facts": "PRODUCT_FACTS" };
export const EMPTY_BRAIN: BrainValues = {
  "brand-voice": { voice: "", tone: "" },
  goals: { targetMarginPercent: null, targetCostPerOrder: null, targetRoas: null, monthlyRevenueTarget: null },
  rules: { items: [] }, notes: { items: [] }, seasonality: { items: [] }, competitors: { items: [] },
  "ad-policy": { approvedClaims: [], bannedWords: [] }, personas: { items: [] }, "product-facts": { items: [] },
};

const base = (storeId: string) => `/v1/stores/${storeId}/business-brain`;

/** Turns the server's response into one object with every slug present, filling anything missing with its empty value. */
export function normalizeBrain(res: BusinessBrainResponse): BusinessBrain {
  const sections = {} as BusinessBrain["sections"];
  for (const slug of BRAIN_SLUGS) {
    const raw = res.sections?.[SECTION_BY_SLUG[slug]];
    const value = { ...(EMPTY_BRAIN[slug] as object), ...((raw?.value ?? {}) as object) };
    const links = (raw as { adLibraryLinks?: AdLibraryLink[] } | undefined)?.adLibraryLinks;
    (sections as Record<string, unknown>)[slug] = { slug, value, version: raw?.version ?? 0, updatedAt: raw?.updatedAt ?? null, updatedByUserId: raw?.updatedByUserId ?? null, ...(links ? { adLibraryLinks: links } : {}) };
  }
  return { currencyCode: res.currencyCode, sections, limits: { ...DEFAULT_BRAIN_LIMITS, ...(res.limits ?? {}) } as BrainLimits };
}

export async function getBusinessBrain(storeId: string): Promise<BusinessBrain> {
  return normalizeBrain(await api<BusinessBrainResponse>(base(storeId)));
}

export function saveBrainSection<S extends BrainSlug>(storeId: string, slug: S, value: BrainValues[S], expectedVersion: number) {
  return api<SaveBrainResponse>(`${base(storeId)}/${slug}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value, expectedVersion }) });
}

export function getBrainHistory(storeId: string, slug: BrainSlug, limit = 20) {
  return api<BrainHistoryResponse>(`${base(storeId)}/${slug}/history?limit=${limit}`);
}

type ErrorLike = { status?: number; code?: string; message?: string };
const asError = (e: unknown): ErrorLike => (e && typeof e === "object" ? (e as ErrorLike) : {});
/** Someone else saved this section after it was loaded. */
export const isVersionConflict = (e: unknown) => asError(e).status === 409 && asError(e).code === "BRAIN_VERSION_CONFLICT";
/** The server refused the value; its message names the field. */
export const isInvalidValue = (e: unknown) => asError(e).status === 400 || asError(e).code === "BRAIN_INVALID_VALUE";
/** Only owners and admins may save. */
export const isForbidden = (e: unknown) => asError(e).status === 403;

/* Personas describe groups of customers, so the server refuses emails and phone numbers. The same check runs here first. */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d[\s().-]?){7,}/;
export const looksLikePersonalData = (text: string) => EMAIL.test(text) || PHONE.test(text);
export const PERSONAL_DATA_MESSAGE = "Personas describe groups of customers. Remove any email address or phone number.";

/** Owners and admins can edit. An unknown role is allowed to try: the server decides and a 403 turns the page read-only. */
export const canEditBrain = (role: string | null | undefined) => !demoDataOn() && (role == null || role === "OWNER" || role === "ADMIN");

/* Brain coverage (backend AHM-291): GET /business-brain/coverage. One line for Home, and the questions that would unlock the most. */
export type BrainCoverage = {
  score: number; topics: number; filled: number; summary: string; costsNotJudged?: boolean;
  items: { topic: string; filled: number }[];
  questions: { topic: string; question: string; unlocks: string; where: "GOALS" | "SEASONALITY" | "AD_POLICY" | "PRODUCT_FACTS" | "RULES" | "COMPETITORS" | "PERSONAS" | "BRAND_VOICE" | "COSTS"; weight: number }[];
};
export const getBrainCoverage = (storeId: string) => api<BrainCoverage>(`${base(storeId)}/coverage`);
