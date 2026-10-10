// Shared by the site and the production publication check.
export function parseShopifyListing(value) {
  try {
    const url = new URL(value ?? "");
    const slug = url.pathname.replace(/\/$/, "");
    const reserved = ["search", "categories", "collections", "partners", "stories", "about"];
    if (
      url.protocol !== "https:" || url.hostname !== "apps.shopify.com" ||
      url.port || url.username || url.password ||
      !/^\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      reserved.includes(slug.slice(1))
    ) return null;
    return url.toString();
  } catch {
    return null;
  }
}
