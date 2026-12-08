import { api } from "@/shared/lib/api";

/* The store's real products, for choosing what a cost applies to: GET /v1/stores/:storeId/integrations/shopify/products and /products/:id.
   Ids are the store's own (uuid), the same ones the cost endpoints take. */

export type ProductChoice = { id: string; title: string; variantCount: number; status?: string };
export type VariantChoice = { id: string; title: string; displayName?: string | null; sku?: string | null };

const base = (storeId: string) => `/v1/stores/${storeId}/integrations/shopify`;

export async function searchProducts(storeId: string, q: string, limit = 50): Promise<ProductChoice[]> {
  const p = new URLSearchParams({ limit: String(limit), page: "1" });
  if (q.trim()) p.set("q", q.trim());
  const res = await api<{ items: ProductChoice[] }>(`${base(storeId)}/products?${p.toString()}`);
  return res.items;
}

export async function getProductVariants(storeId: string, productId: string): Promise<{ id: string; title: string; variants: VariantChoice[] }> {
  const res = await api<{ id: string; title: string; variants: VariantChoice[] }>(`${base(storeId)}/products/${encodeURIComponent(productId)}`);
  return { id: res.id, title: res.title, variants: res.variants ?? [] };
}

/** "Variant title", or the product title when a product has one default variant. */
export const variantLabel = (v: VariantChoice) => (v.displayName || v.title || v.sku || "Variant").replace(/^Default Title$/i, "Default");
