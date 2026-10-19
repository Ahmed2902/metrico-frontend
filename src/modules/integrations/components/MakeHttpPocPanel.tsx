"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { storeApi } from "@/shared/lib/store-api";
import { errorMessage } from "@/shared/lib/error-message";
import styles from "../tracking-workspace.module.css";

type Account = "A" | "B";
type Status = {
  available: boolean;
  mode: "TWO_FIXED_META_TEST_CONNECTIONS";
  merchantOAuth: false;
  persistsData: false;
  accounts: Record<Account, { ready: boolean; accountId: string | null }>;
};

type Insight = {
  dateStart: string | null;
  accountId: string | null;
  campaignName: string | null;
  adName: string | null;
  accountCurrency: string | null;
  spend: string | null;
  impressions: string | null;
  clicks: string | null;
  ctr: string | null;
};

type Result = {
  mode: "TWO_FIXED_META_TEST_CONNECTIONS";
  selected: Account;
  accountId: string;
  verifiedWithRows: boolean;
  merchantOAuth: false;
  persistsData: false;
  fetchedAt: string;
  count: number;
  limitedTo: number;
  insights: Insight[];
  note: string;
};

const endpoint = "/automation/make-meta/http-poc";

export function MakeHttpPocPanel() {
  const { store } = useSession();
  const status = useStoreResource<Status>(store ? endpoint : null);
  const [selected, setSelected] = useState<Account>("A");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!store || !status.data?.available || (store.role !== "OWNER" && store.role !== "ADMIN")) {
    return null;
  }

  const account = status.data.accounts[selected];
  async function run() {
    if (!store || pending || !account?.ready) return;
    setPending(true);
    setResult(null);
    setError(null);
    try {
      const response = await storeApi<Result>(store.id, endpoint, {
        method: "POST",
        body: JSON.stringify({ account: selected }),
        cache: "no-store",
      });
      setResult(response);
    } catch (e) {
      setError(errorMessage(e, "Make did not return a verified report for this account."));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={styles.card} aria-label="Make HTTP account switching test">
      <div className={styles.cardHeader}>
        <div>
          <h2>Make A/B Meta account test</h2>
          <p>Development only · two independent Facebook reporting connections</p>
        </div>
      </div>
      <p>
        Choose A, then B, then A again. Metrico sends the selector to Make,
        which routes to the corresponding fixed Facebook connection.
        Each returned report must match the expected ad account or Metrico rejects it.
        This does not authorize new merchants, send CAPI events, or save reports.
      </p>
      <label>
        Select Meta test account
        <select value={selected} disabled={pending} onChange={(event) => {
          setSelected(event.target.value as Account);
          setError(null);
          setResult(null);
        }}>
          <option value="A">Account A — original connection</option>
          <option value="B">Account B — second Facebook login</option>
        </select>
      </label>
      <p>
        Expected Meta ad account: <strong>{account?.accountId ?? "Not configured"}</strong>
        {" · "}{account?.ready ? "Configured for this test store" : "Unavailable until backend configuration is set"}
      </p>
      <button type="button" className="secondary-button" disabled={pending || !account?.ready} onClick={() => void run()}>
        {pending ? "Fetching insights…" : `Fetch Account ${selected} insights`}
      </button>
      {error ? <p role="alert">{error}</p> : null}
      {result ? (
        <div role="status" aria-live="polite">
          <p>
            Selected <strong>{result.selected}</strong>, verified expected account
            {" "}<strong>{result.accountId}</strong>.
            Make returned {result.count} ad report{result.count === 1 ? "" : "s"}.
          </p>
          {!result.verifiedWithRows ? (
            <p>The selected branch responded, but no ad rows were returned.
              Account-level data isolation cannot be verified with an empty report.</p>
          ) : (
            <p>All returned report rows matched this account. Repeat with the other account to check separation.</p>
          )}
          {result.count > 0 ? (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th><th>Ad account</th><th>Campaign</th><th>Ad</th>
                    <th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th>
                  </tr>
                </thead>
                <tbody>
                  {result.insights.slice(0, 20).map((row, index) => (
                    <tr key={row.accountId + ":" + (row.adName ?? "") + ":" + index}>
                      <td>{row.dateStart ?? "—"}</td>
                      <td>{row.accountId ?? "—"}</td>
                      <td>{row.campaignName ?? "—"}</td>
                      <td>{row.adName ?? "—"}</td>
                      <td>{row.spend ?? "—"} {row.accountCurrency ?? ""}</td>
                      <td>{row.impressions ?? "—"}</td>
                      <td>{row.clicks ?? "—"}</td>
                      <td>{row.ctr ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {result.count > 20 ? <p>Showing 20 of {result.count} records.</p> : null}
            </div>
          ) : null}
          <p>{result.note}</p>
        </div>
      ) : null}
    </section>
  );
}
