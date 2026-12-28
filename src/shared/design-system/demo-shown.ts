"use client";

import { createContext, useContext } from "react";

/** On while the page shows the demo store. The page header then carries the "Example data" label by itself. */
export const DemoShown = createContext(false);
export const useDemoShown = () => useContext(DemoShown);
