import { addTranslations, setLocale, t } from "nsh/i18n";
import { localeSettings } from "nsh";
import type { ModuleKey, TemplateId } from "../domain/resume";
import { en } from "./en";
import { zh } from "./zh-CN";
import type { MessageKey } from "./zh-CN";

export type { MessageKey } from "./zh-CN";

export type UiLanguage = "zh" | "en";

export function installTranslations() {
  addTranslations({ zh: { ...zh }, en: { ...en } });
}

export function showLanguage(language: UiLanguage | null) {
  setLocale(language);
}

export function tx(key: MessageKey, values?: Record<string, string | number>): string {
  return values ? t(key, values) : t(key);
}

export function txIn(language: UiLanguage, key: MessageKey, values?: Record<string, string | number>): string {
  return t(key, { ...values, locale: language });
}

const moduleKeys = {
  basics: "module.basics",
  summary: "module.summary",
  work: "module.work",
  education: "module.education",
  projects: "module.projects",
  skills: "module.skills",
  certificates: "module.certificates",
  languages: "module.languages",
} as const satisfies Record<ModuleKey, MessageKey>;

export function moduleTitleIn(language: UiLanguage, module: string): string {
  const key = moduleKeys[module as ModuleKey];
  return key ? txIn(language, key) : module;
}

export function moduleTitle(module: string): string {
  const key = moduleKeys[module as ModuleKey];
  return key ? tx(key) : module;
}

export function sectionTitleIn(language: UiLanguage, module: string, titles: Readonly<Partial<Record<string, string>>> = {}): string {
  return titles[module]?.trim() || moduleTitleIn(language, module);
}

const templateMessages: Record<TemplateId, { name: MessageKey; description: MessageKey }> = {
  classic: { name: "template.classic.name", description: "template.classic.description" },
  serif: { name: "template.serif.name", description: "template.serif.description" },
  twocolumn: { name: "template.twocolumn.name", description: "template.twocolumn.description" },
  swiss: { name: "template.swiss.name", description: "template.swiss.description" },
  minimal: { name: "template.minimal.name", description: "template.minimal.description" },
  timeline: { name: "template.timeline.name", description: "template.timeline.description" },
  "compact-career": { name: "template.compact-career.name", description: "template.compact-career.description" },
  "modern-header": { name: "template.modern-header.name", description: "template.modern-header.description" },
  "asymmetric-sidebar": { name: "template.asymmetric-sidebar.name", description: "template.asymmetric-sidebar.description" },
};

export function templateName(template: string): string {
  const messages = templateMessages[template as TemplateId];
  return messages ? tx(messages.name) : template;
}

export function templateDescription(template: string): string {
  const messages = templateMessages[template as TemplateId];
  return messages ? tx(messages.description) : "";
}

export function deviceLanguage(): UiLanguage {
  const preferred = localeSettings().languages;
  return preferred.some((tag) => tag.toLowerCase().startsWith("zh")) ? "zh" : "en";
}

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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

export function relativeTime(timestamp: number, language: UiLanguage, now = Date.now()): string {
  const elapsed = Math.max(0, now - timestamp);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return txIn(language, "time.justNow");
  if (minutes < 60) return txIn(language, "time.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return txIn(language, "time.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return txIn(language, "time.yesterday");
  if (days < 7) return txIn(language, "time.daysAgo", { count: days });
  return formatDay(timestamp, language, now);
}
