import { guides } from "@/modules/marketing-site/guides";
import { getSiteUrl } from "@/modules/marketing-site/seo";

function xml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function GET() {
  const base = getSiteUrl();
  const latest = [...guides].sort((a, b) => b.updated.localeCompare(a.updated))[0]?.updated ?? "2026-09-30";
  const items = guides
    .map((guide) => {
      const url = `${base}/guides/${guide.slug}`;
      return [
        "<item>",
        `<title>${xml(guide.title)}</title>`,
        `<link>${xml(url)}</link>`,
        `<guid isPermaLink=\"true\">${xml(url)}</guid>`,
        `<description>${xml(guide.description)}</description>`,
        `<category>${xml(guide.category)}</category>`,
        `<pubDate>${new Date(`${guide.published}T00:00:00Z`).toUTCString()}</pubDate>`,
        "</item>",
      ].join("");
    })
    .join("");

  const body = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Metrico Guides</title><link>${xml(base)}/guides</link><description>Shopify commerce and paid-media intelligence guides from Metrico.</description><language>en</language><lastBuildDate>${new Date(`${latest}T00:00:00Z`).toUTCString()}</lastBuildDate>${items}</channel></rss>`;

  return new Response(body, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
