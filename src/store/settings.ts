import { Storage, colorScheme, computed, setColorScheme, signal } from "nsh";
import { deviceLanguage, showLanguage } from "../i18n";
import type { UiLanguage } from "../i18n";

const KEY = "merit.settings.v1";

export type Appearance = "system" | "light" | "dark";
export type LanguageChoice = UiLanguage | "system";

const language = signal<UiLanguage | null>(null);
const appearance = signal<Appearance>("system");
const autoSave = signal(false);

export const languageChoice = () => (language() === null ? "system" : language()) as LanguageChoice;
export const appearanceChoice = () => appearance();
export const autoSaveChoice = () => autoSave();
export const inDark = computed<boolean>(() => appearance() === "dark" || (appearance() === "system" && colorScheme() === "dark"));

export const uiLanguage = computed<UiLanguage>(() => language() ?? deviceLanguage());

export async function loadSettings(): Promise<void> {
  const raw = await Storage.getItem(KEY).catch(() => null);
  if (raw === null) return;
  try {
    const parsed = JSON.parse(raw) as { language?: unknown; appearance?: unknown; autoSave?: unknown };
    if (parsed.language === "zh" || parsed.language === "en") language.set(parsed.language);
    if (parsed.appearance === "light" || parsed.appearance === "dark" || parsed.appearance === "system") appearance.set(parsed.appearance);
    if (parsed.autoSave === true) autoSave.set(true);
  } catch {
  }
  apply();
}

function apply() {
  showLanguage(language());
  setColorScheme(appearance());
}

function persist() {
  void Storage.setItem(KEY, JSON.stringify({ language: language(), appearance: appearance(), autoSave: autoSave() })).catch(() => undefined);
}

export function chooseLanguage(choice: LanguageChoice): void {
  language.set(choice === "system" ? null : choice);
  apply();
  persist();
}

export function chooseAppearance(choice: Appearance): void {
  appearance.set(choice);
  apply();
  persist();
}

export function chooseAutoSave(on: boolean): void {
  autoSave.set(on);
  persist();
}
