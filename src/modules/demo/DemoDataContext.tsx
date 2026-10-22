"use client";
import { createContext, useContext } from "react";
import type { DataMode } from "./demo-mode";
export const DemoDataContext = createContext<{ mode: DataMode; scope: string }>({ mode: "live", scope: "live" });
export const useDemoData = () => useContext(DemoDataContext);
