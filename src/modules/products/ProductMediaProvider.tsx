"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getProductMedia } from "./product-media.api";

const MediaContext = createContext<{
  images: ReadonlyMap<string, string | null>;
  request(id: string): void;
}>({ images: new Map(), request: () => {} });
const productIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** One store-scoped cache and bounded batch for all product identities on a page. */
export function ProductMediaProvider({
  storeId,
  children,
}: {
  storeId?: string;
  children: ReactNode;
}) {
  const [images, setImages] = useState<ReadonlyMap<string, string | null>>(
    () => new Map(),
  );
  const known = useRef(new Set<string>());
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const pendingIds = pending.current;
    const knownIds = known.current;
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      for (const id of pendingIds) knownIds.delete(id);
      pendingIds.clear();
    };
  }, []);
  const request = useCallback(
    (id: string) => {
      if (!storeId || !productIdPattern.test(id) || known.current.has(id))
        return;
      known.current.add(id);
      pending.current.add(id);
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        const ids = [...pending.current];
        pending.current.clear();
        // Each request stays within the API's product limit. Missing/deleted images use a fallback.
        for (let i = 0; i < ids.length; i += 100) {
          const batch = ids.slice(i, i + 100);
          void getProductMedia(storeId, batch)
            .then((result) => {
              if (!alive.current) return;
              setImages((previous) => {
                const next = new Map(previous);
                for (const id of batch) next.set(id, null);
                for (const item of result.items)
                  next.set(item.productId, item.imageUrl);
                return next;
              });
            })
            .catch(() => {
              /* Keep the stable thumbnail fallback; never break a report for an image. */
            });
        }
      }, 20);
    },
    [storeId],
  );
  return (
    <MediaContext.Provider value={{ images, request }}>
      {children}
    </MediaContext.Provider>
  );
}

export function useProductImage(id?: string | null) {
  const { images, request } = useContext(MediaContext);
  useEffect(() => {
    if (id) request(id);
  }, [id, request]);
  return id ? images.get(id) : null;
}
