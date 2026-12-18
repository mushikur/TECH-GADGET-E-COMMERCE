import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  Images,
  KeyRound,
  Languages,
  MapPinned,
  MessageSquareText,
  Palette,
  Route,
  Save,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useState, type CSSProperties, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { Notice } from "@/components/admin/admin-resource-pages";
import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { StoreContactSettings } from "@/components/admin/store-contact-settings";
import { StoreLogoSettings } from "@/components/admin/store-logo-settings";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/cn";
import { publishStorefrontCustomization } from "@/lib/storefront-customization-cache";
import {
  adminPlatformService,
  type AdminMedia,
  type AdminPalette,
  type AdminSettings,
  type AdminTheme,
} from "@/services/admin-platform-service";
import { authService } from "@/services/auth-service";
import { getErrorMessage } from "@/utils/get-error-message";

type SettingsTab = "general" | "logo" | "theme" | "contact" | "security";

interface PalettePreset {
  id: string;
  name: string;
  light: Required<AdminPalette>;
  dark: Required<AdminPalette>;
}

const COLOR_PRESETS: PalettePreset[] = [
  {
    id: "ocean-tech",
    name: "Ocean Tech",
    light: {
      primary: "#075d96", primaryForeground: "#ffffff", secondary: "#123651", secondaryForeground: "#f2faff",
      accent: "#caeafe", background: "#f3faff", surface: "#fdfeff", surfaceRaised: "#ffffff",
      text: "#102b42", mutedText: "#486379", border: "#d2e5f0", success: "#207855", warning: "#8c5109", error: "#a12750",
    },
    dark: {
      primary: "#58b7f5", primaryForeground: "#081c2b", secondary: "#d8eefc", secondaryForeground: "#0d2538",
      accent: "#194361", background: "#0b1620", surface: "#122130", surfaceRaised: "#192c3f",
      text: "#edf6fc", mutedText: "#97b2c7", border: "#263e54", success: "#6fd6a7", warning: "#f2b866", error: "#f28ca6",
    },
  },
  {
    id: "warm-terracotta",
    name: "Warm Terracotta",
    light: {
      primary: "#bd4d28", primaryForeground: "#fffaf6", secondary: "#242528", secondaryForeground: "#fffaf6",
      accent: "#f7c5a6", background: "#f8f7f4", surface: "#fffdfb", surfaceRaised: "#ffffff",
      text: "#232427", mutedText: "#666a70", border: "#e5e2dd", success: "#257a5c", warning: "#a76320", error: "#b74047",
    },
    dark: {
      primary: "#f19b72", primaryForeground: "#211c1a", secondary: "#e9e5df", secondaryForeground: "#242528",
      accent: "#754934", background: "#191a1c", surface: "#232426", surfaceRaised: "#2b2c2f",
      text: "#f5f2ee", mutedText: "#b9b7b3", border: "#454548", success: "#87d6ae", warning: "#f0ba77", error: "#f49ca1",
    },
  },
  {
    id: "emerald-studio",
    name: "Emerald Studio",
    light: {
      primary: "#0f766e", primaryForeground: "#ffffff", secondary: "#113330", secondaryForeground: "#f0fdf9",
      accent: "#bbf7d0", background: "#f3faf7", surface: "#ffffff", surfaceRaised: "#ffffff",
      text: "#102a27", mutedText: "#4b6b66", border: "#d1e8e2", success: "#15803d", warning: "#a16207", error: "#be123c",
    },
    dark: {
      primary: "#34d399", primaryForeground: "#06251d", secondary: "#d1fae5", secondaryForeground: "#0b2e26",
      accent: "#164e3f", background: "#0a1715", surface: "#112421", surfaceRaised: "#18302c",
      text: "#ecfdf5", mutedText: "#94b8ae", border: "#23433d", success: "#6ee7b7", warning: "#fbbf24", error: "#fb7185",
    },
  },
  {
    id: "midnight-indigo",
    name: "Midnight Indigo",
    light: {
      primary: "#4338ca", primaryForeground: "#ffffff", secondary: "#1e1b4b", secondaryForeground: "#eef2ff",
      accent: "#c7d2fe", background: "#f5f6ff", surface: "#ffffff", surfaceRaised: "#ffffff",
      text: "#17153b", mutedText: "#55587a", border: "#dbe0f8", success: "#15803d", warning: "#b45309", error: "#be123c",
    },
    dark: {
      primary: "#818cf8", primaryForeground: "#0f0d2b", secondary: "#e0e7ff", secondaryForeground: "#1e1b4b",
      accent: "#312e81", background: "#0d0f1f", surface: "#161930", surfaceRaised: "#1f2342",
      text: "#eef0ff", mutedText: "#a2a6c7", border: "#2d325c", success: "#6ee7b7", warning: "#fbbf24", error: "#fb7185",
    },
  },
  {
    id: "royal-violet",
    name: "Royal Violet",
    light: {
      primary: "#7c3aed", primaryForeground: "#ffffff", secondary: "#2e1065", secondaryForeground: "#f5f3ff",
      accent: "#ddd6fe", background: "#faf7ff", surface: "#ffffff", surfaceRaised: "#ffffff",
      text: "#22123d", mutedText: "#64577d", border: "#e7dff7", success: "#15803d", warning: "#b45309", error: "#be123c",
    },
    dark: {
      primary: "#a78bfa", primaryForeground: "#190a36", secondary: "#ede9fe", secondaryForeground: "#2e1065",
      accent: "#4c1d95", background: "#120d1f", surface: "#1c152e", surfaceRaised: "#261d3d",
      text: "#f5f3ff", mutedText: "#b1a5cc", border: "#392c59", success: "#6ee7b7", warning: "#fbbf24", error: "#fb7185",
    },
  },
  {
    id: "obsidian-minimal",
    name: "Obsidian Minimal",
    light: {
      primary: "#18181b", primaryForeground: "#ffffff", secondary: "#27272a", secondaryForeground: "#fafafa",
      accent: "#e4e4e7", background: "#fafafa", surface: "#ffffff", surfaceRaised: "#ffffff",
      text: "#18181b", mutedText: "#71717a", border: "#e4e4e7", success: "#15803d", warning: "#b45309", error: "#dc2626",
    },
    dark: {
      primary: "#f4f4f5", primaryForeground: "#18181b", secondary: "#e4e4e7", secondaryForeground: "#18181b",
      accent: "#3f3f46", background: "#09090b", surface: "#141417", surfaceRaised: "#1e1e22",
      text: "#fafafa", mutedText: "#a1a1aa", border: "#2e2e34", success: "#4ade80", warning: "#fbbf24", error: "#f87171",
    },
  },
  {
    id: "sunset-amber",
    name: "Sunset Amber",
    light: {
      primary: "#b45309", primaryForeground: "#ffffff", secondary: "#291d14", secondaryForeground: "#fffbeb",
      accent: "#fde68a", background: "#fffcf5", surface: "#ffffff", surfaceRaised: "#ffffff",
      text: "#291d14", mutedText: "#735f4d", border: "#efe3ce", success: "#15803d", warning: "#b45309", error: "#be123c",
    },
    dark: {
      primary: "#f59e0b", primaryForeground: "#211508", secondary: "#fef3c7", secondaryForeground: "#291d14",
      accent: "#78350f", background: "#17120c", surface: "#221a12", surfaceRaised: "#2d2318",
      text: "#fffbeb", mutedText: "#c2b19b", border: "#443424", success: "#6ee7b7", warning: "#fcd34d", error: "#fb7185",
    },
  },
  {
    id: "rose-quartz",
    name: "Rose Quartz",
    light: {
      primary: "#be185d", primaryForeground: "#ffffff", secondary: "#4c0519", secondaryForeground: "#fff1f2",
      accent: "#fbcfe8", background: "#fff7fa", surface: "#ffffff", surfaceRaised: "#ffffff",
      text: "#330c1a", mutedText: "#785362", border: "#f3dce6", success: "#15803d", warning: "#b45309", error: "#dc2626",
    },
    dark: {
      primary: "#f472b6", primaryForeground: "#2b0816", secondary: "#fce7f3", secondaryForeground: "#4c0519",
      accent: "#831843", background: "#180b11", surface: "#24111a", surfaceRaised: "#301723",
      text: "#fdf2f8", mutedText: "#c79fb1", border: "#4a2436", success: "#6ee7b7", warning: "#fbbf24", error: "#fda4af",
    },
  },
];

