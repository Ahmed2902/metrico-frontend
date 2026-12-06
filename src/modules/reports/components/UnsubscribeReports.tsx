"use client";

import { useEffect, useState } from "react";
import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import { unsubscribeFromReports } from "../report-schedules.api";
import { UNSUBSCRIBE } from "../report-schedules.model";

/* The one-click unsubscribe from a report email. Opening the page does the unsubscribing (a POST, never a GET: mail scanners open links), once, with no
   sign-in. Repeating it is harmless, so a reload or a second open is fine. */
export function UnsubscribeReports({ token }: { token: string }) {
  const [state, setState] = useState<"working" | "done" | "invalid" | "failed">("working");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState("working");
    unsubscribeFromReports(token)
      .then((r) => { if (!cancelled) setState(r.unsubscribed ? "done" : "failed"); })
      .catch((e: unknown) => { if (!cancelled) setState((e as { status?: number })?.status === 404 ? "invalid" : "failed"); });
    return () => { cancelled = true; };
  }, [token, attempt]);

  return (
    <main className="mx-page" data-testid="unsubscribe" style={{ maxInlineSize: 560, marginInline: "auto", paddingBlock: "var(--mx-space-8, 64px)" }}>
      <p className="mx-note" style={{ margin: 0 }}>Metrico · scheduled reports</p>
      {state === "working" ? <p role="status" data-testid="unsubscribe-working">Unsubscribing…</p>
        : state === "done" ? <div role="status" className="mx-stack" data-testid="unsubscribe-done"><h1 style={{ margin: 0 }}>{UNSUBSCRIBE.done}</h1><p style={{ margin: 0 }}>{UNSUBSCRIBE.doneNote}</p></div>
        : state === "invalid" ? <div role="alert" className="mx-stack" data-testid="unsubscribe-invalid"><h1 style={{ margin: 0 }}>{UNSUBSCRIBE.failed}</h1><p style={{ margin: 0 }}>{UNSUBSCRIBE.failedNote}</p></div>
        : <div role="alert" className="mx-stack" data-testid="unsubscribe-failed"><h1 style={{ margin: 0 }}>We could not unsubscribe you</h1><p style={{ margin: 0 }}>Check your connection and try again. Nothing has changed yet.</p><div><button type="button" className="mx-button mx-button-secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</button></div></div>}
    </main>
  );
}
