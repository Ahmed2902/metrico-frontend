import { getShopifyIdToken, getShopifySessionKey } from '@/modules/shopify/shopify-app';
import { clearApiResourceCache } from './api-resource-cache';
import { ApiRequestError, sendRequest } from './api-core';
const inFlightGets = new Map<string, Promise<unknown>>();
export type ApiOptions = { retryOnUnauthorized?: boolean; invalidateResourceCache?: boolean };
export function clearApiClientReadState() { inFlightGets.clear(); clearApiResourceCache(); }
async function execute<T>(path: string, init: RequestInit, retry: boolean): Promise<T> {
  const token = await getShopifyIdToken();
  try { return await sendRequest<T>(path, init, token); }
  catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401 || !error.shopifySessionRetry || !retry) throw error;
    return sendRequest<T>(path, init, await getShopifyIdToken());
  }
}
export function api<T>(path: string, init: RequestInit = {}, options: ApiOptions = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const canCoalesce = method === 'GET' && init.body === undefined && init.signal === undefined;
  const request = () => execute<T>(path, init, options.retryOnUnauthorized !== false);
  if (!canCoalesce) return request().then(result => {
    if (options.invalidateResourceCache !== false && !['GET', 'HEAD', 'OPTIONS'].includes(method)) clearApiClientReadState();
    return result;
  });
  const key = `${getShopifySessionKey()}\n${path}`;
  const existing = inFlightGets.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const pending = request().finally(() => { if (inFlightGets.get(key) === pending) inFlightGets.delete(key); });
  inFlightGets.set(key, pending);
  return pending;
}
export { ApiRequestError } from './api-core';