const lightDefaults = COLOR_PRESETS[0]!.light;
const darkDefaults = COLOR_PRESETS[0]!.dark;
const paletteFields = Object.keys(lightDefaults) as Array<keyof Required<AdminPalette>>;

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Settings2 }> = [
  { id: "general", label: "General", icon: Settings2 },
  { id: "logo", label: "Logo", icon: Images },
  { id: "theme", label: "Theme & Colors", icon: Palette },
  { id: "contact", label: "Contact & Social", icon: MessageSquareText },
  { id: "security", label: "Security", icon: KeyRound },
];

function tabFromHash(hash: string): SettingsTab | null {
  const clean = hash.replace(/^#/, "");
  if (clean === "store-logo") return "logo";
  if (clean === "store-contact") return "contact";
  if (clean === "admin-sign-in") return "security";
  if (clean === "store-identity") return "general";
  if (clean === "theme") return "theme";
  return null;
}

function isSettingsTab(value: string | null): value is SettingsTab {
  return value === "general" || value === "logo" || value === "theme" || value === "contact" || value === "security";
}

function ThemeTab({ settings, media }: { settings: AdminSettings; media: AdminMedia[] }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [previewMode, setPreviewMode] = useState<"light" | "dark">("light");
  const [showCustomColors, setShowCustomColors] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [theme, setTheme] = useState<
    Required<Pick<AdminTheme, "mode" | "buttonStyle" | "radiusPx" | "fontKey">> & {
      light: Required<AdminPalette>;
      dark: Required<AdminPalette>;
    }
  >({
    mode: settings.theme?.mode ?? "system",
    buttonStyle: settings.theme?.buttonStyle ?? "rounded",
    radiusPx: settings.theme?.radiusPx ?? 16,
    fontKey: settings.theme?.fontKey ?? "inter",
    light: { ...lightDefaults, ...settings.theme?.light },
    dark: { ...darkDefaults, ...settings.theme?.dark },
  });

  const activePresetId = COLOR_PRESETS.find(
    (preset) =>
      preset.light.primary.toLowerCase() === theme.light.primary.toLowerCase() &&
      preset.light.background.toLowerCase() === theme.light.background.toLowerCase(),
  )?.id;

  const updatePalette = (mode: "light" | "dark", key: keyof AdminPalette, value: string) =>
    setTheme((current) => ({ ...current, [mode]: { ...current[mode], [key]: value } }));

  const applyPreset = (preset: PalettePreset) => {
    setTheme((current) => ({
      ...current,
      light: { ...preset.light },
      dark: { ...preset.dark },
    }));
    setMessage("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setPublishing(true);
    try {
      const updatedTheme = await adminPlatformService.updateTheme(theme);
      queryClient.setQueryData(["admin-platform", "settings"], updatedTheme);
      await publishStorefrontCustomization(queryClient);
      setMessage("Theme and colors published to your storefront.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setPublishing(false);
    }
  };

  const colors = theme[previewMode];
  const previewStyle: CSSProperties = {
    background: colors.background,
    color: colors.text,
    borderColor: colors.border,
    borderRadius: `${theme.radiusPx}px`,
    fontFamily:
      theme.fontKey === "bangla-friendly"
        ? '"Hind Siliguri", "Noto Sans Bengali Variable", sans-serif'
        : theme.fontKey === "system"
          ? '"Segoe UI", system-ui, sans-serif'
          : '"Plus Jakarta Sans Variable", sans-serif',
  };
  const logoUrl = media.find((asset) => asset.id === settings.logo && asset.publicUrl)?.publicUrl;

  return (
    <form className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]" onSubmit={submit}>
      <div className="grid content-start gap-5">
        {message ? <Notice tone="success">{message}</Notice> : null}

        {/* Curated Color Palette Sets */}
        <Card className="p-4 min-[380px]:p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-accent/25 text-primary"><Sparkles className="size-4" /></span>
            <div>
              <h2 className="text-base font-bold text-foreground">Color palettes</h2>
              <p className="text-xs text-muted">Pick a ready-made light &amp; dark color set in one click.</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:grid-cols-4">
            {COLOR_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    "group relative flex flex-col gap-2.5 rounded-2xl border p-3 text-left transition",
                    isSelected ? "border-primary bg-primary/8 ring-2 ring-primary/20" : "border-line bg-background/60 hover:border-primary/50",
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {[preset.light.primary, preset.light.secondary, preset.light.accent, preset.light.background].map((hex, idx) => (
                      <span
                        key={idx}
                        className="size-5 rounded-full border border-black/10 shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-bold text-foreground">{preset.name}</span>
                    {isSelected ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Shape & Typography */}
        <Card className="p-4 min-[380px]:p-5 sm:p-6">
          <h2 className="text-base font-bold text-foreground">Shape &amp; typography</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Select label="Appearance" value={theme.mode} onChange={(event) => setTheme((current) => ({ ...current, mode: (event.target.value as AdminTheme["mode"]) ?? "system" }))}>
              <option value="system">Follow device</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
            <Select label="Button style" value={theme.buttonStyle} onChange={(event) => setTheme((current) => ({ ...current, buttonStyle: event.target.value as typeof current.buttonStyle }))}>
              <option value="soft">Soft</option>
              <option value="rounded">Rounded</option>
              <option value="pill">Pill</option>
            </Select>
            <Select label="Font" value={theme.fontKey} onChange={(event) => setTheme((current) => ({ ...current, fontKey: event.target.value as typeof current.fontKey }))}>
              <option value="inter">Modern Sans</option>
              <option value="system">System</option>
              <option value="bangla-friendly">Bangla friendly</option>
            </Select>
            <Input label="Corner radius (px)" type="number" min="0" max="32" value={theme.radiusPx} onChange={(event) => setTheme((current) => ({ ...current, radiusPx: Number(event.target.value) }))} />
          </div>
        </Card>

        {/* Collapsible Fine-Tune Individual Tokens */}
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCustomColors((current) => !current)}
            aria-expanded={showCustomColors}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-background/60"
          >
            <span className="flex items-center gap-2.5">
              <Palette className="size-4 text-primary" />
              <span className="text-sm font-bold text-foreground">Fine-tune individual colors</span>
            </span>
            <ChevronDown className={cn("size-4 text-muted transition-transform", showCustomColors && "rotate-180")} />
          </button>
          {showCustomColors ? (
            <div className="border-t border-line p-4 min-[380px]:p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">Editing {previewMode} palette</span>
                <div className="flex rounded-xl border border-line p-1">
                  <Button type="button" size="sm" variant={previewMode === "light" ? "primary" : "ghost"} onClick={() => setPreviewMode("light")}>Light</Button>
                  <Button type="button" size="sm" variant={previewMode === "dark" ? "primary" : "ghost"} onClick={() => setPreviewMode("dark")}>Dark</Button>
                </div>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {paletteFields.map((key) => (
                  <Input
                    key={`${previewMode}-${key}`}
                    label={key.replace(/([A-Z])/g, " $1")}
                    type="color"
                    value={theme[previewMode][key]}
                    onChange={(event) => updatePalette(previewMode, key, event.target.value)}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </Card>

        <Button type="submit" size="lg" className="w-fit" disabled={publishing}>
          <Save className="size-4" />
          {publishing ? "Publishing…" : "Publish theme"}
        </Button>
      </div>

      {/* Live Preview Sidebar */}
      <div className="xl:sticky xl:top-24 xl:self-start">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.1em] text-muted">
            <Eye className="size-3.5" />Live preview
          </span>
          <div className="flex rounded-lg border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setPreviewMode("light")}
              className={cn("rounded-md px-2.5 py-1 text-xs font-semibold", previewMode === "light" ? "bg-primary text-primary-foreground" : "text-muted")}
            >
              Light
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("dark")}
              className={cn("rounded-md px-2.5 py-1 text-xs font-semibold", previewMode === "dark" ? "bg-primary text-primary-foreground" : "text-muted")}
            >
              Dark
            </button>
          </div>
        </div>
        <div className="overflow-hidden border p-5 shadow-soft" style={previewStyle}>
          <div className="flex items-center gap-3">
            {logoUrl ? <img src={logoUrl} alt="" className="h-9 w-auto max-w-28 object-contain" /> : null}
            {settings.logoDisplay === "image-only" && logoUrl ? null : <strong>{settings.siteName}</strong>}
          </div>
          <div className="mt-6 rounded-xl border p-4" style={{ background: colors.surface, borderColor: colors.border }}>
            <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: colors.primary }}>New Season</span>
            <h3 className="mt-1.5 text-xl font-bold">Everyday upgrades</h3>
            <p className="mt-1.5 text-xs" style={{ color: colors.mutedText }}>দৈনন্দিন টেক, আপনার পছন্দমতো।</p>
            <button
              type="button"
              className="mt-4 px-4 py-2 text-xs font-bold"
              style={{
                background: colors.primary,
                color: colors.primaryForeground,
                borderRadius: theme.buttonStyle === "pill" ? "999px" : theme.buttonStyle === "soft" ? `${Math.max(4, theme.radiusPx * 0.6)}px` : `${theme.radiusPx}px`,
              }}
            >
              Shop now
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

export function AdminSettingsHub({ initialTab }: { initialTab?: SettingsTab }) {
  const { hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const paramTab = searchParams.get("tab");
  const activeTab: SettingsTab = isSettingsTab(paramTab)
    ? paramTab
    : tabFromHash(hash) ?? initialTab ?? "general";

  const setTab = (next: SettingsTab) => {
    setSearchParams({ tab: next }, { replace: true });
  };

  const result = useQuery({ queryKey: ["admin-platform", "settings"], queryFn: adminPlatformService.settings });
  const media = useQuery({ queryKey: ["admin-platform", "media", "settings"], queryFn: () => adminPlatformService.media({ limit: 100, status: "ready" }) });

  const [identityMessage, setIdentityMessage] = useState("");
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [togglingLanguage, setTogglingLanguage] = useState(false);
  const [faviconPickerOpen, setFaviconPickerOpen] = useState(false);
  const [pickedFavicon, setPickedFavicon] = useState<AdminMedia>();
  const [faviconMessage, setFaviconMessage] = useState("");

  const [credentialMessage, setCredentialMessage] = useState("");
  const [savingCredentials, setSavingCredentials] = useState(false);

  if (result.isLoading) return <LoadingState />;
  if (result.isError || !result.data) {
    return <ErrorState message={getErrorMessage(result.error)} onRetry={() => void result.refetch()} />;
  }

  const settings = result.data;
  const mediaItems = media.data?.items ?? [];
  const faviconAsset = pickedFavicon?.id === settings.favicon ? pickedFavicon : mediaItems.find((asset) => asset.id === settings.favicon);

  const saveIdentity = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingIdentity) return;
    const data = new FormData(event.currentTarget);
    setIdentityMessage("");
    setSavingIdentity(true);
    try {
      const updated = await adminPlatformService.updateSettings({
        siteName: String(data.get("siteName")),
        supportEmail: String(data.get("supportEmail") ?? "").trim() || null,
        defaultLocale: String(data.get("defaultLocale")) as "en" | "bn",
      });
      queryClient.setQueryData(["admin-platform", "settings"], updated);
      await publishStorefrontCustomization(queryClient);
      setIdentityMessage("Store identity saved.");
    } catch (error) {
      setIdentityMessage(getErrorMessage(error));
    } finally {
      setSavingIdentity(false);
    }
  };

  const toggleLanguageButton = async () => {
    if (togglingLanguage) return;
    setTogglingLanguage(true);
    setIdentityMessage("");
    try {
      const next = settings.showLanguageToggle === false;
      const updated = await adminPlatformService.updateSettings({ showLanguageToggle: next });
      queryClient.setQueryData(["admin-platform", "settings"], updated);
      await publishStorefrontCustomization(queryClient);
      setIdentityMessage(next ? "Translation button shown on storefront." : "Translation button hidden on storefront.");
    } catch (error) {
      setIdentityMessage(getErrorMessage(error));
    } finally {
      setTogglingLanguage(false);
    }
  };

  const saveFavicon = async (asset: AdminMedia | null) => {
    setFaviconMessage("");
    try {
      const updated = await adminPlatformService.updateSettings({ favicon: asset?.id ?? null });
      if (asset) setPickedFavicon(asset);
      else setPickedFavicon(undefined);
      queryClient.setQueryData(["admin-platform", "settings"], updated);
      await publishStorefrontCustomization(queryClient);
      setFaviconMessage(asset ? "Favicon updated." : "Reset to default favicon.");
    } catch (error) {
      setFaviconMessage(getErrorMessage(error));
    }
  };

  const changeCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCredentialMessage("");
    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get("currentPassword") ?? "");
    const email = String(data.get("email") ?? "").trim();
    const newPassword = String(data.get("newPassword") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) {
      setCredentialMessage("New passwords do not match.");
      return;
    }
    setSavingCredentials(true);
    try {
      await authService.changeAdminCredentials({
        currentPassword,
        ...(email ? { email } : {}),
        ...(newPassword ? { newPassword } : {}),
      });
      setCredentialMessage("Credentials updated. Redirecting to admin sign in…");
      window.setTimeout(() => window.location.assign("/admin/login"), 700);
    } catch (error) {
      setCredentialMessage(getErrorMessage(error));
    } finally {
      setSavingCredentials(false);
    }
  };

  return (
    <div className="grid gap-5">
      {/* Tab Bar */}
      <nav aria-label="Settings sections" className="scrollbar-hidden -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition min-[380px]:px-4 min-[380px]:text-sm",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-soft"
                  : "border-line bg-surface text-muted hover:border-primary/40 hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          );
        })}
      </nav>

      {/* General Tab */}
      {activeTab === "general" ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid content-start gap-5">
            <Card id="store-identity" className="p-4 min-[380px]:p-5 sm:p-7">
              {identityMessage ? <Notice>{identityMessage}</Notice> : null}
              <h2 className="text-lg font-black">Store identity</h2>
              <form className="mt-5 grid gap-4" onSubmit={saveIdentity}>
                <Input label="Site name" name="siteName" maxLength={120} defaultValue={settings.siteName} required />
                <Input label="Support email" name="supportEmail" type="email" defaultValue={settings.supportEmail ?? ""} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select label="Default language" name="defaultLocale" defaultValue={settings.defaultLocale}>
                    <option value="en">English</option>
                    <option value="bn">বাংলা</option>
                  </Select>
                  <Input label="Currency" value={settings.currency} disabled />
                </div>
                <Button type="submit" className="w-fit" disabled={savingIdentity}>
                  <Save className="size-4" />{savingIdentity ? "Saving…" : "Save identity"}
                </Button>
              </form>
            </Card>

            <Card className="flex flex-wrap items-center justify-between gap-3 p-4 min-[380px]:p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary">
                  <Languages className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">Top bar translation button</p>
                  <p className="text-xs text-muted">Show or hide the language switcher in the storefront header</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showLanguageToggle !== false}
                disabled={togglingLanguage}
                onClick={() => void toggleLanguageButton()}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-bold transition disabled:opacity-50",
                  settings.showLanguageToggle !== false
                    ? "border-success/40 bg-success/12 text-success"
                    : "border-line bg-background text-muted",
                )}
              >
                <span className={cn("size-2 rounded-full", settings.showLanguageToggle !== false ? "bg-success" : "bg-muted")} />
                {settings.showLanguageToggle !== false ? "On" : "Off"}
              </button>
            </Card>
          </div>

          <div className="grid content-start gap-3">
            {[
              { to: "/admin/settings/delivery", title: "Delivery charges", text: "Inside and outside Dhaka rates", icon: MapPinned },
              { to: "/admin/settings/checkout", title: "Payment methods", text: "COD, wallet and gateway options", icon: CreditCard },
              { to: "/admin/settings/couriers", title: "Courier providers", text: "API credentials & tracking", icon: Route },
            ].map(({ to, title, text, icon: Icon }) => (
              <Link key={to} to={to} className="flex items-center gap-3.5 rounded-card border border-line bg-surface p-4 shadow-soft transition hover:border-primary/50 hover:shadow-lift">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary"><Icon className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block font-bold text-foreground">{title}</span>
                  <span className="block truncate text-xs text-muted">{text}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Logo & Favicon Tab */}
      {activeTab === "logo" ? (
        <div className="grid gap-5">
          <StoreLogoSettings siteName={settings.siteName} logoId={settings.logo} logoDisplay={settings.logoDisplay} />
          <Card className="p-4 min-[380px]:p-5 sm:p-7">
            <h2 className="text-lg font-black">Browser favicon</h2>
            <p className="mt-1 text-sm text-muted">Small icon shown in browser tabs and bookmarks.</p>
            {faviconMessage ? <div className="mt-4"><Notice>{faviconMessage}</Notice></div> : null}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {faviconAsset?.publicUrl ? (
                <img src={faviconAsset.publicUrl} alt="" className="size-10 rounded-lg border border-line bg-background object-contain p-1" />
              ) : null}
              <Button type="button" size="sm" variant="outline" onClick={() => setFaviconPickerOpen(true)}>
                <Images className="size-4" />Select favicon from media
              </Button>
              {settings.favicon ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => void saveFavicon(null)}>
                  Use default
                </Button>
              ) : null}
            </div>
          </Card>
          <MediaPickerModal
            open={faviconPickerOpen}
            onOpenChange={setFaviconPickerOpen}
            selectedIds={settings.favicon ? [settings.favicon] : []}
            onSelect={([asset]) => { if (asset) void saveFavicon(asset); }}
            title="Select favicon"
            description="Choose a square icon from your media library."
          />
        </div>
      ) : null}

      {/* Theme & Colors Tab */}
      {activeTab === "theme" ? <ThemeTab settings={settings} media={mediaItems} /> : null}

      {/* Contact & Social Tab */}
      {activeTab === "contact" ? <StoreContactSettings settings={settings} /> : null}

      {/* Security Tab */}
      {activeTab === "security" ? (
        <Card id="admin-sign-in" className="max-w-2xl p-4 min-[380px]:p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary"><KeyRound className="size-5" /></span>
            <div>
              <h2 className="text-lg font-black">Admin login credentials</h2>
              <p className="mt-1 text-xs leading-5 text-muted">Change your admin email, password, or both. Your current password is required.</p>
            </div>
          </div>
          {credentialMessage ? <div className="mt-5"><Notice>{credentialMessage}</Notice></div> : null}
          <form className="mt-5 grid gap-4" onSubmit={changeCredentials}>
            <Input label="Admin email (username)" name="email" type="email" defaultValue={user?.email ?? ""} autoComplete="username" required />
            <Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={10} hint="Leave blank to keep current password." />
              <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} />
            </div>
            <div className="rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs leading-5 text-muted">
              <strong className="text-warning">Security:</strong> saving changes signs out every admin session.
            </div>
            <Button type="submit" className="w-fit" disabled={savingCredentials}>
              <KeyRound className="size-4" />{savingCredentials ? "Updating…" : "Update admin credentials"}
            </Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
