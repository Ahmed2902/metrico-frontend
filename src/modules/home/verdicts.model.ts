export type Verdict = "SCALE" | "KEEP" | "CUT" | "LEARNING" | "NEEDS_TARGET" | "UNKNOWN";
export type VerdictItem = { provider?: string | null; name?: string | null; verdict: Verdict; rule?: string | null; numbers?: Record<string, unknown> | null };
type VerdictsResponse = { items?: VerdictItem[] | null; unavailableReason?: string | null };

/** What the Home card reads out of the server's answer. Never throws: a missing or malformed `items` is an empty list, and the server's own reason for not answering is kept so it can be shown. */
export function readVerdicts(raw: unknown): { items: VerdictItem[]; unavailableReason: string | null } {
  const r = (raw && typeof raw === "object" ? raw : {}) as VerdictsResponse;
  return { items: Array.isArray(r.items) ? r.items.filter((v): v is VerdictItem => !!v && typeof v === "object") : [], unavailableReason: typeof r.unavailableReason === "string" && r.unavailableReason ? r.unavailableReason : null };
}
