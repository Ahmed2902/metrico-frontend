"use client";

import { useCallback, useEffect, useState } from "react";
import { can } from "@/modules/team/roles";
import { getSetup, skipSetupStep, unskipSetupStep, type SetupResponse } from "./setup-status.api";
import { NOT_SKIPPABLE, SKIP_FORBIDDEN, setupView } from "./setup-status.model";
import { SetupChecklistView } from "./SetupChecklist";

/* The real first-run checklist: each step is computed from the store's own data. A step that cannot be judged yet says why (never 0, never done). Hidden once the
   server says setup is complete. A failed read shows nothing here: Home itself must still load. */
export function LiveSetupChecklist({ storeId, role }: { storeId: string; role: string | null | undefined }) {
  const [data, setData] = useState<SetupResponse | null>(null);
  const [notice, setNotice] = useState<{ tone: "danger" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const canChange = can(role, "editSettings");

  const load = useCallback(() => { getSetup(storeId).then(setData).catch(() => setData(null)); }, [storeId]);
  useEffect(() => { load(); }, [load]);

  const act = async (run: () => Promise<SetupResponse>) => {
    setBusy(true); setNotice(null);
    try { setData(await run()); }
    catch (e) {
      const x = e as { status?: number; code?: string; message?: string };
      setNotice({ tone: "danger", text: x.status === 403 ? SKIP_FORBIDDEN : x.code === "SETUP_STEP_NOT_SKIPPABLE" ? NOT_SKIPPABLE : x.message || "Could not change this step." });
    } finally { setBusy(false); }
  };

  if (!data || data.complete) return null;
  const view = setupView(data, canChange);
  return <SetupChecklistView steps={view.steps} busy={busy} notice={notice} onSkip={(id) => void act(() => skipSetupStep(storeId, id))} onUndo={(id) => void act(() => unskipSetupStep(storeId, id))} />;
}
