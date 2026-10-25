import type { InventoryAnalyticsList } from "@/modules/analytics/analytics.types";
import type { InventoryPlanningSettings } from "@/modules/intelligence/intelligence.types";

export type InventoryRow = InventoryAnalyticsList["items"][number];
export type StockState =
  "soldout" | "risk" | "healthy" | "overstocked" | "idle" | "untracked";
export const stockLabels: Record<StockState, string> = {
  soldout: "Sold out",
  risk: "Stockout risk",
  healthy: "Healthy",
  overstocked: "Overstocked",
  idle: "No recent sales",
  untracked: "Untracked",
};
export const stockStates: StockState[] = [
  "soldout",
  "risk",
  "healthy",
  "overstocked",
  "idle",
];

export function stockProjection(
  row: InventoryRow,
  settings: InventoryPlanningSettings | null,
  locationId = "",
) {
  const level = locationId
    ? row.locations.find((item) => item.location.id === locationId)
    : row;
  if (!level) return null;
  const velocity = Number.isFinite(row.unitsPerDay) ? row.unitsPerDay : null;
  // Sales are store-wide; never assign them to a particular warehouse.
  const cover =
    !locationId && row.daysCover != null && Number.isFinite(row.daysCover)
      ? Math.max(0, row.daysCover)
      : null;
  const lead = settings?.inventoryRestockLeadTimeDays ?? null;
  const low = settings?.inventoryLowStockThreshold ?? 0;
  let state: StockState = "untracked";
  if (row.tracked) {
    state =
      level.available <= 0
        ? "soldout"
        : level.available <= low ||
            (cover != null && lead != null && cover <= lead)
          ? "risk"
          : velocity === 0 && !locationId
            ? "idle"
            : cover != null && cover > 90
              ? "overstocked"
              : "healthy";
  }
  const planned =
    row.tracked &&
    !locationId &&
    lead != null &&
    velocity != null &&
    velocity > 0 &&
    cover != null;
  return {
    ...row,
    available: level.available,
    incoming: level.incoming,
    state,
    velocity: locationId ? null : velocity,
    cover: row.tracked ? cover : null,
    reorderQuantity: planned
      ? Math.max(
          0,
          Math.ceil(
            velocity * Math.max(30, lead!) - level.available - level.incoming,
          ),
        )
      : null,
    reorderIn: planned ? Math.max(0, Math.floor(cover! - lead!)) : null,
  };
}
export type StockRow = NonNullable<ReturnType<typeof stockProjection>>;

/** Load every page before computing catalog counts, filters or a CSV. */
export async function inventoryReport(
  load: (page: number) => Promise<InventoryAnalyticsList>,
) {
  const first = await load(1);
  const pages = first.pagination.totalPages;
  if (!Number.isInteger(pages) || pages < 0 || pages > 400)
    throw new Error("Inventory could not be loaded. Please contact support.");
  const items = [...first.items];
  for (let page = 2; page <= pages; page += 4) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(4, pages - page + 1) }, (_, i) =>
        load(page + i),
      ),
    );
    items.push(...batch.flatMap((result) => result.items));
  }
  const unique = [
    ...new Map(items.map((row) => [row.inventoryItemId, row])).values(),
  ];
  if (unique.length !== first.pagination.total)
    throw new Error(
      "Inventory changed while loading. Refresh stock to load the complete list.",
    );
  return { ...first, items: unique };
}

export function inventoryCsv(rows: StockRow[]) {
  const cell = (value: unknown) => {
    let text = value == null ? "" : String(value);
    if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [
    [
      "Product",
      "Variant",
      "SKU",
      "Status",
      "Stock",
      "Available",
      "Incoming",
      "Stockout in (days)",
      "Reorder suggestion (units)",
      "Reorder in (days)",
      "Sales velocity (units/day)",
    ],
    ...rows.map((row) => [
      row.product.title,
      row.variant.title,
      row.variant.sku,
      row.product.status,
      stockLabels[row.state],
      row.tracked ? row.available : null,
      row.tracked ? row.incoming : null,
      row.cover,
      row.reorderQuantity,
      row.reorderIn,
      row.velocity,
    ]),
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}
