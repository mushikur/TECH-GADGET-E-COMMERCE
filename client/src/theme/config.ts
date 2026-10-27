export type ThemeMode = "light" | "dark";

export interface ThemePalette {
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;
  background: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  mutedText: string;
  border: string;
  success: string;
  warning: string;
  error: string;
}

export interface ThemeConfig {
  preferredMode: ThemeMode | "system";
  colors: Record<ThemeMode, ThemePalette>;
  buttonStyle: "soft" | "rounded" | "pill";
  radius: string;
  fontSans: string;
  fontBangla: string;
  typography: Record<"display" | "hero" | "heading" | "product" | "body" | "small" | "price", string>;
  spacing: Record<"xs" | "sm" | "md" | "lg" | "xl" | "2xl", string>;
  shadows: Record<"soft" | "lift" | "overlay", string>;
  duration: Record<"fast" | "normal" | "slow", string>;
}

// This single configuration object can later be replaced by validated Admin settings.
export const defaultTheme: ThemeConfig = {
  preferredMode: "system",
  colors: {
    light: {
      primary: "#bd4d28", primaryForeground: "#fffaf6", secondary: "#242528",
      secondaryForeground: "#fffaf6", accent: "#f7c5a6", background: "#f8f7f4",
      surface: "#fffdfb", surfaceRaised: "#ffffff", text: "#232427",
      mutedText: "#666a70", border: "#e5e2dd", success: "#257a5c",
      warning: "#a76320", error: "#b74047",
    },
    dark: {
      primary: "#f19b72", primaryForeground: "#211c1a", secondary: "#e9e5df",
      secondaryForeground: "#242528", accent: "#754934", background: "#191a1c",
      surface: "#232426", surfaceRaised: "#2b2c2f", text: "#f5f2ee",
      mutedText: "#b9b7b3", border: "#454548", success: "#87d6ae",
      warning: "#f0ba77", error: "#f49ca1",
    },
  },
  buttonStyle: "rounded",
  radius: "1rem",
  fontSans: '"Inter", "Segoe UI", system-ui, sans-serif',
  fontBangla: '"Noto Sans Bengali", "Hind Siliguri", "Nirmala UI", sans-serif',
  typography: {
    display: "clamp(2.8rem, 6vw, 6.2rem)", hero: "clamp(2.6rem, 5.2vw, 5rem)",
    heading: "clamp(1.5rem, 3vw, 2rem)", product: "1.125rem",
    body: "1rem", small: "0.875rem", price: "1.25rem",
  },
  spacing: { xs: "0.375rem", sm: "0.625rem", md: "1rem", lg: "1.5rem", xl: "2rem", "2xl": "3rem" },
  shadows: {
    soft: "0 10px 32px -20px rgb(31 28 24 / 0.18)",
    lift: "0 24px 50px -24px rgb(31 28 24 / 0.28)",
    overlay: "0 28px 80px -24px rgb(21 19 17 / 0.32)",
  },
  duration: { fast: "140ms", normal: "220ms", slow: "360ms" },
};

export const themeColorVariables: Record<keyof ThemePalette, string> = {
  primary: "--tc-primary", primaryForeground: "--tc-primary-foreground",
  secondary: "--tc-secondary", secondaryForeground: "--tc-secondary-foreground",
  accent: "--tc-accent", background: "--tc-background", surface: "--tc-surface",
  surfaceRaised: "--tc-surface-raised", text: "--tc-text",
  mutedText: "--tc-muted-text", border: "--tc-border", success: "--tc-success",
  warning: "--tc-warning", error: "--tc-error",
};

