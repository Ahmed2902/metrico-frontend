"use client";

import { useState } from "react";
import { Button } from "@/shared/design-system";
import type { ApiFile } from "@/shared/lib/api";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";
import { doneText, fileName, RATE_LIMIT_TEXT } from "./exports.model";
import { isRateLimited, saveFile, type ExportFormat } from "./exports.api";

/* CSV and Excel buttons for a table. The file holds every row matching the filters, not just the visible page. Disabled while a download runs. */
export function ExportButtons({ noun, base, run }: { noun: string; base: string; run: (format: ExportFormat) => Promise<ApiFile> }) {
  const { store } = useSession();
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const go = async (format: ExportFormat) => {
    setBusy(format); setNotice(null);
    try {
      const file = await run(format);
      saveFile(file, fileName(base, format));
      setNotice({ tone: "success", text: doneText(file.total, noun, format) });
    } catch (e) {
      // The server's own message already says what to do (for example narrow the filters).
      setNotice({ tone: "danger", text: isRateLimited(e) ? RATE_LIMIT_TEXT : e instanceof Error ? e.message : "Could not export." });
    } finally { setBusy(null); }
  };
  // A viewer cannot download exports: the server refuses, so the buttons are not offered.
  if (!can(store?.role, "exportData")) return null;
  return (
    <span className="mx-row" data-testid="export-buttons" style={{ gap: "var(--mx-space-2)" }}>
      <Button disabled={busy !== null} onClick={() => void go("csv")} aria-label={`Export ${noun} as CSV`}>{busy === "csv" ? "Exporting…" : "Export CSV"}</Button>
      <Button disabled={busy !== null} onClick={() => void go("xlsx")} aria-label={`Export ${noun} as Excel`}>{busy === "xlsx" ? "Exporting…" : "Export Excel"}</Button>
      {notice ? <span role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} className="mx-note" data-testid="export-notice">{notice.text}</span> : null}
    </span>
  );
}
