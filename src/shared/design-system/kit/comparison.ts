"use client";

import { createContext, useContext } from "react";

/** Off where the changes on hand are not against the dates the page says it compares with. Every change chip, "Previous" value and previous layer inside is then left out. */
export const ComparisonShown = createContext(true);
export const useComparisonShown = () => useContext(ComparisonShown);

/** What the changes inside are against, as it reads after "compared with". A page that can compare with last year says so here. */
export const ComparedTo = createContext("the previous period");
export const LAST_YEAR = "the same dates last year";
export const useComparedTo = () => useContext(ComparedTo);
/** The same words as a label: "Previous period", "Same dates last year". */
export const comparedLabel = (to: string) => { const words = to.replace(/^the /, ""); return words.charAt(0).toUpperCase() + words.slice(1); };
