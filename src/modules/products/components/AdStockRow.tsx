"use client";

import type { ReactNode } from "react";
import { ProductImage } from "@/shared/design-system";

/** One advertised product: its picture and name, what its ads cost, and its days of cover. */
export function AdStockRow({ id, title, src, spend, cover, onOpen }: { id: string; title: string; src?: string | null; spend: string; cover: ReactNode; onOpen: (id: string) => void }) {
  return (
    <li data-product={id}>
      <span className="mx-pcell">
        <ProductImage productId={id} title={title} src={src ?? undefined} size="sm" />
        <span className="mx-pcell-text">
          <button type="button" className="mx-link-button" onClick={() => onOpen(id)}>{title}</button>
          <span className="mx-note">{spend}</span>
        </span>
      </span>
      <strong>{cover} <span className="mx-note">of cover</span></strong>
    </li>
  );
}
