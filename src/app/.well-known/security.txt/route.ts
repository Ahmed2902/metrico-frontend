import { getSiteUrl } from "@/modules/marketing-site/seo";

export const dynamic = "force-dynamic";

export function GET() {
  const base = getSiteUrl();
  const expires = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    `Contact: ${base}/contact`,
    `Policy: ${base}/responsible-disclosure`,
    `Canonical: ${base}/.well-known/security.txt`,
    `Expires: ${expires}`,
  ].join("\n");

  return new Response(`${body}\n`, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
}
