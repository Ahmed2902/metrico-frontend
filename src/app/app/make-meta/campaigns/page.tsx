import { redirect } from "next/navigation";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === "string") query.set(key, value);
  const target = new URL("/app/ads/campaigns?source=make", "https://metrico.live");
  for (const [key, value] of target.searchParams) query.set(key, value);
  redirect(`${target.pathname}${query.size ? `?${query}` : ""}`);
}
