"use client";

import { createContext, useContext } from "react";

/** Off where the changes on hand are not against the dates the page says it compares with. Every change chip, "Previous" value and previous layer inside is then left out. */
export const ComparisonShown = createContext(true);
export const useComparisonShown = () => useContext(ComparisonShown);
