// A resume as a file: the JSON backup a user keeps and restores, and the
// reading-back of what was saved, which may be older or damaged.
import { tidySpans } from "./bold";
import { createResume, fonts, orderedModules, sectionOrderOf, styleLimits, templateIds, uid } from "./resume";
import type { Entry, OrderedModule, Resume, Span, TemplateId } from "./resume";

export const BACKUP_FORMAT = "merit-resume";
export const BACKUP_VERSION = 1;

/** Why a file could not become a resume. */
export type DataProblem = "unsupported" | "corrupt" | "scanned" | "tooLarge" | "docx";

export class DataError extends Error {
  constructor(public readonly problem: DataProblem, detail?: string) {
    super(detail ?? problem);
    this.name = "DataError";
  }
}

interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  resume: Resume;
}

/** The resume as the text of its backup file. */
export function toBackup(resume: Resume): string {
  const file: BackupFile = { format: BACKUP_FORMAT, version: BACKUP_VERSION, resume };
  return JSON.stringify(file, null, 2);
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const lines = (value: unknown): string[] => (Array.isArray(value) ? value.filter((line): line is string => typeof line === "string") : []);
const flag = (value: unknown): boolean => value === true;

/** What a file says a text sets in bold: each run as two whole numbers, where it starts and where it ends. What is not that is no run. */
const spans = (value: unknown): Span[] =>
  Array.isArray(value)
    ? value.filter((span): span is Span => Array.isArray(span) && span.length === 2 && span.every((at) => typeof at === "number" && Number.isInteger(at)))
    : [];

/**
 * A module's records: each with its id, or a new one where the file lost it
 * or gives one twice (two records that share an id would be edited as one).
 */
function records<T>(value: unknown, read: (fields: Record<string, unknown>) => T): Entry<T>[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  return value.filter(isObject).map((fields) => {
    const written = text(fields.id);
    const id = written && !ids.has(written) ? written : uid();
    ids.add(id);
    return { ...read(fields), id };
  });
}

/** Whether a style value is of its kind, clamped to the range the app lets a user set. */
function number(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

/** The sections a file names among a list of them, each once, in its order: what it names that is no section is dropped. */
function sections(value: unknown): OrderedModule[] {
  const named = lines(value);
  return named.filter((module, at) => (orderedModules as readonly string[]).includes(module) && named.indexOf(module) === at) as OrderedModule[];
}

/** What the file calls its sections in place of their own names. A name that is nothing but space is none. */
function titles(value: unknown): Resume["sectionTitles"] {
  const titles: Resume["sectionTitles"] = {};
  if (isObject(value)) {
    for (const module of orderedModules) {
      const own = text(value[module]).trim();
      if (own !== "") titles[module] = own;
    }
  }
  return titles;
}

/**
 * Reads a resume out of what a file or the saved library holds. It keeps what
 * it can read and replaces the rest with empty values, so a resume written by
 * an older version, or one field gone bad, costs the user that field and not
 * the resume. `null` when there is no resume here at all.
 */
export function coerceResume(value: unknown): Resume | null {
  if (!isObject(value)) return null;
  const template: TemplateId = templateIds.includes(value.template as TemplateId) ? (value.template as TemplateId) : "classic";
  const resume = createResume({ name: text(value.name) || "Untitled", template });
  const basics = isObject(value.basics) ? value.basics : {};
  const style = isObject(value.style) ? value.style : {};
  const avatar = typeof basics.avatar === "string" && /^data:image\//.test(basics.avatar) ? basics.avatar : null;
  const summary = text(value.summary);
  // A font the app does not have gives way to the template's own, as an unknown template gives way to `classic`.
  const font = fonts.find((candidate) => candidate.id === style.font);
  return {
    id: text(value.id) || resume.id,
    name: text(value.name) || "Untitled",
    createdAt: number(value.createdAt, Date.now(), 0, Number.MAX_SAFE_INTEGER),
    updatedAt: number(value.updatedAt, Date.now(), 0, Number.MAX_SAFE_INTEGER),
    template,
    style: {
      font: font?.id ?? resume.style.font,
      fontSize: number(style.fontSize, resume.style.fontSize, styleLimits.fontSize.min, styleLimits.fontSize.max),
      accent: /^#[0-9a-f]{6}$/i.test(text(style.accent)) ? text(style.accent) : resume.style.accent,
      lineHeight: number(style.lineHeight, resume.style.lineHeight, styleLimits.lineHeight.min, styleLimits.lineHeight.max),
      sectionGap: number(style.sectionGap, resume.style.sectionGap, styleLimits.sectionGap.min, styleLimits.sectionGap.max),
      margin: number(style.margin, resume.style.margin, styleLimits.margin.min, styleLimits.margin.max),
    },
    basics: {
      name: text(basics.name),
      title: text(basics.title),
      email: text(basics.email),
      phone: text(basics.phone),
      location: text(basics.location),
      website: text(basics.website),
      avatar,
    },
    summary,
    // A file from before the summary had bold has none of it; a run that reaches past the text it was written for ends where the text does.
    summaryBold: tidySpans(summary, spans(value.summaryBold)),
    work: records(value.work, (f) => ({
      company: text(f.company),
      role: text(f.role),
      location: text(f.location),
      start: text(f.start),
      end: text(f.end),
      current: flag(f.current),
      description: lines(f.description),
    })),
    education: records(value.education, (f) => ({
      school: text(f.school),
      degree: text(f.degree),
      field: text(f.field),
      start: text(f.start),
      end: text(f.end),
      notes: text(f.notes),
    })),
    projects: records(value.projects, (f) => ({
      name: text(f.name),
      role: text(f.role),
      link: text(f.link),
      start: text(f.start),
      end: text(f.end),
      description: lines(f.description),
    })),
    skills: records(value.skills, (f) => ({ name: text(f.name), level: text(f.level) })),
    certificates: records(value.certificates, (f) => ({ name: text(f.name), issuer: text(f.issuer), date: text(f.date) })),
    languages: records(value.languages, (f) => ({ name: text(f.name), proficiency: text(f.proficiency) })),
    // A file from before the sections had an order, a hiding or names of their own has none of them: its resume shows them as one starts.
    sectionOrder: sectionOrderOf({ sectionOrder: sections(value.sectionOrder) }),
    hidden: sections(value.hidden),
    sectionTitles: titles(value.sectionTitles),
  };
}

/** Reads a resume's backup file. A file that is not one throws `DataError`. */
export function parseBackup(source: string): Resume {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new DataError("corrupt", "not JSON");
  }
  if (!isObject(parsed)) throw new DataError("corrupt", "not an object");
  // A resume saved as plain JSON is taken as it is; the app's own backup wraps it.
  const inner = isObject(parsed.resume) && parsed.format === BACKUP_FORMAT ? parsed.resume : parsed;
  if (parsed.format !== undefined && parsed.format !== BACKUP_FORMAT) throw new DataError("unsupported", `format ${String(parsed.format)}`);
  const resume = coerceResume(inner);
  if (!resume) throw new DataError("corrupt", "no resume");
  return resume;
}
