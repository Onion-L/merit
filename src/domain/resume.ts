import { emptyRich, richEmpty, textOf } from "./rich";
import type { RichText } from "./rich";

export type TemplateId = "classic" | "serif" | "twocolumn" | "swiss" | "minimal" | "timeline" | "compact-career" | "modern-header" | "asymmetric-sidebar";
export const templateIds: readonly TemplateId[] = ["classic", "serif", "twocolumn", "swiss", "minimal", "timeline", "compact-career", "modern-header", "asymmetric-sidebar"];

export interface FontOption {
  id: string;
  family: string;
  serif: boolean;
  ascent: number;
  descent: number;
}

export const fonts: readonly FontOption[] = [
  { id: "inter", family: "Inter, sans-serif", serif: false, ascent: 0.969, descent: 0.241 },
  { id: "system", family: "system-ui", serif: false, ascent: 0.952, descent: 0.213 },
  { id: "helvetica", family: "'Helvetica Neue', 'PingFang SC', sans-serif", serif: false, ascent: 0.952, descent: 0.213 },
  { id: "avenir", family: "'Avenir Next', 'PingFang SC', sans-serif", serif: false, ascent: 0.952, descent: 0.213 },
  { id: "georgia", family: "Georgia, 'Songti SC', serif", serif: true, ascent: 0.917, descent: 0.219 },
  { id: "times", family: "'Times New Roman', 'Songti SC', serif", serif: true, ascent: 0.891, descent: 0.216 },
];

export interface ResumeStyle {
  font: string;
  fontSize: number;
  accent: string;
  lineHeight: number;
  sectionGap: number;
  margin: number;
}

export interface Extra {
  label: string;
  value: string;
}

export const EXTRAS_LIMIT = 4;

export interface Basics {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  avatar: string | null;
  showAvatar: boolean;
  extras: Entry<Extra>[];
}

export interface Work {
  company: string;
  role: string;
  location: string;
  start: string;
  end: string;
  current: boolean;
  description: RichText;
}

export interface Education {
  school: string;
  degree: string;
  field: string;
  start: string;
  end: string;
  notes: RichText;
}

export interface Project {
  name: string;
  role: string;
  link: string;
  start: string;
  end: string;
  description: RichText;
}

export interface Certificate {
  name: string;
  issuer: string;
  date: string;
}

export interface Language {
  name: string;
  proficiency: string;
}

export type CustomKind = "text" | "list";

export interface CustomRecord {
  name: string;
  role: string;
  start: string;
  end: string;
  current: boolean;
  description: RichText;
}

export interface CustomModule {
  id: string;
  kind: CustomKind;
  title: string;
  content: RichText;
  records: Entry<CustomRecord>[];
}

export type Entry<T> = T & { id: string };

export const listModules = ["work", "education", "projects", "certificates", "languages"] as const;
export type ListModule = (typeof listModules)[number];

export const orderedModules = ["summary", "work", "education", "projects", "skills", "certificates", "languages"] as const;
export type OrderedModule = (typeof orderedModules)[number];

export const modules = ["basics", ...orderedModules] as const;
export type ModuleKey = (typeof modules)[number];

export type SectionKey = OrderedModule | (string & {});

export interface Resume {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  template: TemplateId;
  style: ResumeStyle;
  basics: Basics;
  summary: RichText;
  work: Entry<Work>[];
  education: Entry<Education>[];
  projects: Entry<Project>[];
  skills: RichText;
  certificates: Entry<Certificate>[];
  languages: Entry<Language>[];
  custom: CustomModule[];
  sectionOrder: SectionKey[];
  hidden: SectionKey[];
  sectionTitles: Partial<Record<OrderedModule, string>>;
}

export const templateDefaults: Record<TemplateId, { font: string; accent: string }> = {
  classic: { font: "inter", accent: "#1F1F1F" },
  serif: { font: "georgia", accent: "#2F5D50" },
  twocolumn: { font: "inter", accent: "#2563EB" },
  swiss: { font: "helvetica", accent: "#1F1F1F" },
  minimal: { font: "inter", accent: "#4B5563" },
  timeline: { font: "inter", accent: "#2563EB" },
  "compact-career": { font: "inter", accent: "#334155" },
  "modern-header": { font: "inter", accent: "#0F766E" },
  "asymmetric-sidebar": { font: "avenir", accent: "#4F46E5" },
};

export const defaultStyle: ResumeStyle = {
  ...templateDefaults.classic,
  fontSize: 10.5,
  lineHeight: 1.4,
  sectionGap: 14,
  margin: 48,
};

