"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { listReportTemplates, scheduleErrorText, sendTemplateSample, turnOnTemplate, type ReportTemplate } from "../report-schedules.api";

const RECOMMENDED: string[] = ["DAILY_BRIEF", "WEEKLY_REVIEW", "MONTHLY_REVIEW"];

/* Ready-made scheduled reports (AHM-294): turn one on in a click, or email yourself a sample first. One that needs a courier says so and stays off until one is connected. */
export function ReportTemplates({ storeId, canManage, onTurnedOn }: { storeId: string; canManage: boolean; onTurnedOn?: () => void }) {
  const [templates, setTemplates] = useState<ReportTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const load = useCallback(() => {
    setError(null);
    listReportTemplates(storeId).then((r) => setTemplates(r.templates)).catch((e: unknown) => { setTemplates(null); setError(e instanceof Error ? e.message : "Could not load the ready-made reports."); });
  }, [storeId]);
  useEffect(() => { load(); }, [load]);
  const act = async (key: string, kind: "on" | "sample") => {
    setBusy(key + kind); setNotice(null);
    try {
      if (kind === "on") { await turnOnTemplate(storeId, key); setNotice({ tone: "success", text: "Turned on. It is now in your scheduled reports." }); onTurnedOn?.(); }
      else { await sendTemplateSample(storeId, key); setNotice({ tone: "success", text: "A sample is on its way to your email." }); }
    } catch (e) { setNotice({ tone: "danger", text: scheduleErrorText(e) }); }
    finally { setBusy(null); }
  };
  return (
    <Card title="Ready-made reports">
      <div data-testid="report-templates" className="mx-stack">
        {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} data-testid="templates-notice" style={{ margin: 0 }}>{notice.text}</p> : null}
        {error ? <EmptyState title="Could not load the ready-made reports" description={error} action={<Button onClick={load}>Try again</Button>} />
          : !templates ? <LoadingState lines={2} compact />
          : (
            <ul className="mx-plain" aria-label="Ready-made reports">
              {[...templates].sort((a, b) => Number(RECOMMENDED.includes(b.key)) - Number(RECOMMENDED.includes(a.key)) || RECOMMENDED.indexOf(a.key) - RECOMMENDED.indexOf(b.key)).map((t) => (
                <li key={t.key} data-template={t.key} data-recommended={RECOMMENDED.includes(t.key)} className="mx-stack">
                  <strong>{t.title} {RECOMMENDED.includes(t.key) ? <Badge tone="success">Recommended</Badge> : null}</strong>
                  <span className="mx-note">{t.description}</span>
                  {!t.available && t.unavailableReason ? <span className="mx-note" data-testid={`template-reason-${t.key}`}>{t.unavailableReason}</span> : null}
                  {canManage ? (
                    <span style={{ display: "flex", gap: "var(--mx-space-2)", flexWrap: "wrap" }}>
                      <Button variant="primary" disabled={!t.available || busy !== null} onClick={() => act(t.key, "on")}>Turn on</Button>
                      <Button disabled={busy !== null} onClick={() => act(t.key, "sample")}>Email me a sample</Button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        {!canManage ? <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can turn these on.</p> : null}
      </div>
    </Card>
  );
}
