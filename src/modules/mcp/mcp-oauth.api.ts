import { api } from '@/shared/lib/api';
import { sendRequest } from '@/shared/lib/api-core';
export type McpAuthorizationRequest = {
  id: string; client: { id: string; name: string }; redirectUri: string;
  scopes: string[]; expiresAt: string;
  returnViaAuthorizationWindow?: boolean;
  stores: Array<{ id: string; name: string; myshopifyDomain: string; role: string }>;
};
export const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function getMcpAuthorizationRequest(id: string) {
  return api<McpAuthorizationRequest>(`/v1/mcp/oauth/authorization-requests/${encodeURIComponent(id)}`);
}
export function decideMcpAuthorization(id: string, storeId: string, approve: boolean) {
  return api<{ redirectUrl: string }>(`/v1/mcp/oauth/authorization-requests/${encodeURIComponent(id)}/${approve ? 'approve' : 'deny'}`, {
    method: 'POST', body: JSON.stringify(approve ? { storeId } : {}),
  });
}

export type McpAuthorizationResult =
  | { status: 'PENDING' }
  | { status: 'COMPLETE'; redirectUrl: string; redirectUri: string };

export function getMcpAuthorizationResult(id: string, returnToken: string, signal: AbortSignal) {
  // This capability belongs to the original OAuth window. No Shopify session,
  // merchant login, cookies or browser storage are needed on the handoff page.
  return sendRequest<McpAuthorizationResult>(`/oauth/authorization-requests/${encodeURIComponent(id)}/result`, {
    method: 'POST', body: JSON.stringify({ returnToken }), signal,
    cache: 'no-store', referrerPolicy: 'no-referrer',
  });
}
// Match the server-validated registered callback; only OAuth result parameters may change.
export function validatedMcpReturnUrl(value: string, registered: string) {
  const result = new URL(value); const expected = new URL(registered);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(result.hostname);
  if ((result.protocol !== 'https:' && !(result.protocol === 'http:' && loopback)) ||
      result.username || result.password || result.origin !== expected.origin || result.pathname !== expected.pathname || result.hash !== expected.hash) {
    throw new Error('The client callback could not be verified. Restart authorization in your AI client.');
  }
  const resultKeys = new Set(['code', 'state', 'iss', 'error', 'error_description']);
  for (const [key, value] of expected.searchParams) {
    if (!resultKeys.has(key) && result.searchParams.getAll(key).join('\n') !== expected.searchParams.getAll(key).join('\n')) throw new Error(`Client callback changed: ${key}`);
    void value;
  }
  for (const key of result.searchParams.keys()) {
    if (!resultKeys.has(key) && !expected.searchParams.has(key)) throw new Error('Client callback changed.');
  }
  return result.toString();
}
