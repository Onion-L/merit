// The app's words in the user's language. NSH keeps the dictionary and
// resolves each key in the language it shows; this module adds the app's two
// languages, a typed way to ask for a message, and what depends on which
// language is shown besides the messages themselves.
import { addTranslations, setLocale, t } from "nsh/i18n";
import { localeSettings } from "nsh";
import { en } from "./en";
import { zh } from "./zh-CN";
import type { MessageKey } from "./zh-CN";

/** A message the app can say, by its key. */
export type { MessageKey } from "./zh-CN";

/** The languages the app is written in. Chinese in any of its variants reads the Simplified Chinese messages. */
export type UiLanguage = "zh" | "en";
export const languages: readonly UiLanguage[] = ["zh", "en"];

/** Gives NSH the app's messages. Call once, before the first frame. */
export function installTranslations() {
  addTranslations({ zh: { ...zh }, en: { ...en } });
}

/** Shows the app in `language`; `null` follows the user's own language again. */
export function showLanguage(language: UiLanguage | null) {
  setLocale(language);
}

/** A message of the app in the language it shows (tracked where it is read). */
export function tx(key: MessageKey, values?: Record<string, string | number>): string {
  return values ? t(key, values) : t(key);
}

/** A message in one language in particular: a resume's own words follow its language, not the app's. */
export function txIn(language: UiLanguage, key: MessageKey, values?: Record<string, string | number>): string {
  return t(key, { ...values, locale: language });
}

/** The name of a section of the resume. */
export function moduleTitle(module: string): string {
  const keys = {
    basics: "module.basics",
    summary: "module.summary",
    work: "module.work",
    education: "module.education",
    projects: "module.projects",
    skills: "module.skills",
    certificates: "module.certificates",
    languages: "module.languages",
  } as const;
  return module in keys ? tx(keys[module as keyof typeof keys]) : module;
}

/** The name of a section of the resume, in the resume's own language. */
export function moduleTitleIn(language: UiLanguage, module: string): string {
  const keys = {
    basics: "module.basics",
    summary: "module.summary",
    work: "module.work",
    education: "module.education",
    projects: "module.projects",
    skills: "module.skills",
    certificates: "module.certificates",
    languages: "module.languages",
  } as const;
  return module in keys ? txIn(language, keys[module as keyof typeof keys]) : module;
}

const templateMessages = {
  classic: { name: "template.classic.name", description: "template.classic.description" },
  serif: { name: "template.serif.name", description: "template.serif.description" },
  twocolumn: { name: "template.twocolumn.name", description: "template.twocolumn.description" },
  swiss: { name: "template.swiss.name", description: "template.swiss.description" },
  minimal: { name: "template.minimal.name", description: "template.minimal.description" },
  timeline: { name: "template.timeline.name", description: "template.timeline.description" },
} as const;

/** A template's name in the language the app shows. */
export function templateName(template: string): string {
  const key = templateMessages[template as keyof typeof templateMessages];
  return key ? tx(key.name) : template;
}

/** What makes the template its own. */
export function templateDescription(template: string): string {
  const key = templateMessages[template as keyof typeof templateMessages];
  return key ? tx(key.description) : "";
}

/** The language of the user's device: Chinese for any Chinese variant, else English. */
export function deviceLanguage(): UiLanguage {
  const preferred = localeSettings().languages;
  return preferred.some((tag) => tag.toLowerCase().startsWith("zh")) ? "zh" : "en";
}

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A day as the list shows it: without the year when it is this year's. */
export function formatDay(timestamp: number, language: UiLanguage, now = Date.now()): string {
  const date = new Date(timestamp);
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  if (language === "zh") {
    return year === new Date(now).getFullYear() ? `${month}月${day}日` : `${year}年${month}月${day}日`;
  }
  return year === new Date(now).getFullYear() ? `${monthNames[month - 1]} ${day}` : `${monthNames[month - 1]} ${day}, ${year}`;
}

/** When `timestamp` was, as a person would say it: just now, minutes, hours, a day, a date. */
export function relativeTime(timestamp: number, language: UiLanguage, now = Date.now()): string {
  const elapsed = Math.max(0, now - timestamp);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return tx("time.justNow");
  if (minutes < 60) return tx("time.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return tx("time.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return tx("time.yesterday");
  if (days < 7) return tx("time.daysAgo", { count: days });
  return formatDay(timestamp, language, now);
}
