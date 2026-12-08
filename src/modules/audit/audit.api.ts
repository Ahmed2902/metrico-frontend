import { api } from "@/shared/lib/api";

/* Audit history (backend AHM-230): GET /v1/stores/:storeId/audit. Who changed what, newest first. Owners and admins only. Read-only: nothing here can be edited or deleted.
   Entries never hold secrets, an invited person's address or a customer value. */

export type AuditCategory = "CONNECTIONS" | "COSTS" | "BRAIN" | "TEAM" | "SHIPMENTS" | "SHARING" | "AI" | "BILLING" | "SETTINGS";
export type AuditEntry = {
  id: string; at: string; action: string; category: AuditCategory | string; summary: string;
  actor: { kind: "USER" | "SYSTEM"; userId: string | null; label: string | null };
  target: { type: string; id: string } | null;
  metadata: Record<string, unknown> | null;
};
export type AuditPage = { items: AuditEntry[]; nextCursor: string | null };
export type AuditCatalogue = { categories: string[]; actions: { action: string; category: string; label: string }[] };
export type AuditQuery = { category?: string; action?: string; actor?: string; from?: string; to?: string; limit?: number; cursor?: string };

const base = (storeId: string) => `/v1/stores/${storeId}/audit`;
export function listAudit(storeId: string, q: AuditQuery = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return api<AuditPage>(`${base(storeId)}${s ? `?${s}` : ""}`);
}
export const getAuditCatalogue = (storeId: string) => api<AuditCatalogue>(`${base(storeId)}/catalogue`);
