// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defaultTheme } from "./config";
import { ThemeProvider, useTheme } from "./theme-context";

function ThemeProbe() {
  const { mode, toggleMode } = useTheme();
  return <button type="button" onClick={toggleMode}>Theme: {mode}</button>;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ThemeProvider", () => {
  it("applies semantic tokens and persists a user-selected mode", () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--tc-primary")).toBe(defaultTheme.colors.light.primary);

    fireEvent.click(screen.getByRole("button", { name: "Theme: light" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--tc-primary")).toBe(defaultTheme.colors.dark.primary);
    expect(window.localStorage.getItem("tc-theme-mode")).toBe("dark");
  });

  it("accepts a future Admin-supplied theme configuration", () => {
    const config = {
      ...defaultTheme,
      buttonStyle: "pill" as const,
      radius: "1.5rem",
      colors: { ...defaultTheme.colors, light: { ...defaultTheme.colors.light, primary: "#a14227" } },
    };
    render(<ThemeProvider config={config}><ThemeProbe /></ThemeProvider>);
    expect(document.documentElement.dataset.buttonStyle).toBe("pill");
    expect(document.documentElement.style.getPropertyValue("--tc-radius")).toBe("1.5rem");
    expect(document.documentElement.style.getPropertyValue("--tc-primary")).toBe("#a14227");
    expect(document.documentElement.style.getPropertyValue("--tc-type-display")).toBe(config.typography.display);
  });

  it("uses the Admin preference until a visitor chooses an override", () => {
    render(<ThemeProvider config={{ ...defaultTheme, preferredMode: "dark" }}><ThemeProbe /></ThemeProvider>);
    expect(screen.getByRole("button", { name: "Theme: dark" })).toBeTruthy();
    expect(window.localStorage.getItem("tc-theme-mode")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Theme: dark" }));
    expect(window.localStorage.getItem("tc-theme-mode")).toBe("light");
  });
});
