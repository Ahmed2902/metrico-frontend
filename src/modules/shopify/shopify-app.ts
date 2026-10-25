type ShopifyAppBridge = { idToken(): Promise<string> };
declare global {
  interface Window {
    shopify?: ShopifyAppBridge;
  }
}
let initialization: Promise<ShopifyAppBridge> | null = null;
let identity = "shopify:uninitialized";
let tokenRequest: Promise<string> | null = null;
export function getShopifySessionKey() {
  return identity;
}
export function setShopifySessionKey(shop: string, userId: string) {
  identity = `shopify:${shop}:${userId}`;
}
export function initializeShopifyApp(): Promise<ShopifyAppBridge> {
  if (typeof window === "undefined")
    return Promise.reject(new Error("Open Metrico from Shopify Admin."));
  if (window.shopify?.idToken) return Promise.resolve(window.shopify);
  if (initialization) return initialization;
  initialization = new Promise<ShopifyAppBridge>((resolve, reject) => {
    const apiKey = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY;
    if (!apiKey) {
      reject(
        new Error(
          "Shopify app configuration is missing. Configure NEXT_PUBLIC_SHOPIFY_API_KEY.",
        ),
      );
      return;
    }
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="shopify-api-key"]',
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "shopify-api-key";
      document.head.append(meta);
    }
    meta.content = apiKey;
    // The document route delivers the CDN script first. Wait for the initialized bridge
    // rather than injecting a second script after hydration.
    const startedAt = Date.now();
    const check = () => {
      if (window.shopify?.idToken) {
        resolve(window.shopify);
        return;
      }
      if (Date.now() - startedAt >= 10_000) {
        reject(
          new Error(
            "Shopify could not initialize. Reopen Metrico from Shopify Admin.",
          ),
        );
        return;
      }
      window.setTimeout(check, 50);
    };
    check();
  }).catch((error) => {
    initialization = null;
    throw error;
  });
  return initialization;
}
/** Share only pending acquisition; each later request still asks Shopify for a fresh token. */
export function getShopifyIdToken(): Promise<string> {
  if (tokenRequest) return tokenRequest;
  const pending = acquireShopifyIdToken().finally(() => {
    if (tokenRequest === pending) tokenRequest = null;
  });
  tokenRequest = pending;
  return pending;
}

async function acquireShopifyIdToken(): Promise<string> {
  const bridge = await initializeShopifyApp();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const token = await boundedIdToken(bridge);
      if (typeof token !== "string" || !token.trim())
        throw new Error("idToken unavailable");
      return token;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/idToken unavailable/i.test(message) && attempt < 2) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, 250 * (attempt + 1)),
        );
        continue;
      }
      if (/idToken unavailable|Shopify session timed out/i.test(message)) {
        throw new Error(
          "Your Shopify session could not be refreshed. Reopen Metrico from Shopify Admin, then retry.",
        );
      }
      throw error;
    }
  }
  throw new Error("Reopen Metrico from Shopify Admin, then retry.");
}

function boundedIdToken(bridge: ShopifyAppBridge): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(
      () => reject(new Error("Shopify session timed out")),
      10_000,
    );
    Promise.resolve()
      .then(() => bridge.idToken())
      .then(resolve, reject)
      .finally(() => window.clearTimeout(timer));
  });
}
export function openShopifyPlan(url: string) {
  const parsed = new URL(url);
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "admin.shopify.com" ||
    parsed.username ||
    parsed.password
  )
    throw new Error("Shopify returned an invalid plan-management URL.");
  window.open(parsed.toString(), "_top");
}
export async function openProviderAuthorization(
  begin: () => Promise<{ authorizationUrl: string }>,
) {
  const popup = window.open("about:blank", "_blank");
  if (!popup)
    throw new Error("Allow popups to connect this advertising provider.");
  try {
    popup.opener = null;
    const result = await begin();
    const url = new URL(result.authorizationUrl);
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("Provider authorization URL is invalid.");
    popup.location.replace(url.toString());
  } catch (error) {
    popup.close();
    throw error;
  }
}
