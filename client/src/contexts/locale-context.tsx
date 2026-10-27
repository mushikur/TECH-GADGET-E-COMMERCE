import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";

import { messages, type Locale, type MessageCatalog } from "@/i18n/messages";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";

interface LocaleContextValue {
  locale: Locale;
  messages: MessageCatalog;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: PropsWithChildren) {
  const { brand } = useWebsiteCustomization();
  const [selectedLocale, setSelectedLocale] = useState<Locale | null>(() => {
    if (typeof window === "undefined") return null;
    const saved = window.localStorage.getItem("tc-locale");
    return saved === "en" || saved === "bn" ? saved : null;
  });
  const locale = selectedLocale ?? brand.defaultLocale;
  const setLocale = (next: Locale) => { window.localStorage.setItem("tc-locale", next); setSelectedLocale(next); };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      messages: messages[locale],
      setLocale,
      toggleLocale: () => setLocale(locale === "en" ? "bn" : "en"),
    }),
    [locale],
  );

  return (
    <LocaleContext.Provider value={value}>
      <div lang={locale === "bn" ? "bn" : "en"}>{children}</div>
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);

  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider.");
  }

  return context;
}

