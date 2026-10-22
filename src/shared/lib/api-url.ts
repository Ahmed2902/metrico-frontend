function resolveApiBaseUrl() {
  const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!configuredApiUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is required. Configure the deployed Metrico backend origin.");
  }

  let parsedApiUrl: URL;
  try {
    parsedApiUrl = new URL(configuredApiUrl);
  } catch {
    throw new Error("NEXT_PUBLIC_API_URL must be a valid absolute URL.");
  }

  const isGitHubActions = process.env.GITHUB_ACTIONS === "true";
  if (
    process.env.NODE_ENV === "production" &&
    !isGitHubActions &&
    ["localhost", "127.0.0.1", "::1"].includes(parsedApiUrl.hostname.toLowerCase())
  ) {
    throw new Error("NEXT_PUBLIC_API_URL must not point to localhost in production.");
  }

  return parsedApiUrl.toString().replace(/\/$/, "");
}

export function apiBaseUrl() {
  return resolveApiBaseUrl();
}

export function apiUrl(path: string) {
  const baseUrl = resolveApiBaseUrl();
  return `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function apiRequestUrl(path: string) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined" && normalized.startsWith("/v1/")) {
    return `/api/backend${normalized}`;
  }
  return apiUrl(path);
}

