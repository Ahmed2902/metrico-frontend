export type DonutItem = { key: string; label: string; value: number; /** The share the API sent, in percent. Shown as given. */ share: number | null; display: string; /** A fixed colour, for parts that have their own (an ad platform). */ color?: string };

/** Parts of a whole, at most six slices: the biggest five and the rest grouped as Other. A group's value and share are the sums of the slices it holds. */
export function groupSlices(items: DonutItem[], maxSlices = 6, /** Keeps the given order, for parts that have one of their own (high, medium, low). */ keepOrder = false): DonutItem[] {
  if (keepOrder && items.length <= maxSlices) return items;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  if (sorted.length <= maxSlices) return sorted;
  const keep = sorted.slice(0, maxSlices - 1);
  const rest = sorted.slice(maxSlices - 1);
  const value = rest.reduce((s, i) => s + i.value, 0);
  const share = rest.every((i) => i.share !== null) ? rest.reduce((s, i) => s + (i.share as number), 0) : null;
  return [...keep, { key: "other", label: "Other", value, share, display: rest.every((i) => i.display === rest[0]!.display) ? rest[0]!.display : "" }];
}
