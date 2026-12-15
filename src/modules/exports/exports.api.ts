import { apiFile, type ApiFile } from "@/shared/lib/api";

/* Exports (backend AHM-217): /v1/stores/:storeId/exports/{orders,products,reports/:id}. A file holds every row that matches the filters, not the visible page.
   A missing value is written as the text "Unknown", never 0. No customer personal data is in any file. 30 downloads per person per hour. */

export type ExportFormat = "csv" | "xlsx";
export type OrderExportFilters = { q?: string; financialStatus?: string; fulfillmentStatus?: string; sourceName?: string; isTest?: boolean; from?: string; to?: string };
export type ProductExportFilters = { q?: string; status?: string; vendor?: string };

function qs(q: Record<string, string | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
}
const base = (storeId: string) => `/v1/stores/${storeId}/exports`;

export const exportOrders = (storeId: string, f: OrderExportFilters, format: ExportFormat): Promise<ApiFile> => apiFile(`${base(storeId)}/orders?${qs({ ...f, format })}`);
export const exportProducts = (storeId: string, f: ProductExportFilters, format: ExportFormat): Promise<ApiFile> => apiFile(`${base(storeId)}/products?${qs({ ...f, format })}`);
export const exportLostStuck = (storeId: string, format: ExportFormat): Promise<ApiFile> => apiFile(`${base(storeId)}/lost-stuck?${qs({ format })}`);
export const exportReportPdf = (storeId: string, reportId: string): Promise<ApiFile> => apiFile(`${base(storeId)}/reports/${encodeURIComponent(reportId)}`);

/** Hands a file to the browser's download. */
export function saveFile(file: ApiFile, fallbackName: string) {
  const url = URL.createObjectURL(file.blob);
  const a = document.createElement("a");
  a.href = url; a.download = file.filename ?? fallbackName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type ErrorLike = { status?: number; code?: string; message?: string };
const e = (x: unknown): ErrorLike => (x && typeof x === "object" ? (x as ErrorLike) : {});
export const isTooLarge = (x: unknown) => e(x).code === "EXPORT_TOO_LARGE" || e(x).status === 413;
export const isRateLimited = (x: unknown) => e(x).status === 429;
