type ShopifyAppBridge = { idToken(): Promise<string> };
declare global { interface Window { shopify?: ShopifyAppBridge } }
let initialization: Promise<ShopifyAppBridge> | null = null;
let identity = 'shopify:uninitialized';
export function getShopifySessionKey() { return identity; }
export function setShopifySessionKey(shop: string, userId: string) { identity = `shopify:${shop}:${userId}`; }
export function initializeShopifyApp(): Promise<ShopifyAppBridge> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Open Stride from Shopify Admin.'));
  if (window.shopify?.idToken) return Promise.resolve(window.shopify);
  if (initialization) return initialization;
  initialization = new Promise<ShopifyAppBridge>((resolve, reject) => {
    const apiKey = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY;
    if (!apiKey) { reject(new Error('Shopify app configuration is missing. Configure NEXT_PUBLIC_SHOPIFY_API_KEY.')); return; }
    let meta = document.querySelector<HTMLMetaElement>('meta[name="shopify-api-key"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'shopify-api-key'; document.head.append(meta); }
    meta.content = apiKey;
    const script = document.createElement('script');
    script.src = 'https://cdn.shopify.com/shopifycloud/app-bridge.js';
    script.async = true;
    const timer = window.setTimeout(() => { script.remove(); reject(new Error('Shopify could not initialize. Reopen Stride from Shopify Admin.')); }, 10_000);
    script.onload = () => { window.clearTimeout(timer); if (window.shopify?.idToken) resolve(window.shopify); else { script.remove(); reject(new Error('Open Stride from Shopify Admin.')); } };
    script.onerror = () => { window.clearTimeout(timer); script.remove(); reject(new Error('Shopify App Bridge could not load. Please retry.')); };
    document.head.append(script);
  }).catch((error) => { initialization = null; throw error; });
  return initialization;
}
export async function getShopifyIdToken() { return (await initializeShopifyApp()).idToken(); }
export function openShopifyPlan(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'admin.shopify.com' || parsed.username || parsed.password) throw new Error('Shopify returned an invalid plan-management URL.');
  window.open(parsed.toString(), '_top');
}
export async function openProviderAuthorization(begin: () => Promise<{ authorizationUrl: string }>) {
  const popup = window.open('about:blank', '_blank');
  if (!popup) throw new Error('Allow popups to connect this advertising provider.');
  try {
    popup.opener = null;
    const result = await begin();
    const url = new URL(result.authorizationUrl);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Provider authorization URL is invalid.');
    popup.location.replace(url.toString());
  } catch (error) { popup.close(); throw error; }
}
