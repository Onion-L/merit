// What the user chose for the app itself: the language of its words and its
// appearance. Kept on the device and applied again at each start.
import { Storage, colorScheme, computed, setColorScheme, signal } from "nsh";
import { deviceLanguage, showLanguage } from "../i18n";
import type { UiLanguage } from "../i18n";

const KEY = "merit.settings.v1";

export type Appearance = "system" | "light" | "dark";
export type LanguageChoice = UiLanguage | "system";

const language = signal<UiLanguage | null>(null);
const appearance = signal<Appearance>("system");

/** The language the user chose, or `system` to follow the device's (tracked where it is read). */
export const languageChoice = () => (language() === null ? "system" : language()) as LanguageChoice;
/** The appearance the user chose (tracked where it is read). */
export const appearanceChoice = () => appearance();
/** Whether the app is dark right now, whichever way that decided it: the choice, or the system's (tracked where it is read). */
export const inDark = computed<boolean>(() => appearance() === "dark" || (appearance() === "system" && colorScheme() === "dark"));

/** The language the app shows its words in, whichever way that was decided (tracked where it is read). */
export const uiLanguage = computed<UiLanguage>(() => language() ?? deviceLanguage());

/** Reads the choices and applies them. */
export async function loadSettings(): Promise<void> {
  const raw = await Storage.getItem(KEY).catch(() => null);
  if (raw === null) return;
  try {
    const parsed = JSON.parse(raw) as { language?: unknown; appearance?: unknown };
    if (parsed.language === "zh" || parsed.language === "en") language.set(parsed.language);
    if (parsed.appearance === "light" || parsed.appearance === "dark" || parsed.appearance === "system") appearance.set(parsed.appearance);
  } catch {
    // Nothing to apply.
  }
  apply();
}

function apply() {
  showLanguage(language());
  setColorScheme(appearance());
}

function persist() {
  void Storage.setItem(KEY, JSON.stringify({ language: language(), appearance: appearance() })).catch(() => undefined);
}

/** Shows the app in `choice` from now on, at once. */
export function chooseLanguage(choice: LanguageChoice): void {
  language.set(choice === "system" ? null : choice);
  apply();
  persist();
}

/** Shows the app in `choice`'s appearance from now on, at once. */
export function chooseAppearance(choice: Appearance): void {
  appearance.set(choice);
  apply();
  persist();
}
