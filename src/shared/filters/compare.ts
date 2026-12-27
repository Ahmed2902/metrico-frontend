import type { ComparePeriod } from "./shared-filters";

/* What the Compare filter means for a read and for its answer. Pure functions. */
type Dates = { from: string; to: string };

/** The server's reason for having nothing to compare with, among its data quality notes. */
export const comparisonNoteOf = (quality: { code: string; message: string }[] | null | undefined): string | null => quality?.find((q) => q.code === "COMPARISON_NOT_COVERED")?.message ?? null;
/** What to send with a read that can compare: nothing extra for the period before, so an older server answers as it did. */
export const compareQuery = (compare: ComparePeriod): { compare: boolean; compareWith?: "year" } => (compare === "none" ? { compare: false } : compare === "year" ? { compare: true, compareWith: "year" } : { compare: true });
export const comparesWith = (compare: ComparePeriod, wanted: Dates | null, answer: Dates | null | undefined): boolean => compare === "previous" || (compare === "year" && !!wanted && !!answer && wanted.from === answer.from && wanted.to === answer.to);
