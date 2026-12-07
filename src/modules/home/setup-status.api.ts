import { api } from "@/shared/lib/api";

/* First-run setup status (backend AHM-238): GET /v1/stores/:storeId/setup. Computed from the store's real data on every call. */

export type SetupStatus = "DONE" | "TODO" | "WAITING" | "SKIPPED";
export type SetupStep = {
  id: string; title: string; description: string; required: boolean; skippable: boolean; target: string;
  status: SetupStatus; reason: string | null; progress: { have: number; total: number } | null;
};
export type SetupResponse = { complete: boolean; outstanding: string[]; steps: SetupStep[] };

const base = (storeId: string) => `/v1/stores/${storeId}/setup`;
export const getSetup = (storeId: string) => api<SetupResponse>(base(storeId));
export const skipSetupStep = (storeId: string, step: string) => api<SetupResponse>(`${base(storeId)}/steps/${encodeURIComponent(step)}/skip`, { method: "POST" });
export const unskipSetupStep = (storeId: string, step: string) => api<SetupResponse>(`${base(storeId)}/steps/${encodeURIComponent(step)}/skip`, { method: "DELETE" });
