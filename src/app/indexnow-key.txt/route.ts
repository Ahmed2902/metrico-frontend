export function GET() {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key) return new Response("IndexNow is not configured.\n", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });

  return new Response(`${key}\n`, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=300",
    },
  });
}
