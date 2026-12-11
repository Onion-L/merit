// A resume as a file: the JSON backup a user keeps and restores, and the
// reading-back of what was saved, which may be older or damaged.
import { bulletRich, emptyRich, legacyRich, richOfJson } from "./rich";
import { createResume, EXTRAS_LIMIT, fonts, orderedModules, sectionOrderOf, styleLimits, templateIds, uid } from "./resume";
import type { RichText } from "./rich";
import type { CustomModule, CustomRecord, Entry, OrderedModule, Resume, SectionKey, TemplateId } from "./resume";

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

/**
 * A rich text as a file or the saved library holds it. A summary from before
 * it was one is a string, with what it set in bold beside it under
 * `summaryBold`; both are read as the rich text they meant.
 */
const rich = (value: unknown, bold?: unknown): RichText => (Array.isArray(value) ? (richOfJson(value) ?? emptyRich()) : legacyRich(text(value), bold));

/**
 * A text of points as a file or the saved library holds it: a description or
 * a note. A list of strings, as files from before kept a description, and a
 * string, as they kept a note, are read as points, a string each, a break in
 * a string and all: the page set each as one point then, and goes on doing so.
 */
const points = (value: unknown): RichText => {
  if (!Array.isArray(value)) return bulletRich([text(value)]);
  return value.some((item) => typeof item === "string") ? bulletRich(lines(value)) : (richOfJson(value) ?? emptyRich());
};

/**
 * Skills as a file or the saved library holds them: a rich text now, and, in a
 * file from before, records of a name and a level — a point each, the level
 * after a dash, as the page printed them.
 */
const skillsOf = (value: unknown): RichText => {
  // A record is an object with fields; a block of a text keeps its words in `runs`.
  if (Array.isArray(value) && value.some((item) => isObject(item) && !Array.isArray(item.runs))) {
    const lines = value.filter(isObject).map((fields) => [text(fields.name).trim(), text(fields.level).trim()].filter(Boolean).join(" — "));
    return bulletRich(lines);
  }
  return rich(value);
};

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

/** The sections a file names among the resume's own — the built-ins and the modules of the user's it carries — each once, in its order: what it names that is no section is dropped. */
function sections(value: unknown, own: readonly string[]): SectionKey[] {
  const named = lines(value);
  return named.filter((module, at) => ((orderedModules as readonly string[]).includes(module) || own.includes(module)) && named.indexOf(module) === at) as SectionKey[];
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
  // The photo's switch: a file from before the head knew of it, and one that says nothing boolean, reads as shown.
  const showAvatar = typeof basics.showAvatar === "boolean" ? basics.showAvatar : true;
  // The head's extras: each with its id, as every record's — two that share an id would be edited as one — and no more than the head may carry.
  const extras = records(basics.extras, (f) => ({ label: text(f.label), value: text(f.value) })).slice(0, EXTRAS_LIMIT);
  // A font the app does not have gives way to the template's own, as an unknown template gives way to `classic`.
  const font = fonts.find((candidate) => candidate.id === style.font);
  // The modules of the user's own: each with its id, as the records of one are — two that share an id would be edited as one — and
  // a kind that is no kind read as a text, its words and its records read as the file holds them.
  const custom = records(value.custom, (f): Omit<CustomModule, "id"> => ({
    kind: f.kind === "list" ? "list" : "text",
    title: text(f.title),
    content: rich(f.content),
    records: records(f.records, (r): Omit<CustomRecord, "id"> => ({
      name: text(r.name),
      role: text(r.role),
      start: text(r.start),
      end: text(r.end),
      current: flag(r.current),
      description: points(r.description),
    })),
  }));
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
      showAvatar,
      extras,
    },
    summary: rich(value.summary, value.summaryBold),
    work: records(value.work, (f) => ({
      company: text(f.company),
      role: text(f.role),
      location: text(f.location),
      start: text(f.start),
      end: text(f.end),
      current: flag(f.current),
      description: points(f.description),
    })),
    education: records(value.education, (f) => ({
      school: text(f.school),
      degree: text(f.degree),
      field: text(f.field),
      start: text(f.start),
      end: text(f.end),
      notes: points(f.notes),
    })),
    projects: records(value.projects, (f) => ({
      name: text(f.name),
      role: text(f.role),
      link: text(f.link),
      start: text(f.start),
      end: text(f.end),
      description: points(f.description),
    })),
    skills: skillsOf(value.skills),
    certificates: records(value.certificates, (f) => ({ name: text(f.name), issuer: text(f.issuer), date: text(f.date) })),
    languages: records(value.languages, (f) => ({ name: text(f.name), proficiency: text(f.proficiency) })),
    custom,
    // A file from before the sections had an order, a hiding or names of their own has none of them: its resume shows them as one
    // starts. A file of this one keeps the order and the hiding of its own modules too; an id that names no section is dropped.
    sectionOrder: sectionOrderOf({ sectionOrder: sections(value.sectionOrder, custom.map((module) => module.id)), custom }),
    hidden: sections(value.hidden, custom.map((module) => module.id)),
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
