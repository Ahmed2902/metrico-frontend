"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useEffect,
  useMemo,
  useState,
} from "react";

export type WorkspaceTheme = "light" | "dark";
export type WorkspaceThemePreference = WorkspaceTheme | "system";

type WorkspaceThemeContextValue = {
  theme: WorkspaceTheme;
  preference: WorkspaceThemePreference;
  setTheme: (theme: WorkspaceThemePreference) => void;
  toggleTheme: () => void;
};

// V2 intentionally starts merchants in the light workspace. A versioned key prevents the old
// dark-default preference from carrying forward into the redesigned workspace while preserving
// explicit theme choices from this release onward.
const STORAGE_KEY = "stride-workspace-theme-v2";
const WorkspaceThemeContext = createContext<WorkspaceThemeContextValue | null>(
  null,
);

function isTheme(value: string | null | undefined): value is WorkspaceTheme {
  return value === "light" || value === "dark";
}

function readPreference(): WorkspaceThemePreference {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "system" || isTheme(saved) ? saved : "light";
  } catch {
    return "light";
  }
}
function resolveTheme(preference: WorkspaceThemePreference): WorkspaceTheme {
  return preference === "system"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
    : preference;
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

export function WorkspaceThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Match the server's first render, then adopt the bootstrap theme before paint.
  // Reading storage in the state initializer gives theme-dependent images different
  // src attributes during hydration when the saved preference is dark.
  const [preference, setPreference] =
    useState<WorkspaceThemePreference>("light");
  const [theme, setThemeState] = useState<WorkspaceTheme>("light");

  useLayoutEffect(() => {
    const saved = readPreference();
    setPreference(saved);
    const initialTheme = resolveTheme(saved);
    setThemeState(initialTheme);
    applyDocumentTheme(initialTheme);
  }, []);

  const setTheme = useCallback((nextTheme: WorkspaceThemePreference) => {
    setPreference(nextTheme);
    const resolved = resolveTheme(nextTheme);
    setThemeState(resolved);
    applyDocumentTheme(resolved);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // Theme switching still works when the browser blocks persistent storage.
    }
  }, []);

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const change = () => {
      const resolved = media.matches ? "dark" : "light";
      setThemeState(resolved);
      applyDocumentTheme(resolved);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [preference]);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({ theme, preference, setTheme, toggleTheme }),
    [setTheme, theme, preference, toggleTheme],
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
    throw new Error(
      "useWorkspaceTheme must be used inside WorkspaceThemeProvider",
    );
  }
  return context;
}
