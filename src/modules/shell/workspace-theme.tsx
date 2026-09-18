"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type WorkspaceTheme = "light" | "dark";

type WorkspaceThemeContextValue = {
  theme: WorkspaceTheme;
  setTheme: (theme: WorkspaceTheme) => void;
  toggleTheme: () => void;
};

// V2 intentionally starts merchants in the light workspace. A versioned key prevents the old
// dark-default preference from carrying forward into the redesigned workspace while preserving
// explicit theme choices from this release onward.
const STORAGE_KEY = "stride-workspace-theme-v2";
const WorkspaceThemeContext = createContext<WorkspaceThemeContextValue | null>(null);

function isTheme(value: string | null | undefined): value is WorkspaceTheme {
  return value === "light" || value === "dark";
}

function resolveInitialTheme(): WorkspaceTheme {
  if (typeof window === "undefined") return "light";

  const fromDocument = document.documentElement.dataset.strideTheme;
  if (isTheme(fromDocument)) return fromDocument;

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (isTheme(stored)) return stored;

  return "light";
}

function applyDocumentTheme(theme: WorkspaceTheme) {
  const root = document.documentElement;
  const body = document.body;
  const isDark = theme === "dark";

  root.dataset.strideTheme = theme;
  root.classList.toggle("stride-dark", isDark);
  root.classList.toggle("stride-light", !isDark);
  root.style.colorScheme = theme;

  body.dataset.strideTheme = theme;
  body.classList.toggle("stride-dark", isDark);
  body.classList.toggle("stride-light", !isDark);
}

export function WorkspaceThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<WorkspaceTheme>(resolveInitialTheme);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, theme);
    applyDocumentTheme(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: WorkspaceTheme) => {
    setThemeState(nextTheme);
    applyDocumentTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next = current === "dark" ? "light" : "dark";
      applyDocumentTheme(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [setTheme, theme, toggleTheme],
  );

  return (
    <WorkspaceThemeContext.Provider value={value}>
      <div
        className={`stride-theme stride-${theme}`}
        data-stride-theme={theme}
        suppressHydrationWarning
      >
        {children}
      </div>
    </WorkspaceThemeContext.Provider>
  );
}

export function useWorkspaceTheme() {
  const context = useContext(WorkspaceThemeContext);
  if (!context) {
    throw new Error("useWorkspaceTheme must be used inside WorkspaceThemeProvider");
  }
  return context;
}
