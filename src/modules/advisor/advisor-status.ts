/* Finding status, kept locally on demo data: New, Seen, Done, Dismissed (with a reason), Snoozed until a date. */
export type FindingState = "new" | "seen" | "done" | "dismissed" | "snoozed";
export type FindingStatus = { state: FindingState; reason?: string; until?: string };
export type StatusMap = Record<string, FindingStatus>;

export const STATE_LABEL: Record<FindingState, string> = { new: "New", seen: "Seen", done: "Done", dismissed: "Dismissed", snoozed: "Snoozed" };
export const DISMISS_REASONS = ["Not relevant to my store", "Already handled", "I disagree with the evidence", "Other"] as const;

/** A snoozed finding comes back as New once its date has passed (store calendar date). */
export function effectiveStatus(map: StatusMap, id: string, today: string): FindingStatus {
  const status = map[id] ?? { state: "new" };
  if (status.state === "snoozed" && status.until && status.until <= today) return { state: "new" };
  return status;
}

export function setStatus(map: StatusMap, id: string, next: FindingStatus): StatusMap {
  if (next.state === "dismissed" && !next.reason?.trim()) throw new Error("A dismissed finding needs a reason.");
  if (next.state === "snoozed" && !/^\d{4}-\d{2}-\d{2}$/.test(next.until ?? "")) throw new Error("A snoozed finding needs a date.");
  return { ...map, [id]: next };
}

/** Opening a finding marks a New one as Seen; it never changes a status the merchant chose. */
export function markSeen(map: StatusMap, id: string, today: string): StatusMap {
  return effectiveStatus(map, id, today).state === "new" ? { ...map, [id]: { state: "seen" } } : map;
}

/** Short prompt for the merchant's own AI. It refers to the finding ID the MCP tools understand. */
export function askAiPrompt(finding: { id: string; title: string }): string {
  return `Use Metrico to look at finding "${finding.id}" ("${finding.title}"). Read the evidence behind it with the Metrico tools, tell me whether you agree, and what I should check next. Do not change anything in my ad platforms, Shopify or courier.`;
}
