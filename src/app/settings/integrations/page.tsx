import { redirect } from "next/navigation";

export default async function LegacyIntegrationsCallbackPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(query)) {
    if (Array.isArray(rawValue)) {
      for (const value of rawValue) params.append(key, value);
    } else if (rawValue !== undefined) {
      params.set(key, rawValue);
    }
  }
  const suffix = params.toString();
  redirect(suffix ? `/app/integrations?${suffix}` : "/app/integrations");
}
