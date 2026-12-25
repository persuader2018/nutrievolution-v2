"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DICTIONARIES, type Locale } from "@/i18n/dictionaries";

export type { Locale };

const STORAGE_KEY_LOCALE = "nutrievo_locale_v1";

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function interpolate(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_m, k) =>
    vars[k] !== undefined ? String(vars[k]) : ""
  );
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_LOCALE);
      if (saved === "es" || saved === "en") {
        setLocaleState(saved);
        document.documentElement.lang = saved;
        return;
      }
      const browserLang = (navigator.language || "es").toLowerCase();
      const detected: Locale = browserLang.startsWith("en") ? "en" : "es";
      setLocaleState(detected);
      document.documentElement.lang = detected;
    } catch {
      document.documentElement.lang = "es";
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY_LOCALE, next);
    } catch {
      // ignorar
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>): string => {
      const dict = DICTIONARIES[locale] ?? DICTIONARIES.es;
      const raw = dict[key] ?? DICTIONARIES.es[key] ?? key;
      return interpolate(raw, vars);
    },
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Fallback seguro si un componente se renderiza fuera de <I18nProvider>
    return {
      locale: "es",
      setLocale: () => {},
      t: (key: string, vars?: Record<string, string | number>) =>
        interpolate(DICTIONARIES.es[key] ?? key, vars),
    };
  }
  return ctx;
}
