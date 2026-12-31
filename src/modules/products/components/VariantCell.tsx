"use client";

import { ProductImage } from "@/shared/design-system";
import { variantName } from "../inventory.model";

type Row = { product: { id: string; title: string; imageUrl?: string | null }; variant: { title: string | null; displayName: string | null; sku: string | null } };

/** A variant in a table: its product picture (a neutral placeholder when Shopify has none), the name as a button that opens the panel, and the SKU. */
export function VariantCell({ row, onOpen, testId }: { row: Row; onOpen: () => void; testId: string }) {
  return (
    <span className="mx-pcell">
      <ProductImage productId={row.product.id} title={row.product.title} src={row.product.imageUrl} size="sm" />
      <span className="mx-pcell-text">
        <button type="button" className="mx-link-button" onClick={onOpen} data-testid={testId}>{variantName(row as Parameters<typeof variantName>[0])}</button>
        {row.variant.sku ? <span className="mx-pcell-sub">SKU {row.variant.sku}</span> : null}
      </span>
    </span>
  );
}
