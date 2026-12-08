"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, EmptyState } from "@/shared/design-system";
import { CreativeCardLive } from "@/modules/ads/components/LiveTopCreatives";
import { getTopCreatives, type TopCreativesResponse } from "@/modules/ads/creatives.api";

/** Home's "Top creatives this week" on real data: the same cards as the Ads screen, the best three. Advice only: nothing here changes an ad. */
export function LiveHomeCreatives({ storeId, currency, link }: { storeId: string; currency: string; link: (href: string) => string }) {
  const router = useRouter();
  const [data, setData] = useState<TopCreativesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null); setData(null);
    getTopCreatives(storeId, { weeksAgo: 0, limit: 3 }).then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load the top creatives."));
  }, [storeId]);
  useEffect(() => { load(); }, [load]);
  const openAds = link("/app/ads?tab=creatives");
  return (
    <Card money title="Top creatives this week" actions={<Link className="mx-card-link" href={openAds}>Open Ads</Link>}>
      {error ? <EmptyState title="Could not load the top creatives" description={error} action={<Button onClick={load}>Try again</Button>} />
        : !data ? <EmptyState title="Loading…" />
        : data.state === "NO_AD_ACCOUNT" ? <EmptyState title="No ad account connected" description="Connect Meta, TikTok or Google Ads to see your top creatives." action={<Link className="mx-card-link" href={link("/app/integrations")}>Open Connections</Link>} />
        : data.state === "BLOCKED" ? <EmptyState title="Top creatives are not available on your plan" description="Choose an ad channel in your plan to see them." action={<Link className="mx-card-link" href={link("/app/settings")}>Open Settings</Link>} />
        : data.state === "NO_RESULTS" || data.items.length === 0 ? <EmptyState title="No ads with a result this week" description="Ads that reported no purchases are left out." />
        : <ul className="mx-creative-grid" data-testid="home-creatives">{data.items.map((c) => <li key={c.adId}><CreativeCardLive c={c} currency={currency} onOpen={() => router.push(openAds)} /></li>)}</ul>}
    </Card>
  );
}