export const styleLimits = {
  fontSize: { min: 8.5, max: 14, step: 0.5 },
  lineHeight: { min: 1.15, max: 1.9, step: 0.05 },
  sectionGap: { min: 6, max: 32, step: 1 },
  margin: { min: 28, max: 80, step: 2 },
} as const;

export const densityIds = ["loose", "standard", "compact"] as const;
export type Density = (typeof densityIds)[number];

export const PT_PER_MM = 72 / 25.4;

const marginInPoints = (mm: number) => Number((mm * PT_PER_MM).toFixed(2));

export type DensityStyle = Pick<ResumeStyle, "fontSize" | "lineHeight" | "sectionGap" | "margin">;

const densityNumbers = ["fontSize", "lineHeight", "sectionGap", "margin"] as const satisfies readonly (keyof DensityStyle)[];

export const densityPresets: Record<Density, DensityStyle> = {
  loose: { fontSize: 12, lineHeight: 1.5, sectionGap: 20, margin: marginInPoints(25) },
  standard: { fontSize: 10.5, lineHeight: 1.4, sectionGap: 14, margin: marginInPoints(18) },
  compact: { fontSize: 10, lineHeight: 1.3, sectionGap: 10, margin: marginInPoints(15) },
};

export const readabilityLimits: DensityStyle = {
  fontSize: 9,
  lineHeight: 1.2,
  sectionGap: 8,
  margin: marginInPoints(12),
};

export const DENSITY_TOLERANCE = 0.15;

const KEPT_TO_HUNDREDTHS = 0.001;

export function hasDensityPreset(style: ResumeStyle, density: Density): boolean {
  const preset = densityPresets[density];
  return densityNumbers.every((key) => style[key] === preset[key]);
}

export function densityOf(style: ResumeStyle): Density | null {
  let match: Density | null = null;
  let nearest = Infinity;
  for (const density of densityIds) {
    const preset = densityPresets[density];
    const off = densityNumbers.map((key) => Math.abs(style[key] - preset[key]) / preset[key]);
    if (Math.max(...off) >= DENSITY_TOLERANCE - KEPT_TO_HUNDREDTHS) continue;
    const all = off.reduce((sum, share) => sum + share, 0);
    if (all < nearest) {
      nearest = all;
      match = density;
    }
  }
  return match;
}

export const proficiencies = ["native", "fluent", "professional", "conversational", "basic"] as const;
export type Proficiency = (typeof proficiencies)[number];

export function isProficiency(level: string): level is Proficiency {
  return (proficiencies as readonly string[]).includes(level);
}

export function uid(): string {
  return Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 8);
}

export const emptyBasics = (): Basics => ({ name: "", title: "", email: "", phone: "", location: "", website: "", avatar: null, showAvatar: true, extras: [] });

export function emptyEntry(module: "work"): Entry<Work>;
export function emptyEntry(module: "education"): Entry<Education>;
export function emptyEntry(module: "projects"): Entry<Project>;
export function emptyEntry(module: "certificates"): Entry<Certificate>;
export function emptyEntry(module: "languages"): Entry<Language>;
export function emptyEntry(module: ListModule): Entry<any> {
  switch (module) {
    case "work":
      return { id: uid(), company: "", role: "", location: "", start: "", end: "", current: false, description: emptyRich() };
    case "education":
      return { id: uid(), school: "", degree: "", field: "", start: "", end: "", notes: emptyRich() };
    case "projects":
      return { id: uid(), name: "", role: "", link: "", start: "", end: "", description: emptyRich() };
    case "certificates":
      return { id: uid(), name: "", issuer: "", date: "" };
    case "languages":
      return { id: uid(), name: "", proficiency: "" };
  }
}

export function createResume(options: { name: string; template: TemplateId; style?: Partial<ResumeStyle>; now?: number }): Resume {
  const now = options.now ?? Date.now();
  const defaults = templateDefaults[options.template];
  return {
    id: uid(),
    name: options.name,
    createdAt: now,
    updatedAt: now,
    template: options.template,
    style: { ...defaultStyle, font: defaults.font, accent: defaults.accent, ...options.style },
    basics: emptyBasics(),
    summary: emptyRich(),
    work: [],
    education: [],
    projects: [],
    skills: emptyRich(),
    certificates: [],
    languages: [],
    custom: [],
    sectionOrder: [...orderedModules],
    hidden: [],
    sectionTitles: {},
  };
}

const blank = (value: unknown) => typeof value !== "string" || value.trim() === "";

