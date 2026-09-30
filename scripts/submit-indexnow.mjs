const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "").replace(/\/$/, "");
const key = process.env.INDEXNOW_KEY?.trim();

if (!siteUrl || !/^https:\/\//i.test(siteUrl)) {
  console.error("Set NEXT_PUBLIC_SITE_URL (or SITE_URL) to the production https URL before submitting to IndexNow.");
  process.exit(1);
}

if (!key) {
  console.error("Set INDEXNOW_KEY before submitting to IndexNow.");
  process.exit(1);
}

const requested = process.argv.slice(2);
const defaultPaths = ["/", "/features", "/integrations", "/use-cases", "/guides", "/glossary", "/compare"];
const urlList = (requested.length ? requested : defaultPaths).map((value) => {
  if (/^https?:\/\//i.test(value)) return value;
  return `${siteUrl}${value.startsWith("/") ? value : `/${value}`}`;
});

const host = new URL(siteUrl).host;
const keyLocation = `${siteUrl}/indexnow-key.txt`;
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key, keyLocation, urlList }),
});

if (!response.ok) {
  console.error(`IndexNow submission failed: ${response.status} ${await response.text()}`);
  process.exit(1);
}

console.log(`IndexNow accepted ${urlList.length} URL${urlList.length === 1 ? "" : "s"} for ${host}.`);
