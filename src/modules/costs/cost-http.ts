/* Small request helpers shared by the cost clients (shipping, payment fees, fixed costs, returns). */
export const costsBase = (storeId: string) => `/v1/stores/${storeId}/costs`;
export const jsonInit = (method: string, body?: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
export const queryString = (params: Record<string, string | number | undefined>) => { const q = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, String(v)); const s = q.toString(); return s ? `?${s}` : ""; };
export type Range = { from?: string; to?: string; days?: number };
