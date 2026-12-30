import type { AuditEntry } from "./audit.api";

/* Words for the audit history. Pure functions. */

export const CATEGORY_LABEL: Record<string, string> = {
  CONNECTIONS: "Connections", COSTS: "Costs", BRAIN: "Business Brain", TEAM: "Team", SHIPMENTS: "Shipments", SHARING: "Sharing", AI: "AI connections", BILLING: "Billing", SETTINGS: "Settings",
};
export const categoryLabel = (c: string) => CATEGORY_LABEL[c] ?? c.toLowerCase().replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase());

/** Who did it. A system entry has no name: it was Metrico, or Shopify telling Metrico something. */
export function actorLabel(a: AuditEntry["actor"], action?: string): string {
  if (a.kind === "SYSTEM") return a.label ?? (action && /shopify|uninstall/i.test(action) ? "Shopify" : "Metrico");
  return a.label ?? "A team member";
}

/** Metadata is small and safe, so it is shown as short facts. Values are never long. */
export function metadataFacts(m: AuditEntry["metadata"]): { key: string; text: string }[] {
  if (!m) return [];
  return Object.entries(m)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
    .map(([k, v]) => ({ key: k, text: `${k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}: ${typeof v === "string" ? v.toLowerCase().replace(/_/g, " ") : String(v)}` }));
}

export const EMPTY = "Nothing recorded yet";
export const NO_MATCH = "Nothing matches these filters";
export const READ_ONLY_NOTE = "This history is read-only. Entries cannot be edited or deleted. An invited person's address, secrets and customer details are never recorded.";

/** Actions for the chosen category (or all), for the filter list. */
export const actionsFor = (actions: { action: string; category: string; label: string }[], category: string) => (category ? actions.filter((a) => a.category === category) : actions);

export type Person = { id: string; name: string };
/** The people named in these entries, added to the ones already known. For the demo store, which has no members to list. */
export function peopleIn(entries: Pick<AuditEntry, "actor">[], known: Person[] = []): Person[] {
  const all = new Map(known.map((p) => [p.id, p]));
  for (const { actor } of entries) if (actor.kind === "USER" && actor.userId && !all.has(actor.userId)) all.set(actor.userId, { id: actor.userId, name: actor.label ?? "Unknown person" });
  return all.size === known.length ? known : [...all.values()];
}
