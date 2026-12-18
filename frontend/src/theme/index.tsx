import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemeId =
  | "midnight" | "aurora" | "ocean" | "graphite" | "emerald" | "light-minimal" | "dark-minimal" | "lavender";

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  scheme: "dark" | "light";
  /** Preview swatch: [background, surface, accent] — mirrors the tokens in index.css */
  swatch: [string, string, string];
  themeColor: string;
}

export const THEMES: ThemeMeta[] = [
  { id: "midnight", name: "Midnight Glass", scheme: "dark", swatch: ["#0b0e1a", "#181d33", "#9aa8ff"], themeColor: "#0b0e1a" },
  { id: "aurora", name: "Aurora", scheme: "dark", swatch: ["#090e12", "#162029", "#6ee7b7"], themeColor: "#090e12" },
  { id: "graphite", name: "Graphite", scheme: "dark", swatch: ["#151516", "#252527", "#f0b429"], themeColor: "#151516" },
  { id: "dark-minimal", name: "Dark Minimal", scheme: "dark", swatch: ["#0a0a0a", "#1a1a1a", "#fafafa"], themeColor: "#0a0a0a" },
  { id: "ocean", name: "Ocean", scheme: "light", swatch: ["#eaf3f9", "#ffffff", "#0b6fae"], themeColor: "#eaf3f9" },
  { id: "emerald", name: "Emerald", scheme: "light", swatch: ["#eef5ef", "#ffffff", "#11795a"], themeColor: "#eef5ef" },
  { id: "light-minimal", name: "Light Minimal", scheme: "light", swatch: ["#fafafa", "#ffffff", "#18181b"], themeColor: "#fafafa" },
  { id: "lavender", name: "Soft Lavender", scheme: "light", swatch: ["#f4f1fb", "#ffffff", "#6b4fd1"], themeColor: "#f4f1fb" },
];

const STORAGE_KEY = "ca.theme";

function initialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (THEMES.some((t) => t.id === saved)) return saved as ThemeId;
  } catch { /* ignore */ }
  const prefersLight = typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches;
  return prefersLight ? "light-minimal" : "midnight";
}

interface ThemeValue {
  theme: ThemeMeta;
  setTheme: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<ThemeId>(initialTheme);
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme.id;
    root.dataset.scheme = theme.scheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.themeColor);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setId(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
