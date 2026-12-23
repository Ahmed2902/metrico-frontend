"use client";

import type { ReactNode } from "react";
import { ProductImage } from "@/shared/design-system";
import { useProductImage } from "../ProductMediaProvider";

/** One advertised product: its picture and name, what its ads cost, and its days of cover. Without a picture address the page's image loader is asked for one. */
export function AdStockRow({ id, title, src, spend, cover, onOpen }: { id: string; title: string; src?: string | null; spend: string; cover: ReactNode; onOpen: (id: string) => void }) {
  const loaded = useProductImage(src ? null : id);
  return (
    <li data-product={id}>
      <span className="mx-pcell">
        <ProductImage productId={id} title={title} src={src ?? loaded} size="sm" />
        <span className="mx-pcell-text">
          <button type="button" className="mx-link-button" onClick={() => onOpen(id)}>{title}</button>
          <span className="mx-note">{spend}</span>
        </span>
      </span>
      <strong>{cover} <span className="mx-note">of cover</span></strong>
    </li>
  );
}
