/* Pictures of the demo store's products, by name: its products have none of their own. The files are in public/demo/products. */
const PHOTOS = new Set(["silk-tie", "canvas-tote", "denim-jacket", "linen-shirt", "slim-fit-shirt", "rain-coat", "gift-box", "desk-lamp", "travel-bottle", "clearance-mug", "spare-bulbs"]);

/** The picture for a demo product or for an ad named after one ("Gift box", "Demo · Gift box" and "Demo · Gift box · Customer review" are the same one), or null. */
export function demoProductPhoto(title: string): string | null {
  const name = title.replace(/^Demo\s*·\s*/i, "").split("·")[0]!.trim().toLowerCase().replace(/\s+/g, "-");
  return PHOTOS.has(name) ? `/demo/products/${name}.webp` : null;
}
