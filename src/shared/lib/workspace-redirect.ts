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
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  redirect(`${path}${query.size ? `?${query}` : ""}`);
}
