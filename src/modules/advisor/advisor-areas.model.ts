/** The findings listed, by area: how many, and what those with a known amount add up to. An area where none is known has no amount, never 0. */
export function advisorAreas(findings: { area: string; amount: number | null }[]): { label: string; count: number; amount: number | null }[] {
  const map = new Map<string, { label: string; count: number; amount: number | null }>();
  for (const f of findings) {
    const a = map.get(f.area) ?? { label: f.area, count: 0, amount: null };
    a.count += 1;
    if (f.amount !== null) a.amount = (a.amount ?? 0) + f.amount;
    map.set(f.area, a);
  }
  return [...map.values()];
}
