import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type PropsWithChildren } from "react";

import { defaultTheme, themeColorVariables, type ThemeConfig, type ThemeMode } from "./config";

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  config: ThemeConfig;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const storageKey = "tc-theme-mode";

function systemMode(): ThemeMode {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function storedMode(): ThemeMode | null {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(storageKey);
  return stored === "light" || stored === "dark" ? stored : null;
}

export function ThemeProvider({ children, config = defaultTheme }: PropsWithChildren<{ config?: ThemeConfig }>) {
  const [userMode, setUserMode] = useState<ThemeMode | null>(storedMode);
  const mode = userMode ?? (config.preferredMode === "system" ? systemMode() : config.preferredMode);
  const setMode = useCallback((next: ThemeMode) => {
    window.localStorage.setItem(storageKey, next);
    setUserMode(next);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode;
    root.dataset.buttonStyle = config.buttonStyle;
    root.style.colorScheme = mode;
    root.style.setProperty("--tc-radius", config.radius);
    root.style.setProperty("--tc-font-sans", config.fontSans);
    root.style.setProperty("--tc-font-bangla", config.fontBangla);
    Object.entries(config.typography).forEach(([key, value]) => root.style.setProperty(`--tc-type-${key}`, value));
    Object.entries(themeColorVariables).forEach(([key, variable]) => {
      root.style.setProperty(variable, config.colors[mode][key as keyof typeof themeColorVariables]);
    });
    Object.entries(config.spacing).forEach(([key, value]) => root.style.setProperty(`--tc-space-${key}`, value));
    Object.entries(config.shadows).forEach(([key, value]) => root.style.setProperty(`--tc-shadow-${key}`, value));
    Object.entries(config.duration).forEach(([key, value]) => root.style.setProperty(`--tc-duration-${key}`, value));
  }, [mode, config]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, setMode, toggleMode: () => setMode(mode === "light" ? "dark" : "light"), config }),
    [mode, setMode, config],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context;
}

