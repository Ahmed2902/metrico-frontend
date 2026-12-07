import type { AiConnection } from "./ai-connections.api";

/* Words for AI connections. Pure functions. A missing date or name is Unknown, never a guess. */

export const START_PROMPT = "Use metrico_start_here, then tell me how the store is doing";
export const FIRST_CALL = "metrico_start_here";
export const LAST_ACTIVE_HELP = "Last active is the last sign-in or renewal. It is not the time of the last question.";
export const SCOPE_NOTE = { STORE: "You are an owner or admin, so you see everyone's connections for this store and can revoke any of them.", OWN: "You see only your own connections. An owner or admin can see and revoke everyone's." } as const;
export const READ_ONLY_NOTE = "Every client gets read-only access. Metrico never changes your ads, store or couriers.";

export const SCOPE_LABEL: Record<string, string> = { "mcp:read": "Read-only" };
export const scopeText = (scopes: string[]) => (scopes.length ? scopes.map((s) => SCOPE_LABEL[s] ?? s).join(", ") : "Unknown");

export function personText(c: Pick<AiConnection, "isYou" | "user">): string {
  const who = c.user.name ? (c.user.email ? `${c.user.name} (${c.user.email})` : c.user.name) : (c.user.email ?? "Unknown person");
  return c.isYou ? `${who} · you` : who;
}

export const LANGUAGE_LABEL: Record<string, string> = { bash: "Terminal", json: "JSON", toml: "TOML" };
export const languageLabel = (l: string) => LANGUAGE_LABEL[l] ?? l;

export const revokeConfirm = (c: Pick<AiConnection, "clientName" | "isYou" | "user">) =>
  `Revoke ${c.clientName}${c.isYou ? "" : ` for ${c.user.name ?? c.user.email ?? "this person"}`}? It can never renew its access and must be connected again from the AI client.`;
export const revokedText = (minutes: number, note: string | null | undefined) => `Revoked. ${note ?? `Access it already holds stops within ${minutes} minutes.`}`;
export const GONE_TEXT = "That connection was already gone. The list is refreshed.";
