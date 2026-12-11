// A resume: what the user writes, how it looks, and the rules of its shape.
// Nothing here knows about screens or storage, so the layout, the exports and
// the imports all work on the same thing.
import { emptyRich, richEmpty, textOf } from "./rich";
import type { RichText } from "./rich";

export type TemplateId = "classic" | "serif" | "twocolumn" | "swiss" | "minimal" | "timeline" | "compact-career" | "modern-header" | "asymmetric-sidebar";
export const templateIds: readonly TemplateId[] = ["classic", "serif", "twocolumn", "swiss", "minimal", "timeline", "compact-career", "modern-header", "asymmetric-sidebar"];

/** A font the user can set the resume in: its id, and the family list the text engine resolves. */
export interface FontOption {
  id: string;
  family: string;
  /** A serif face: the serif templates start in one. */
  serif: boolean;
  /** How far the face reaches above its baseline, as a share of its size: the font file's own measure. */
  ascent: number;
  /** How far it reaches below. */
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

/** The look of a resume, as its user sets it. It belongs to the resume, not to its template. */
export interface ResumeStyle {
  font: string;
  /** The body's size in points. */
  fontSize: number;
  /** A CSS color. */
  accent: string;
  /** A multiple of the font size. */
  lineHeight: number;
  /** The room between sections, in points. */
  sectionGap: number;
  /** The page's margins, in points. */
  margin: number;
}

/** One extra line of the head that the user named: a label and what it says, as 「微信 / wx_12345」 is. */
export interface Extra {
  label: string;
  value: string;
}

/** The most extras a head may carry: more would outweigh the page it heads. */
export const EXTRAS_LIMIT = 4;

export interface Basics {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  /** A photo as a data URL, or none. */
  avatar: string | null;
  /** Whether the head draws the photo it keeps. Hiding it changes no page but this one: the photo's data stays, and it is drawn again when the switch comes back on. */
  showAvatar: boolean;
  /** What the user adds to the head beside its fields. One with both its label and its value in is something to show; a half-written one renders nowhere. */
  extras: Entry<Extra>[];
}

export interface Work {
  company: string;
  role: string;
  location: string;
  start: string;
  end: string;
  /** Still working here: `end` is not shown. */
  current: boolean;
  /** What the person did there: points, each made as its words are (D21). */
  description: RichText;
}

export interface Education {
  school: string;
  degree: string;
  field: string;
  start: string;
  end: string;
  /** What is said of it beyond its degree: points (D21). */
  notes: RichText;
}

export interface Project {
  name: string;
  role: string;
  link: string;
  start: string;
  end: string;
  /** What the project was: points, each made as its words are (D21). */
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

/** What a module of the user's own is made of: one text, or records like work's and projects'. */
export type CustomKind = "text" | "list";

/** One record of a list module of the user's own: named and dated like a project's, what it was beside its name, its points under it. */
export interface CustomRecord {
  name: string;
  role: string;
  start: string;
  end: string;
  /** Still going on: `end` is not shown. */
  current: boolean;
  /** What is said of it: points, each made as its words are (D21). */
  description: RichText;
}

/** A module of the user's own: a text in paragraphs, or any number of records. It is a section like the built-ins are — its place, its hiding and its name riding the resume's own fields (D27). */
export interface CustomModule {
  id: string;
  kind: CustomKind;
  /** What the user calls it. A custom section names itself this: it has no name of the app's to fall back to. */
  title: string;
  /** The text kind's words (D21). */
  content: RichText;
  /** The list kind's records. */
  records: Entry<CustomRecord>[];
}

/** One record of a module that holds several: an id, so lists keep each record's identity, and its fields. */
export type Entry<T> = T & { id: string };

/** The modules that hold any number of records. Skills is a rich text of its own, as the summary is. */
export const listModules = ["work", "education", "projects", "certificates", "languages"] as const;
export type ListModule = (typeof listModules)[number];

/** The sections whose place the user sets: every one but the head, which is always first. A resume starts with them in this order. */
export const orderedModules = ["summary", "work", "education", "projects", "skills", "certificates", "languages"] as const;
export type OrderedModule = (typeof orderedModules)[number];

/** Every module of the resume, in the order a resume starts in. */
export const modules = ["basics", ...orderedModules] as const;
export type ModuleKey = (typeof modules)[number];

/** A section after the head: a built-in by its name, a module of the user's own by its id. What the resume orders, hides and names its sections by. */
export type SectionKey = OrderedModule | (string & {});

export interface Resume {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  template: TemplateId;
  style: ResumeStyle;
  basics: Basics;
  /** What the person says of themselves: paragraphs of words that may be set in bold, in italic, underlined or linked (D21). */
  summary: RichText;
  work: Entry<Work>[];
  education: Entry<Education>[];
  projects: Entry<Project>[];
  /** What the person knows: paragraphs of words that may be set as any rich text is (D21). */
  skills: RichText;
  certificates: Entry<Certificate>[];
  languages: Entry<Language>[];
  /** The modules of the user's own: a text in paragraphs, or records like work's. Their place on the page is the resume's `sectionOrder`, like every section's (D27). */
  custom: CustomModule[];
  /** The sections after the head, in the order the resume shows them: the built-ins by name, a module of the user's own by its id. */
  sectionOrder: SectionKey[];
  /** The sections kept off the page and out of every export, whatever they hold. */
  hidden: SectionKey[];
  /** What the user calls a section in place of its own name. A section names itself as its resume's language does until it has an entry here. */
  sectionTitles: Partial<Record<OrderedModule, string>>;
}

/** What each template starts a resume in. */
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

/** The range each numeric style setting may take. */
export const styleLimits = {
  fontSize: { min: 8.5, max: 14, step: 0.5 },
  lineHeight: { min: 1.15, max: 1.9, step: 0.05 },
  sectionGap: { min: 6, max: 32, step: 1 },
  margin: { min: 28, max: 80, step: 2 },
} as const;

/** The three densities a resume's type is set in with a press, from the loosest to the tightest. */
export const densityIds = ["loose", "standard", "compact"] as const;
export type Density = (typeof densityIds)[number];

/** Points to millimeters, as a margin is written on paper: one mm is these points. */
export const PT_PER_MM = 72 / 25.4;

/** A margin as the inspector takes it typed in millimeters: in points, to the hundredth. */
const marginInPoints = (mm: number) => Number((mm * PT_PER_MM).toFixed(2));

/** The numbers a density sets: the style without its font and its accent, which stay the resume's (D5). */
export type DensityStyle = Pick<ResumeStyle, "fontSize" | "lineHeight" | "sectionGap" | "margin">;

const densityNumbers = ["fontSize", "lineHeight", "sectionGap", "margin"] as const satisfies readonly (keyof DensityStyle)[];

/** What each density sets, aligned with resume readability standards (D25). */
export const densityPresets: Record<Density, DensityStyle> = {
  loose: { fontSize: 12, lineHeight: 1.5, sectionGap: 20, margin: marginInPoints(25) },
  standard: { fontSize: 10.5, lineHeight: 1.4, sectionGap: 14, margin: marginInPoints(18) },
  compact: { fontSize: 10, lineHeight: 1.3, sectionGap: 10, margin: marginInPoints(15) },
};

/**
 * Tightest readable values automatic one-page fitting will step down to: tighter
 * than `compact` so a mildly spilling résumé can fit one page without crushing
 * text unreadable, while remaining strictly inside `styleLimits`.
 */
export const readabilityLimits: DensityStyle = {
  fontSize: 9,
  lineHeight: 1.2,
  sectionGap: 8,
  margin: marginInPoints(12),
};

/** How far each of a density's numbers may be from the resume's, as a share of the density's, for the resume to still read as set in that density: a number off by this much is off the density. */
export const DENSITY_TOLERANCE = 0.15;

/** A number kept to the hundredth of a point, as a margin typed in millimeters is, lands a hair either side of the tolerance when it is exactly at it: this much of a share is that hair. */
const KEPT_TO_HUNDREDTHS = 0.001;

/** Whether a style already holds the exact numbers of `density`. */
export function hasDensityPreset(style: ResumeStyle, density: Density): boolean {
  const preset = densityPresets[density];
  return densityNumbers.every((key) => style[key] === preset[key]);
}

/**
 * The density a style reads as: the one whose every number is closer than `DENSITY_TOLERANCE` to the style's — the nearest where two are — or
 * none, where a number stands at or beyond every density's reach. It is read off the numbers and kept nowhere (D25).
 */
export function densityOf(style: ResumeStyle): Density | null {
  let match: Density | null = null;
  let nearest = Infinity;
  for (const density of densityIds) {
    const preset = densityPresets[density];
    const off = densityNumbers.map((key) => Math.abs(style[key] - preset[key]) / preset[key]);
    // One number off by the tolerance takes the density out of the question.
    if (Math.max(...off) >= DENSITY_TOLERANCE - KEPT_TO_HUNDREDTHS) continue;
    const all = off.reduce((sum, share) => sum + share, 0);
    if (all < nearest) {
      nearest = all;
      match = density;
    }
  }
  return match;
}

/** The levels of a language the app has a word for. Any other is shown as it was written. */
export const proficiencies = ["native", "fluent", "professional", "conversational", "basic"] as const;
export type Proficiency = (typeof proficiencies)[number];

/** Whether a level is one the app has a word for. */
export function isProficiency(level: string): level is Proficiency {
  return (proficiencies as readonly string[]).includes(level);
}

/** An id for a new record or resume: unique enough for one device, and short. */
export function uid(): string {
  return Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 8);
}

export const emptyBasics = (): Basics => ({ name: "", title: "", email: "", phone: "", location: "", website: "", avatar: null, showAvatar: true, extras: [] });

/** A new, empty record of a list module. */
export function emptyEntry(module: "work"): Entry<Work>;
export function emptyEntry(module: "education"): Entry<Education>;
export function emptyEntry(module: "projects"): Entry<Project>;
export function emptyEntry(module: "certificates"): Entry<Certificate>;
export function emptyEntry(module: "languages"): Entry<Language>;
// The overloads above give each module its own record type.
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

/** A new resume: empty, in the template's own style, named as asked. */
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

/** Whether a record has nothing worth showing. A record of a module of the user's own comes with no built-in module, and is asked the same way. */
export function isEntryEmpty(module: ListModule | null, entry: Entry<unknown>): boolean {
  return Object.entries(entry).every(([key, value]) => {
    if (key === "id" || key === "current") return true;
    // A rich text is asked by its words: its blocks are not strings, and one with words in it is something to show.
    if (key === "description" || key === "notes") return richEmpty(value as unknown as RichText);
    if (Array.isArray(value)) return value.every(blank);
    return blank(value);
  });
}

/** A new, empty record of a list module of the user's own: named and dated like a project's, its points beside it. */
export function emptyCustomRecord(): Entry<CustomRecord> {
  return { id: uid(), name: "", role: "", start: "", end: "", current: false, description: emptyRich() };
}

/** The module of the user's own that a section key names, or none: a built-in names none. */
export function customModuleOf(resume: Pick<Resume, "custom">, key: SectionKey): CustomModule | undefined {
  return resume.custom.find((module) => module.id === key);
}

/** Whether a module has nothing to show: an empty optional module stays off the resume. */
export function isModuleEmpty(resume: Resume, module: SectionKey): boolean {
  const own = customModuleOf(resume, module);
  if (own) return own.kind === "text" ? richEmpty(own.content) : own.records.every((record) => isEntryEmpty(null, record));
  // A key that names no section — a module thrown away, an id a damaged file carried — has nothing to show.
  if (!(modules as readonly string[]).includes(module)) return true;
  switch (module as ModuleKey) {
    case "basics": {
      const { name, title, email, phone, location, website, avatar, extras } = resume.basics;
      // An extra is something to show only with both its label and its value in: a half-written one renders nowhere, so it is nothing.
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

/** Whether the resume has nothing to show at all: a word in a module of the user's own is as much a word as any other's. */
export function isResumeEmpty(resume: Resume): boolean {
  return modules.every((module) => isModuleEmpty(resume, module)) && resume.custom.every((own) => isModuleEmpty(resume, own.id));
}

/**
 * The sections after the head, in the order the resume shows them: as `sectionOrder` has them, then any it
 * leaves out — the built-ins where a resume starts them, a module of the user's own in the order it was
 * made. One named twice stands where it was first named, and one that names nothing stands nowhere.
 */
export function sectionOrderOf(resume: Pick<Resume, "sectionOrder" | "custom">): SectionKey[] {
  const known: SectionKey[] = [...orderedModules, ...resume.custom.map((module) => module.id)];
  const placed = (resume.sectionOrder ?? []).filter((module, at) => known.includes(module) && (resume.sectionOrder ?? []).indexOf(module) === at);
  return [...placed, ...orderedModules.filter((module) => !placed.includes(module)), ...resume.custom.map((module) => module.id).filter((id) => !placed.includes(id))];
}

/** Whether a section is kept off the page and out of every export, whatever it holds. The head never is. */
export function isHidden(resume: Pick<Resume, "hidden">, module: SectionKey): boolean {
  return (resume.hidden ?? []).some((hidden) => hidden === module);
}

/** Whether a section reaches the page and the exports: it is not hidden, and it has something to show. */
export function showsSection(resume: Resume, module: SectionKey): boolean {
  return !isHidden(resume, module) && !isModuleEmpty(resume, module);
}

/** The family list a resume's text is set in. */
export function fontFamily(style: ResumeStyle): string {
  return fonts.find((font) => font.id === style.font)?.family ?? fonts[0].family;
}

/** Whether `text` reads as an email address. */
export function isEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
}

/** Whether `text` reads as a web address; a bare domain does too. */
export function isUrl(text: string): boolean {
  const value = text.trim();
  return /^https?:\/\/\S+\.\S+/.test(value) || /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(value);
}

/** The link to open for a website the user wrote with or without its scheme. */
export function toUrl(text: string): string {
  return /^https?:\/\//.test(text.trim()) ? text.trim() : `https://${text.trim()}`;
}

/** Whether `text` is a date as the fields take them: a month, `2024-06`, or a year alone, `2024`. */
export function isMonth(text: string): boolean {
  if (/^\d{4}$/.test(text)) return true;
  if (!/^\d{4}-\d{2}$/.test(text)) return false;
  const month = Number(text.slice(5));
  return month >= 1 && month <= 12;
}

/** A date for people: `2024-06` is `Jun 2024` in English and `2024年6月` in Chinese; a year alone is itself. */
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

/** The months a resume's own language writes dates in: `numeric` unless every text is plainly English. */
export function dateStyleOf(resume: Resume): "zh" | "en" {
  const text = [
    resume.basics.name,
    resume.basics.title,
    // The head's extras are words of the page as any section's are: 「微信」 written in Chinese makes the dates Chinese.
    ...resume.basics.extras.flatMap((extra) => [extra.label, extra.value]),
    textOf(resume.summary),
    ...resume.work.flatMap((entry) => [entry.company, entry.role, textOf(entry.description)]),
    // The words of the modules of the user's own say the language as a built-in section's do: they may be all the words a resume has.
    ...resume.custom.flatMap((own) => [own.title, textOf(own.content), ...own.records.flatMap((record) => [record.name, record.role, textOf(record.description)])]),
  ].join(" ");
  return /[\u3400-\u9fff]/.test(text) ? "zh" : "en";
}

/** A file name for the resume: its name, without what a file name can't hold. */
export function fileStem(name: string): string {
  const stem = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  return stem || "resume";
}
