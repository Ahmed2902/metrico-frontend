export type QueryValue = string | number | boolean | null | undefined;

export function queryParams(values: Record<string, QueryValue>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  return params;
}

export function withQuery(path: string, values: Record<string, QueryValue>) {
  const search = queryParams(values).toString();
  return search ? `${path}?${search}` : path;
}
