"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { connectManualMetaCapi, connectManualMetaToken, type ManualMetaTokenResult } from "@/modules/advertising/advertising.api";
import { testTrackingDestination } from "@/modules/conversions/conversions.api";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import styles from "../tracking-workspace.module.css";

export function MetaManualConnectionPanel({
  storeId, disabled, blockedReason, reportingConnected, capiAllowed, onChange,
}: {
  storeId: string;
  disabled: boolean;
  blockedReason?: string | null;
  reportingConnected: boolean;
  capiAllowed: boolean;
  onChange(): Promise<unknown>;
}) {
  const id = useId();
  const [busy, setBusy] = useState<"ads" | "capi" | "test" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState<ManualMetaTokenResult | null>(null);
  const [capiTest, setCapiTest] = useState<{ destinationId: string; testEventCode: string } | null>(null);
  const unavailable = disabled || Boolean(blockedReason) || busy !== null;
  const capiUnavailable = unavailable || !capiAllowed;

  async function saveReporting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (unavailable) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy("ads"); setError(null); setNotice(null); setReporting(null);
    try {
      const result = await connectManualMetaToken(storeId, {
        appId: String(fields.get("appId") ?? "").trim(),
        appSecret: String(fields.get("appSecret") ?? "").trim(),
        accessToken: String(fields.get("accessToken") ?? "").trim(),
      });
      form.reset();
      setReporting(result); setCapiTest(null);
      setNotice("Reporting token verified and saved. Choose and save the ad account above, then refresh campaign reports. Previous pixel selections were disconnected.");
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The reporting token could not be connected.");
    } finally {
      form.reset(); setBusy(null);
    }
  }

  async function saveCapi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (capiUnavailable) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const testEventCode = String(fields.get("testEventCode") ?? "").trim();
    setBusy("capi"); setError(null); setNotice(null); setCapiTest(null);
    try {
      const destination = await connectManualMetaCapi(storeId, {
        datasetId: String(fields.get("datasetId") ?? "").trim(),
        accessToken: String(fields.get("accessToken") ?? "").trim(), testEventCode,
      });
      form.reset();
      setCapiTest({ destinationId: destination.id, testEventCode });
      setNotice("Dataset saved in preview mode. Send a test event below to check whether Meta accepts this token. This does not connect campaign reports.");
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The CAPI destination could not be saved.");
    } finally {
      form.reset(); setBusy(null);
    }
  }

  async function sendTest() {
    if (!capiTest || capiUnavailable) return;
    setBusy("test"); setError(null); setNotice(null);
    try {
      const result = await testTrackingDestination(storeId, capiTest.destinationId, capiTest.testEventCode);
      setNotice(`Meta accepted the test event. Open Events Manager → Test events for this dataset and find ${result.testId}. Live event delivery has not been verified.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Meta did not accept the test event.");
    } finally { setBusy(null); }
  }

  return (
    <details className={styles.disclosure} onToggle={event => {
      if (!event.currentTarget.open) event.currentTarget.querySelectorAll("form").forEach(form => form.reset());
    }}>
      <summary>Manual token testing</summary>
      <div className={styles.disclosureBody}>
      <p className={styles.muted}>Use credentials from an app and assets you control. Meta still decides which requests are allowed. A successful test does not establish approval for public use.</p>
      {blockedReason ? <p className={styles.notice}>{blockedReason}</p> : null}
      {error ? <StatePanel tone="error" title="Manual Meta setup needs attention." description={error} /> : null}
      {notice ? <p className={styles.notice} role="status">{notice}</p> : null}

      <form onSubmit={saveReporting} className={styles.fields} aria-label="Manual Meta reporting connection" autoComplete="off">
        <h3>Ads reporting token</h3>
        <p className={styles.muted}>Requires ads_read and access to an ad account. Use the app ID and secret belonging to the app that issued this token. Optional features need their own permissions.</p>
        {reportingConnected ? <p className={styles.notice}>Saving replaces reporting credentials, resets ad account and catalog selection, and disconnects previous Meta pixels. Historical reports remain.</p> : null}
        <fieldset disabled={unavailable} className={styles.fields}>
          <legend>Reporting credentials</legend>
          <label className={styles.field} htmlFor={`${id}-app-id`}><span>Meta app ID</span><input id={`${id}-app-id`} name="appId" required inputMode="numeric" pattern="[0-9]+" maxLength={64} /></label>
          <label className={styles.field} htmlFor={`${id}-app-secret`}><span>Meta app secret</span><input id={`${id}-app-secret`} name="appSecret" type="password" required pattern="[a-fA-F0-9]{32}" maxLength={32} autoComplete="off" /></label>
          <label className={styles.field} htmlFor={`${id}-ads-token`}><span>Meta reporting access token</span><input id={`${id}-ads-token`} name="accessToken" type="password" required minLength={8} maxLength={4096} autoComplete="off" spellCheck={false} /></label>
          <button className="secondary-button" type="submit">{busy === "ads" ? "Verifying token…" : reportingConnected ? "Verify and replace reporting token" : "Verify and save reporting token"}</button>
        </fieldset>
      </form>
      {reporting ? <div className={styles.fields} aria-label="Reporting token result">
        <p><strong>{reporting.accessibleAdAccounts} accessible ad account{reporting.accessibleAdAccounts === 1 ? "" : "s"}</strong></p>
        <p className={styles.muted}>Verified permissions: {reporting.scopes.join(", ")}. {reporting.tokenExpiresAt ? `Expires ${new Date(reporting.tokenExpiresAt).toLocaleString()}.` : "Meta returned no fixed expiration; the token can still be revoked."}</p>
      </div> : null}

      <form onSubmit={saveCapi} className={styles.fields} aria-label="Manual Meta CAPI connection" autoComplete="off">
        <h3>Server events token</h3>
        {!capiAllowed ? <p className={styles.notice}>Server events require an active plan that includes Meta. <Link href="/app/billing">Review plan</Link></p> : null}
        <p className={styles.muted}>Use the dataset ID and Conversions API token from Events Manager. Reporting access is not required for this test. Saving starts this destination in preview mode.</p>
        <fieldset disabled={capiUnavailable} className={styles.fields}>
          <legend>CAPI test credentials</legend>
          <label className={styles.field} htmlFor={`${id}-dataset`}><span>Meta dataset or pixel ID</span><input id={`${id}-dataset`} name="datasetId" required inputMode="numeric" pattern="[0-9]+" maxLength={64} /></label>
          <label className={styles.field} htmlFor={`${id}-capi-token`}><span>Meta CAPI access token</span><input id={`${id}-capi-token`} name="accessToken" type="password" required minLength={8} maxLength={4096} autoComplete="off" spellCheck={false} /></label>
          <div className={styles.field}><label htmlFor={`${id}-test-code`}>Meta test event code</label><input id={`${id}-test-code`} name="testEventCode" required pattern="[A-Za-z0-9_-]+" maxLength={255} aria-describedby={`${id}-test-code-help`} /><small id={`${id}-test-code-help`}>Copy it from this dataset’s Test events tab in Meta Events Manager.</small></div>
          <button className="secondary-button" type="submit">{busy === "capi" ? "Saving preview…" : "Save CAPI token in preview"}</button>
        </fieldset>
      </form>
      {capiTest ? <div className={styles.actions}>
        <button className="primary-button" type="button" disabled={capiUnavailable} onClick={() => void sendTest()}>{busy === "test" ? "Sending test…" : "Send Meta test event"}</button>
        <Link href="/app/events" className="text-action">Review event settings</Link>
      </div> : null}
      <p className={styles.muted}>Credentials are encrypted on the server and cleared from these fields after submission. They are not saved in browser storage.</p>
      </div>
    </details>
  );
}
