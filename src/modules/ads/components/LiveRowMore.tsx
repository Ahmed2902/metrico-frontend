"use client";

import { useEffect, useState } from "react";
import { LoadingState } from "@/shared/design-system";
import { ProOnly } from "@/modules/billing/components/ProOnly";
import { getAdsEntity, type AdsEntityItem } from "../ads-read.api";
import { AdEntityPanel } from "./AdEntityPanel";
import { chartScopeOf } from "./CampaignExplorer";
import { LiveAdsList } from "./LiveAdsData";
import { RoasDriversView } from "./RoasDriversCard";

/* What a campaign or an ad has beyond its own row, read when its panel opens: what moved its ROAS, its days, how far it is from break-even, where its visitors stop, and for a campaign the ad groups
   and ads in it. The page itself stays short. */
export function LiveRowMore({ storeId, kind, id, currency, from, to }: { storeId: string; kind: "campaigns" | "ads"; id: string; currency: string; from: string; to: string }) {
  const [state, setState] = useState<{ item: AdsEntityItem | null } | { error: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    setState(null);
    getAdsEntity(storeId, kind, id, { from, to })
      .then((item) => { if (!cancelled) setState({ item }); })
      .catch((e: unknown) => { if (!cancelled) setState({ error: e instanceof Error ? e.message : "Could not load what moved ROAS." }); });
    return () => { cancelled = true; };
  }, [storeId, kind, id, from, to]);
  const item = state && "item" in state ? state.item : null;
  return (
    <>
      <section aria-label="What moved ROAS" data-testid="row-roas-drivers" className="mx-stack">
        <h3 className="mx-section-title" style={{ margin: 0 }}>What moved ROAS</h3>
        {!state ? <LoadingState lines={2} compact /> : "error" in state ? <p className="mx-note" role="status" style={{ margin: 0 }}>{state.error}</p>
          : item?.roasDrivers ? <RoasDriversView result={item.roasDrivers} currency={currency} /> : <p className="mx-note" style={{ margin: 0 }}>There is nothing to compare in these periods.</p>}
      </section>
      {item ? <AdEntityPanel storeId={storeId} item={item} currency={currency} chart={chartScopeOf(item)} figures={false} /> : null}
      {item && kind === "campaigns" ? (
        <div className="mx-stack" data-testid="row-in-campaign">
          <LiveAdsList storeId={storeId} kind="groups" currency={currency} campaignId={id} compact title="Ad groups in this campaign" />
          <ProOnly what="The ads in a campaign"><LiveAdsList storeId={storeId} kind="ads" currency={currency} campaignId={id} compact title="Ads in this campaign" /></ProOnly>
        </div>
      ) : null}
    </>
  );
}
