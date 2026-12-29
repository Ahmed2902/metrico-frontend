"use client";
import { UnknownValue } from "@/shared/design-system";
import { activeAdChannels as marketingFeatures } from "@/shared/config/ad-channels";
import { isLaunchProviderVisible } from "../launch-advertising-policy";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { getBillingState } from "@/modules/billing/billing.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { storeApi } from "@/shared/lib/store-api";
import styles from "../acquisition.module.css";
type AcquisitionReport = {
  truncated: boolean;
  items: Array<{
    channel: string;
    provider: string | null;
    paid: boolean | null;
    touches: number;
    exactAdTouches: number;
    campaigns?: Array<{
      campaignId: string;
      adSetId: string | null;
      adId: string | null;
      touches: number;
    }>;
  }>;
};
export function AcquisitionPanel() {
  const { store } = useSession();
  const billing = useApiResource(store ? `billing:${store.id}` : null, () =>
    getBillingState(store!.id),
  );
  const report = useApiResource(
    store && billing.data?.accessActive ? `acquisition:${store.id}` : null,
    () =>
      storeApi<AcquisitionReport>(
        store!.id,
        "/attribution/acquisition",
      ),
  );
  const [channel, setChannel] = useState("");
  if (!store || !billing.data?.accessActive) return null;
  const visibleItems = (report.data?.items ?? []).filter(item => isLaunchProviderVisible(item.provider ?? item.channel.toUpperCase(), marketingFeatures));
  const channels = [
    ...new Set(visibleItems.map((item) => item.channel)),
  ];
  return (
    <section
      className={styles.panel}
      aria-label="Observed acquisition channels"
    >
      <div className={styles.heading}>
        <div>
          <h2>How visitors arrive</h2>
          <p>
            Observed touch history across paid, organic, email and referral
            visits in the last 30 days.
          </p>
        </div>
        <label>
          Channel
          <select
            value={channel}
            onChange={(event) => setChannel(event.target.value)}
          >
            <option value="">All channels</option>
            {channels.map((c) => (
              <option key={c} value={c}>
                {c.toLowerCase().replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </div>
      {report.error ? (
        <StatePanel
          tone="error"
          title="Acquisition evidence is unavailable"
          description={report.error}
          action={
            <button
              className="secondary-button"
              onClick={() => void report.reload()}
            >
              Try again
            </button>
          }
        />
      ) : null}
      {report.loading && !report.data ? (
        <p role="status">Loading acquisition channels…</p>
      ) : visibleItems.length === 0 ? (
        <p>
          Channels will appear after Metrico records permitted storefront visits.
        </p>
      ) : null}
      <div className={styles.tableScroll}>
        <table>
          <caption>Observed acquisition touches by channel and source</caption>
          <thead>
            <tr>
              <th scope="col">Channel</th>
              <th scope="col">Source</th>
              <th scope="col">Touches</th>
              <th scope="col">Exact ad evidence</th>
            </tr>
          </thead>
          <tbody>
            {visibleItems
              ?.filter((item) => !channel || item.channel === channel)
              .map((item) => (
                <tr key={`${item.channel}:${item.provider}:${item.paid}`}>
                  <td>
                    {item.channel.toLowerCase().replaceAll("_", " ")}
                    {item.channel === "OTHER" && item.paid ? " (paid)" : ""}
                  </td>
                  <td>
                    {item.provider?.toLowerCase() ??
                      (item.channel === "DIRECT" ? "Direct" : <UnknownValue />)}
                  </td>
                  <td>{item.touches}</td>
                  <td>
                    {item.exactAdTouches}
                    {item.campaigns?.length ? (
                      <details>
                        <summary>View exact ad evidence</summary>
                        <ul>
                          {item.campaigns.map((c) => (
                            <li key={`${c.campaignId}:${c.adSetId}:${c.adId}`}>
                              Campaign {c.campaignId}
                              {c.adSetId ? ` · Ad set ${c.adSetId}` : ""}
                              {c.adId ? ` · Ad ${c.adId}` : ""}: {c.touches}{" "}
                              touches
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        {report.data?.truncated
          ? "Showing the latest 10,000 observed touches. "
          : ""}
        Touches are visits in a journey, not unique customers or proof an ad
        caused a sale. Click evidence without a confirmed channel appears
        as other paid traffic.
      </p>
    </section>
  );
}