export function isEntryEmpty(module: ListModule | null, entry: Entry<unknown>): boolean {
  return Object.entries(entry).every(([key, value]) => {
    if (key === "id" || key === "current") return true;
    if (key === "description" || key === "notes") return richEmpty(value as unknown as RichText);
    if (Array.isArray(value)) return value.every(blank);
    return blank(value);
  });
}

export function emptyCustomRecord(): Entry<CustomRecord> {
  return { id: uid(), name: "", role: "", start: "", end: "", current: false, description: emptyRich() };
}

export function customModuleOf(resume: Pick<Resume, "custom">, key: SectionKey): CustomModule | undefined {
  return resume.custom.find((module) => module.id === key);
}

export function isModuleEmpty(resume: Resume, module: SectionKey): boolean {
  const own = customModuleOf(resume, module);
  if (own) return own.kind === "text" ? richEmpty(own.content) : own.records.every((record) => isEntryEmpty(null, record));
  if (!(modules as readonly string[]).includes(module)) return true;
  switch (module as ModuleKey) {
    case "basics": {
      const { name, title, email, phone, location, website, avatar, extras } = resume.basics;
      const said = extras.some((extra) => !blank(extra.label) && !blank(extra.value));
      return !said && [name, title, email, phone, location, website].every(blank) && (avatar === null || blank(avatar));
    }
    case "summary":
      return richEmpty(resume.summary);
    case "skills":
      return richEmpty(resume.skills);
    default:
      return resume[module as ListModule].every((entry) => isEntryEmpty(module as ListModule, entry));
  }
}

export function isResumeEmpty(resume: Resume): boolean {
  return modules.every((module) => isModuleEmpty(resume, module)) && resume.custom.every((own) => isModuleEmpty(resume, own.id));
}

export function sectionOrderOf(resume: Pick<Resume, "sectionOrder" | "custom">): SectionKey[] {
  const known: SectionKey[] = [...orderedModules, ...resume.custom.map((module) => module.id)];
  const placed = (resume.sectionOrder ?? []).filter((module, at) => known.includes(module) && (resume.sectionOrder ?? []).indexOf(module) === at);
  return [...placed, ...orderedModules.filter((module) => !placed.includes(module)), ...resume.custom.map((module) => module.id).filter((id) => !placed.includes(id))];
}

export function isHidden(resume: Pick<Resume, "hidden">, module: SectionKey): boolean {
  return (resume.hidden ?? []).some((hidden) => hidden === module);
}

export function showsSection(resume: Resume, module: SectionKey): boolean {
  return !isHidden(resume, module) && !isModuleEmpty(resume, module);
}

export function fontFamily(style: ResumeStyle): string {
  return fonts.find((font) => font.id === style.font)?.family ?? fonts[0].family;
}

export function isEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
}

export function isUrl(text: string): boolean {
  const value = text.trim();
  return /^https?:\/\/\S+\.\S+/.test(value) || /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(value);
}

export function toUrl(text: string): string {
  return /^https?:\/\//.test(text.trim()) ? text.trim() : `https://${text.trim()}`;
}

export function isMonth(text: string): boolean {
  if (/^\d{4}$/.test(text)) return true;
  if (!/^\d{4}-\d{2}$/.test(text)) return false;
  const month = Number(text.slice(5));
  return month >= 1 && month <= 12;
}

export function formatMonth(text: string, language: "zh" | "en", style: "numeric" | "long" = "long"): string {
  if (!isMonth(text)) return text.trim();
  if (/^\d{4}$/.test(text)) return language === "zh" ? `${text}年` : text;
  const year = text.slice(0, 4);
  const month = Number(text.slice(5));
  if (language === "zh") return style === "numeric" ? `${year}.${month}` : `${year}年${month}月`;
  if (style === "numeric") return `${month}/${year}`;
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[month - 1]} ${year}`;
}

export function dateStyleOf(resume: Resume): "zh" | "en" {
  const text = [
    resume.basics.name,
    resume.basics.title,
    ...resume.basics.extras.flatMap((extra) => [extra.label, extra.value]),
    textOf(resume.summary),
    ...resume.work.flatMap((entry) => [entry.company, entry.role, textOf(entry.description)]),
    ...resume.custom.flatMap((own) => [own.title, textOf(own.content), ...own.records.flatMap((record) => [record.name, record.role, textOf(record.description)])]),
  ].join(" ");
  return /[\u3400-\u9fff]/.test(text) ? "zh" : "en";
}

export function fileStem(name: string): string {
  const stem = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  return stem || "resume";
}
