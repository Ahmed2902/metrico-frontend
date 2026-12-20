import { api } from "@/shared/lib/api";

/* Memory (backend): notes, facts, preferences, decisions and outcomes the owner and the connected AI keep about the business.
   GET /v1/stores/:storeId/memory, POST, PATCH /:id, DELETE /:id, and PUT /feature-flags/memory-ai-write for "Let my AI save to memory". */
export type MemoryKind = "FACT" | "PREFERENCE" | "DECISION" | "OUTCOME" | "NOTE";
export const MEMORY_KINDS: { id: MemoryKind; label: string }[] = [{ id: "FACT", label: "Fact" }, { id: "PREFERENCE", label: "Preference" }, { id: "DECISION", label: "Decision" }, { id: "OUTCOME", label: "Outcome" }, { id: "NOTE", label: "Note" }];
export type MemoryRelatedType = "PRODUCT" | "CAMPAIGN" | "AD" | "COLLECTION" | "CUSTOMER_SEGMENT" | "OTHER";
export type MemoryItem = {
  id: string; kind: MemoryKind; title: string; body: string; source: "USER" | "AI"; sourceClient: string | null;
  related: { type: MemoryRelatedType; id: string | null; label: string | null } | null;
  occurredOn: string | null; followUpOn: string | null; archived: boolean; createdAt: string; updatedAt: string;
};
export type MemoryList = { items: MemoryItem[]; total: number; aiWriteEnabled: boolean };
export type MemoryInput = { kind: MemoryKind; title: string; body: string; occurredOn?: string | null; followUpOn?: string | null; relatedType?: MemoryRelatedType | null; relatedId?: string | null; relatedLabel?: string | null };

const base = (storeId: string) => `/v1/stores/${storeId}`;
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function getMemory(storeId: string, q: { kind?: MemoryKind | ""; query?: string; includeArchived?: boolean; limit?: number; offset?: number }) {
  const p = new URLSearchParams();
  if (q.kind) p.set("kind", q.kind);
  if (q.query?.trim()) p.set("query", q.query.trim());
  p.set("includeArchived", q.includeArchived ? "true" : "false");
  p.set("limit", String(q.limit ?? 100));
  p.set("offset", String(q.offset ?? 0));
  return api<MemoryList>(`${base(storeId)}/memory?${p.toString()}`);
}
export const addMemory = (storeId: string, input: MemoryInput) => api<MemoryItem>(`${base(storeId)}/memory`, json("POST", input), { invalidateResourceCache: true });
export const updateMemory = (storeId: string, id: string, patch: Partial<MemoryInput> & { archived?: boolean }) => api<MemoryItem>(`${base(storeId)}/memory/${encodeURIComponent(id)}`, json("PATCH", patch), { invalidateResourceCache: true });
export const deleteMemory = (storeId: string, id: string) => api<unknown>(`${base(storeId)}/memory/${encodeURIComponent(id)}`, { method: "DELETE" }, { invalidateResourceCache: true });
export const setMemoryAiWrite = (storeId: string, enabled: boolean) => api<unknown>(`${base(storeId)}/feature-flags/memory-ai-write`, json("PUT", { enabled }), { invalidateResourceCache: true });

/** A decision's result is due on or after its follow-up date. */
export const resultDue = (i: Pick<MemoryItem, "kind" | "followUpOn" | "archived">, today: string) => i.kind === "DECISION" && !i.archived && !!i.followUpOn && i.followUpOn <= today;
