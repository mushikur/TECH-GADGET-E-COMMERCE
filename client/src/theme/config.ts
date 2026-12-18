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
  preferredMode: "light",
  colors: {
    light: {
      primary: "#075d96", primaryForeground: "#ffffff", secondary: "#123651",
      secondaryForeground: "#f2faff", accent: "#caeafe", background: "#f3faff",
      surface: "#fdfeff", surfaceRaised: "#ffffff", text: "#102b42",
      mutedText: "#486379", border: "#d2e5f0", success: "#207855",
      warning: "#8c5109", error: "#a12750",
    },
    dark: {
      primary: "#89d5ff", primaryForeground: "#082638", secondary: "#d7f3ff",
      secondaryForeground: "#0a2b40", accent: "#28536e", background: "#0d1c2a",
      surface: "#142836", surfaceRaised: "#1c3547", text: "#f1faff",
      mutedText: "#adcadb", border: "#315369", success: "#9ce6c2",
      warning: "#f3c786", error: "#ffa8c8",
    },
  },
  buttonStyle: "rounded",
  radius: "1rem",
  fontSans: '"Plus Jakarta Sans Variable", "Hind Siliguri", "Noto Sans Bengali Variable", system-ui, sans-serif',
  fontBangla: '"Hind Siliguri", "Plus Jakarta Sans Variable", "Noto Sans Bengali Variable", sans-serif',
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

