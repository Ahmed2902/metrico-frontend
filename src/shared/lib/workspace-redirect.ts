import { redirect } from "next/navigation";
export type WorkspaceSearch = Promise<
  Record<string, string | string[] | undefined>
>;
export async function redirectWorkspace(
  path: string,
  searchParams?: WorkspaceSearch,
  extra: Record<string, string> = {},
) {
  const source = searchParams ? await searchParams : {};
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(source))
    if (typeof value === "string") query.set(key, value);
  // An old Products link carried its inner tab as `tab`; in Business that is `view`, and `tab` is the Business tab.
  if (path === "/app/business" && extra.tab === "products" && typeof source.tab === "string" && source.tab !== "products") query.set("view", source.tab);
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  redirect(`${path}${query.size ? `?${query}` : ""}`);
}
