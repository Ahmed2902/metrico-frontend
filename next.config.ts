import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { apiBaseUrl } from "./src/shared/lib/api-url";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { proxyTimeout: 120_000 },
  async rewrites() {
    // Keep authenticated app requests on the document's origin. The destination
    // comes only from deployment configuration, never from a client parameter.
    return [{
      source: "/api/backend/v1/:path*",
      destination: `${apiBaseUrl()}/v1/:path*`,
    }];
  },
};
export default withSentryConfig(nextConfig, {
  silent: true,
  sourcemaps: { disable: true },
  telemetry: false,
});
