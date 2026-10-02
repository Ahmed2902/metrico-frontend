import Script from "next/script";
export default function McpAuthorizationLayout({ children }: { children: React.ReactNode }) {
  return <>{process.env.NEXT_PUBLIC_SHOPIFY_API_KEY ? <Script id="stride-shopify-app-bridge" src="https://cdn.shopify.com/shopifycloud/app-bridge.js" strategy="beforeInteractive" /> : null}{children}</>;
}
