/* Display rules for backend cost responses. Unknown (null, INCOMPLETE) is never shown as 0 and a partial sum is never shown as the total. */

export type CostReading =
  | { kind: "known"; value: number }
  | { kind: "unknown" }
  | { kind: "incomplete"; knownSubtotal: number; known?: number; total?: number };

/** A server amount that is null is Unknown. `status` INCOMPLETE keeps the known part separate from the total. */
export function readCostAmount(input: { status?: string; total?: number | null; knownSubtotal?: number | null; coverage?: { known: number; total: number } | null } | number | null | undefined): CostReading {
  if (input === null || input === undefined) return { kind: "unknown" };
  if (typeof input === "number") return { kind: "known", value: input };
  if (input.status === "INCOMPLETE") return { kind: "incomplete", knownSubtotal: input.knownSubtotal ?? 0, known: input.coverage?.known, total: input.coverage?.total };
  if (typeof input.total === "number") return { kind: "known", value: input.total };
  return { kind: "unknown" };
}

export function describeCostReading(reading: CostReading, format: (n: number) => string): string {
  if (reading.kind === "known") return format(reading.value);
  if (reading.kind === "unknown") return "Unknown";
  const part = reading.known !== undefined && reading.total !== undefined ? ` (${reading.known} of ${reading.total} lines have a cost)` : "";
  return `Unknown. Known part: ${format(reading.knownSubtotal)}${part}`;
}
