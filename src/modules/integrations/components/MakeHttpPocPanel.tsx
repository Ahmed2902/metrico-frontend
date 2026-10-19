"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { storeApi } from "@/shared/lib/store-api";
import { errorMessage } from "@/shared/lib/error-message";
import styles from "../tracking-workspace.module.css";

type Status = {
  available: boolean;
  mode: "EXISTING_META_TEST_CONNECTION";
  merchantOAuth: false;
  persistsData: false;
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
  mode: "EXISTING_META_TEST_CONNECTION";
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
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!store || !status.data?.available || (store.role !== "OWNER" && store.role !== "ADMIN")) {
    return null;
  }

  async function run() {
    if (!store || pending) return;
    setPending(true);
    setResult(null);
    setError(null);
    try {
      const response = await storeApi<Result>(store.id, endpoint, {
        method: "POST",
        body: "{}",
        cache: "no-store",
      });
      setResult(response);
    } catch (e) {
      setError(errorMessage(e, "Make did not return a valid Insights response."));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={styles.card} aria-label="Make HTTP proof of concept">
      <div className={styles.cardHeader}>
        <div>
          <h2>Make HTTP connection test</h2>
          <p>Developer test · existing Meta test account only</p>
        </div>
      </div>
      <p>
        This tests Metrico backend → Make webhook → Meta Insights → Metrico.
        It does not log a merchant into Facebook, switch Meta accounts, send CAPI
        events, or save data to your dashboards.
      </p>
      <button type="button" className="secondary-button" disabled={pending} onClick={() => void run()}>
        {pending ? "Reading Meta insights…" : "Run HTTP Insights test"}
      </button>
      {error ? <p role="alert">{error}</p> : null}
      {result ? (
        <div role="status" aria-live="polite">
          <p>
            Make responded at {new Date(result.fetchedAt).toLocaleString()}.
            {" "}{result.count} ad-level report{result.count === 1 ? "" : "s"} returned.
          </p>
          {result.count === 0 ? (
            <p>Request completed, but this test account has no ad reports for yesterday. This alone does not prove an Ads account with data works.</p>
          ) : (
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
          )}
          <p>{result.note}</p>
        </div>
      ) : null}
    </section>
  );
}
