"use client";

import { useState } from "react";
import { Card } from "@/shared/design-system";
import { ExportButtons } from "@/modules/exports/ExportButtons";
import { exportProducts } from "@/modules/exports/exports.api";

/* Every product matching the filters, as CSV or Excel. A missing value is written as Unknown, never 0. No customer data. */
export function LiveProductsExport({ storeId }: { storeId: string }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [vendor, setVendor] = useState("");
  return (
    <Card title="Export products" actions={<ExportButtons noun="products" base="products" run={(format) => exportProducts(storeId, { q: q.trim() || undefined, status: status || undefined, vendor: vendor.trim() || undefined }, format)} />}>
      <div className="mx-row" data-testid="products-export">
        <label className="mx-filter-field"><span>Search</span><input aria-label="Export search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, handle, vendor or SKU" /></label>
        <label className="mx-filter-field"><span>Status</span>
          <select aria-label="Export status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select>
        </label>
        <label className="mx-filter-field"><span>Vendor</span><input aria-label="Export vendor" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Exact vendor name" /></label>
        <p className="mx-note" style={{ margin: 0 }}>The file holds every matching product, not only what is on screen.</p>
      </div>
    </Card>
  );
}
