import { redirect } from "next/navigation";
export default async function Page({ params, searchParams }: { params: Promise<{ campaignId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [entity, scope] = await Promise.all([params, searchParams]);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(scope)) if (typeof value === "string") query.set(key, value);
  query.set("source", "make");
  redirect(`/app/ads/campaigns/${encodeURIComponent(entity.campaignId)}?${query}`);
}
