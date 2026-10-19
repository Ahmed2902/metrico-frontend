"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { storeApi } from "@/shared/lib/store-api";
import { apiUrl } from "@/shared/lib/api-url";
import { errorMessage } from "@/shared/lib/error-message";
import "./make-meta-import.css";

type ImportStatus = {
  enabled: boolean;
  keyHint: string | null;
  lastCheckedAt: string | null;
  lastReceivedAt: string | null;
  totalRows: number;
  rows: Array<{
    accountId: string;
    accountName: string;
    date: string;
    currency: string;
    spend: string;
    impressions: string;
    clicks: string;
    observedAt: string;
    receivedAt: string;
  }>;
};
const root = "/automation/meta-insights";
const mapping = `{
  "version": 1,
  "level": "account",
  "account_id": "MAP: Account ID",
  "account_name": "MAP: Account Name",
  "account_currency": "MAP: Account Currency",
  "date_start": "MAP: Date Start",
  "date_stop": "MAP: Date Stop",
  "spend": "MAP: Spend",
  "impressions": "MAP: Impressions",
  "clicks": "MAP: Clicks",
  "observed_at": "MAP: formatDate(now; YYYY-MM-DDTHH:mm:ss.SSSZ; UTC)"
}`;

export function MakeMetaImportPanel() {
  const { store } = useSession();
  const [open, setOpen] = useState(false);
  const status = useStoreResource<ImportStatus>(open ? root : null);
  const [secret, setSecret] = useState<{
    storeId: string;
    token: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const token = secret?.storeId === store?.id ? secret?.token : null;
  const ingress = open ? apiUrl("/v1/automation/meta-insights") : "";

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied.");
    } catch {
      setError("Clipboard is unavailable. Select and copy the value manually.");
    }
  }
  async function mutate(action: "rotate" | "revoke" | "clear") {
    if (!store || !canManage || busy) return;
    if (
      action === "rotate" &&
      status.data?.enabled &&
      !window.confirm(
        "Replace the import key? Your existing workflow will stop until you update its Authorization header.",
      )
    )
      return;
    if (
      action === "clear" &&
      !window.confirm(
        "Delete imported Meta reports and revoke the import key? Shopify data is unaffected.",
      )
    )
      return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const storeId = store.id;
    try {
      if (action === "rotate") {
        const result = await storeApi<{ token: string }>(
          storeId,
          root + "/key",
          { method: "POST", body: "{}", cache: "no-store" },
        );
        setSecret({ storeId, token: result.token });
        setNotice(
          "New key created. Copy it now; Metrico will not display it again after you leave this page.",
        );
      } else {
        await storeApi(
          storeId,
          root + (action === "clear" ? "/reports" : "/key"),
          { method: "DELETE" },
        );
        setSecret(null);
        setNotice(
          action === "clear"
            ? "Imported reports deleted and key revoked."
            : "Import key revoked. Existing reports remain available.",
        );
      }
      await status.reload();
    } catch (e) {
      setError(
        errorMessage(e, "The import configuration could not be updated."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="commerce-panel commerce-import"
      aria-label="Optional Meta report import"
    >
      <div className="commerce-panel-heading">
        <div>
          <span className="commerce-eyebrow">
            Optional · external automation
          </span>
          <h2>Import Meta reports through Make</h2>
        </div>
        <button
          type="button"
          className="secondary-button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close import setup" : "Open import setup"}
        </button>
      </div>
      <p>
        Connect Meta inside your own Make account, then send account-level daily
        reports here. Your Shopify analyses work independently. This import only
        reads reports. Metrico does not send pixel or conversion events.
      </p>
      {open ? (
        <>
          <p>
            Receiver:{" "}
            {status.loading && !status.data
              ? "Checking…"
              : status.data?.enabled
                ? `Key active · ending ${status.data.keyHint}`
                : "Disabled"}
          </p>
          {status.error || error ? (
            <p role="alert">{error ?? status.error}</p>
          ) : null}
          {notice ? <p role="status">{notice}</p> : null}
          <div className="commerce-import-actions">
            {canManage ? (
              <>
                <button
                  type="button"
                  className="primary-button"
                  disabled={busy || status.loading}
                  onClick={() => void mutate("rotate")}
                >
                  {status.data?.enabled
                    ? "Replace import key"
                    : "Create import key"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy || !status.data?.enabled}
                  onClick={() => void mutate("revoke")}
                >
                  Revoke import key
                </button>
              </>
            ) : (
              <p>A store owner or admin can create or revoke the key.</p>
            )}
            <button
              type="button"
              className="secondary-button"
              disabled={busy || status.loading}
              onClick={() => void status.reload()}
            >
              Refresh import status
            </button>
          </div>
          {token ? (
            <div className="commerce-import-secret">
              <label htmlFor="make-import-key">
                Import key · shown only now
              </label>
              <input
                id="make-import-key"
                type="password"
                readOnly
                value={token}
                autoComplete="off"
              />
              <button
                type="button"
                className="secondary-button"
                onClick={() => void copy(token)}
              >
                Copy import key
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => void copy("Bearer " + token)}
              >
                Copy Authorization value
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setSecret(null)}
              >
                Hide key
              </button>
              <p>
                This key only permits report imports to this store. Never enter
                your Meta password or Meta access token here.
              </p>
            </div>
          ) : null}
          <details className="commerce-import-guide">
            <summary>Step-by-step Make instructions</summary>
            <ol className="commerce-import-steps">
              <li>
                <strong>Check this receiver first.</strong> In Make, add{" "}
                <strong>HTTP → Make a request</strong>. Use POST, URL below, API
                key authentication stored in Credentials (placement: Header;
                parameter: Authorization; key: Bearer YOUR_IMPORT_KEY), and JSON
                body <code>{"{}"}</code>. Run once. Expect{" "}
                <code>kind: connection_check</code> and{" "}
                <code>savedRows: 0</code>. This checks Make → Metrico only.
              </li>
              <li>
                <code className="commerce-import-url">{ingress}/check</code>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void copy(ingress + "/check")}
                >
                  Copy check URL
                </button>
              </li>
              <li>
                <strong>Connect Meta separately.</strong> Create another
                scenario with <strong>Facebook Insights → Get Insights</strong>.
                Create the standard Make connection; leave custom developer
                credentials off. Authorize the independent Facebook account and
                choose its ad account. A personal account without an accessible
                ad account cannot complete this reporting test.
              </li>
              <li>
                <strong>Use account-level daily data.</strong> Choose level{" "}
                <strong>Account</strong>, period <strong>Yesterday</strong>,
                time increment <strong>1 day</strong>, no breakdowns or filters.
                Request account ID, account name, account currency, date start,
                date stop, spend, impressions and clicks. Run once and inspect
                the actual output.
              </li>
              <li>
                <strong>Forward each output bundle.</strong> Add HTTP → Make a
                request after Get Insights. POST to the daily URL, use the same
                Authorization header, JSON body type and map the fields below
                from Get Insights. Set observed_at with{" "}
                <code>
                  {'formatDate(now; "YYYY-MM-DDTHH:mm:ss.SSSZ"; "UTC")'}
                </code>
                . Use the JSON data-structure editor so values are escaped
                correctly.
              </li>
              <li>
                <code className="commerce-import-url">{ingress}/daily</code>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void copy(ingress + "/daily")}
                >
                  Copy daily URL
                </button>
                <pre>{mapping}</pre>
              </li>
              <li>
                <strong>Verify here.</strong> Run once, then refresh this panel.
                Expect a saved account/day row. Re-running replaces that row
                with the newer snapshot; it never adds spend to the old value.
                No output from Meta means no report to import; do not invent a
                zero-spend row.
              </li>
            </ol>
          </details>
          <p>
            Receiver last checked:{" "}
            {status.data?.lastCheckedAt
              ? new Date(status.data.lastCheckedAt).toLocaleString()
              : "Never"}
            . Latest saved report:{" "}
            {status.data?.lastReceivedAt
              ? new Date(status.data.lastReceivedAt).toLocaleString()
              : "None"}
            .
          </p>
          <h3>Imported daily reports</h3>
          <p>
            External automation data · not independently verified by Metrico.
            Dates follow Meta’s reporting calendar; account timezone is not
            supplied. These figures are not combined with Shopify revenue or
            used to claim ROAS or profit.
          </p>
          {status.data?.rows.length ? (
            <div className="commerce-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Meta date</th>
                    <th>Account</th>
                    <th>Spend</th>
                    <th>Impressions</th>
                    <th>Clicks (all)</th>
                  </tr>
                </thead>
                <tbody>
                  {status.data.rows.map((r) => (
                    <tr key={r.accountId + ":" + r.date}>
                      <td>{r.date}</td>
                      <td>
                        {r.accountName}
                        <small> · {r.accountId}</small>
                      </td>
                      <td>
                        {r.currency} {r.spend}
                      </td>
                      <td>{r.impressions}</td>
                      <td>{r.clicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              No imported reports yet. A successful receiver check does not
              prove that Meta reporting connected.
            </p>
          )}
          {status.data ? (
            <p>
              Showing the latest {status.data.rows.length} of{" "}
              {status.data.totalRows} imported account/day rows.
            </p>
          ) : null}
          {canManage && Boolean(status.data?.totalRows) ? (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void mutate("clear")}
            >
              Delete imported reports and revoke key
            </button>
          ) : null}
          <p>
            Make has its own usage limits and connection requirements. For
            initial testing, keep both scenarios unscheduled and use Run once.
          </p>
        </>
      ) : null}
    </section>
  );
}
