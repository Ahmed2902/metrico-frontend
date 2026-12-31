"use client";

import { createContext, useContext, useEffect } from "react";
import { demoProductPhoto } from "./demo-product-photo";
import { useDemoShown } from "./demo-shown";

/** The main Shopify picture of each product, asked for in batches by ProductMediaProvider. Not in the map yet: still being asked for. Null: the product has none. */
export const ProductMediaContext = createContext<{ images: ReadonlyMap<string, string | null>; request(id: string): void }>({ images: new Map(), request: () => {} });

export function useProductImage(id?: string | null) {
  const { images, request } = useContext(ProductMediaContext);
  useEffect(() => { if (id) request(id); }, [id, request]);
  return id ? images.get(id) : null;
}

/** The demo picture for the first of these names that is a demo product. Always null on real data, so a real store never shows a picture that is not its own. */
export function useDemoPhoto(...names: (string | null | undefined)[]): string | null {
  if (!useDemoShown()) return null;
  for (const name of names) { const photo = name ? demoProductPhoto(name) : null; if (photo) return photo; }
  return null;
}
