// Bilingual locale state and URL synchronization (`/` for Simplified Chinese, `/?lang=en` for English).
import { createContext, useContext } from "react";

export type Locale = "zh" | "en";

export const DEFAULT_LOCALE: Locale = "zh";

export function normalizeLocale(value: unknown): Locale {
  return value === "en" ? "en" : "zh";
}

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
});

export const LocaleProvider = LocaleContext.Provider;

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
