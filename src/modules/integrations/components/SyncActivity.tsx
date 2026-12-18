"use client";
import { useState } from "react";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import type { SyncRun } from "@/modules/advertising/advertising.types";
import {
  ReportPanel,
  PaginationControls,
} from "@/shared/components/merchant/Workspace";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatDateTime } from "@/shared/lib/format";
/** Says in words why an import failed, from the error text the sync already carries. Never shows the raw text. */
export function syncFailureText(status: string, lastError: string | null): string | null {
  if (!lastError || /^(succeeded|success|completed|queued|running)$/i.test(status)) return null;
  if (/ACCESS_DENIED/i.test(lastError)) return "Shopify did not approve customer fields for this store, so orders are imported without them.";
  return "This import did not finish.";
}

export function SyncActivity() {
  const resource = useStoreResource<{ syncRuns: SyncRun[] }>(
    "/integrations/sync-runs?limit=50",
  );
  const [page, setPage] = useState(1);
  const rows = (resource.data?.syncRuns ?? []).filter(
    (r) => r.provider === "SHOPIFY" || r.provider === "TIKTOK",
  );
  return (
    <ReportPanel title="Recent syncs">
      <div className="report-table-wrap">
        <table className="report-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Connection</th>
              <th>Import</th>
              <th>Status</th>
              <th>Records</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice((page - 1) * 5, page * 5).map((row) => (
              <tr key={row.id}>
                <td>{formatDateTime(row.finishedAt ?? row.startedAt)}</td>
                <td>{row.provider === "TIKTOK" ? "TikTok" : "Shopify"}</td>
                <td>{row.resourceType.replaceAll("_", " ").toLowerCase()}</td>
                <td>
                  <StatusBadge status={row.status} />
                  {syncFailureText(row.status, row.lastError) ? <small className="mx-note" data-testid="sync-failure" style={{ display: "block" }}>{syncFailureText(row.status, row.lastError)}</small> : null}
                </td>
                <td>{row.recordsWritten ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? (
          <p className="report-empty">
            {resource.loading
              ? "Loading syncs…"
              : resource.error
                ? "Sync activity could not be loaded."
                : "No syncs yet."}
          </p>
        ) : null}
      </div>
      {rows.length > 5 ? (
        <PaginationControls
          page={page}
          pages={Math.ceil(rows.length / 5)}
          total={rows.length}
          onChange={setPage}
        />
      ) : null}
    </ReportPanel>
  );
}
