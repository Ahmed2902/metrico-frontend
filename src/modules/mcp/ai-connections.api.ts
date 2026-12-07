import { api } from "@/shared/lib/api";

/* AI connections (backend AHM-224): which AI clients this store has connected over MCP, and revoking them. Read-only access only; Metrico never changes anything. */

export type GuideConfig = { label: string; language: string; content: string };
export type Guide = { id: string; name: string; summary: string; steps: string[]; configs: GuideConfig[]; limits: string[]; redirects?: unknown; tools?: unknown; resources?: unknown; prompts?: unknown };
export type AiConnection = {
  id: string; clientName: string; isYou: boolean; user: { id: string; name: string | null; email: string | null };
  firstConnectedAt: string | null; lastUsedAt: string | null; scopes: string[]; canRevoke: boolean;
};
export type AiConnections = {
  mcpUrl: string;
  access: { allowed: boolean; code?: string; message?: string };
  scope: "STORE" | "OWN";
  connections: AiConnection[];
  guides: Guide[];
  revokeNote: string;
};

const base = (storeId: string) => `/v1/stores/${storeId}/ai-connections`;
export const getAiConnections = (storeId: string) => api<AiConnections>(base(storeId));
export const revokeAiConnection = (storeId: string, id: string) => api<{ revoked: boolean; accessEndsWithinMinutes: number }>(`${base(storeId)}/${encodeURIComponent(id)}`, { method: "DELETE" });
