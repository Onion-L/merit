// A resume as Markdown, and Markdown as a resume: the plain-text way to keep
// a resume's content, and the common ground of most tools that make one.
import { DataError } from "../domain/backup";
import { customModuleOf, dateStyleOf, defaultStyle, emptyBasics, formatMonth, isEntryEmpty, isUrl, proficiencies, sectionOrderOf, showsSection, uid } from "../domain/resume";
import type { CustomModule, ListModule, OrderedModule, Resume } from "../domain/resume";
import { emptyRich, numbersOf, richEmpty, tidyRich } from "../domain/rich";
import type { ListKind, RichBlock, RichText } from "../domain/rich";
import { sectionTitleIn, txIn } from "../i18n";
import { blockAsMarkdown, markdownRuns } from "./inline";

/** What a section is called in Markdown, in both languages an importer meets. */
const sectionTitles: Record<string, readonly string[]> = {
  summary: ["summary", "personal summary", "about", "profile", "objective", "个人简介", "个人总结", "自我评价", "简介", "关于我", "求职意向"],
  work: ["experience", "work experience", "employment", "work history", "professional experience", "工作经历", "工作经验", "实习经历", "职业经历"],
  education: ["education", "educational background", "academic background", "教育经历", "教育背景", "学历"],
  projects: ["projects", "project experience", "personal projects", "项目经历", "项目经验", "项目"],
  skills: ["skills", "technical skills", "core skills", "competencies", "技能", "专业技能", "技能特长", "核心技能"],
  certificates: ["certificates", "certifications", "awards", "证书", "资格证书", "荣誉奖项", "获奖"],
  languages: ["languages", "language skills", "语言能力", "语言", "语言技能"],
};

const normalize = (text: string) => text.toLowerCase().replace(/[*_#]/g, " ").replace(/\s+/g, " ").trim();

/** A plural `s` off each word that could have one, so that "Skills" and "Skill", "Experiences" and "Experience" are one heading. */
const singular = (text: string) => text.replace(/\b([a-z]{3,})s\b/g, "$1");

/** Whether the rest of a heading may follow a section's name: nothing, or a separator, as in "& awards", "and certifications", "（技能）". */
const followed = (rest: string) => rest === "" || /^[\s&/、,，(（:：–-]/.test(rest);

/** Which section a Markdown heading names. */
export function sectionOfHeading(title: string): keyof typeof sectionTitles | null {
  const key = singular(normalize(title));
  for (const [module, titles] of Object.entries(sectionTitles)) {
    for (const candidate of titles.map(singular)) {
      if (key === candidate || (key.startsWith(candidate) && followed(key.slice(candidate.length)))) return module as keyof typeof sectionTitles;
    }
  }
  return null;
}

const month = (value: string, language: "zh" | "en") => formatMonth(value, language);

function period(start: string, end: string, current: boolean, language: "zh" | "en"): string {
  const from = month(start, language);
  const to = current ? (language === "zh" ? "至今" : "Present") : month(end, language);
  return from && to ? `${from} – ${to}` : from || to;
}

const clean = (text: string) => text.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * The resume as Markdown: its sections in the order the resume shows them,
 * each under the name the resume prints for it, each record under its own
 * heading, each point a bullet. Written in the resume's own language, as its
 * page is; what is hidden or empty is left out, as it is off the page.
 */
export function toMarkdown(resume: Resume, language: "zh" | "en" = dateStyleOf(resume)): string {
  const basics = resume.basics;
  const out: string[] = [];
  const title = (module: OrderedModule, level: number) => `${"#".repeat(level)} ${sectionTitleIn(language, module, resume.sectionTitles)}`;
  // A resume not yet named has no name here either: a word in its place would be read as the person's on the way back in.
  if (basics.name.trim()) out.push(`# ${clean(basics.name)}`);
  if (basics.title.trim()) out.push("", clean(basics.title));
  const ways = [basics.email, basics.phone, basics.location, basics.website].map(clean).filter(Boolean);
  if (ways.length > 0) out.push("", ways.join(" · "));
  // What the user added to the head beside its fields: a line a pair, said as the resume's language says a label and its
  // value. A pair with a side empty is written nowhere, as it is rendered nowhere.
  const colon = language === "zh" ? "：" : ": ";
  for (const extra of basics.extras) {
    if (!clean(extra.label) || !clean(extra.value)) continue;
    out.push(`${clean(extra.label)}${colon}${clean(extra.value)}`);
  }
  /**
   * A rich text's blocks as Markdown lines, in the marks of its words and the list it keeps: a bullet under `- `, an item of a
   * numbered list under the number its list gives it, and a paragraph as it is — or, in a record's points, under `- ` too. A line
   * stands two spaces in for each level of a list; a break in it is a backslash at the line's end, the line under it as far in as
   * the item's words. A block that is no point is a bullet in a record's points: on the way back in, a line of a record that is no
   * bullet is read as its role, its place or its time where it can be, and a bullet is read as a point.
   */
  const listed = (rich: RichText, all = false): string[] => {
    const numbers = numbersOf(rich);
    return rich
      .map((block, at) => ({ block, number: numbers[at] } as const))
      .filter(({ block }) => block.runs.some((run) => run.text.trim() !== ""))
      .map(({ block, number }) => {
        const indent = "  ".repeat(block.level ?? 0);
        if (!block.list && !all) return blockAsMarkdown(block);
        const mark = block.list === "ordered" ? `${number ?? 1}.` : "-";
        return `${indent}${mark} ${blockAsMarkdown(block, `${indent}  `)}`;
      });
  };
  /** A record's points as Markdown, a point a block, a line that is no point under a bullet too. */
  const bullets = (points: RichText) => listed(points, true);
  const filled = <M extends ListModule>(module: M): Resume[M] => resume[module].filter((entry) => !isEntryEmpty(module, entry)) as Resume[M];
  /** What each section writes of itself, under its own heading. */
  const sections: Record<OrderedModule, () => void> = {
    summary: () => {
      // Each paragraph is a line of its own, apart from the others by an empty line, its words in the marks Markdown writes them in.
      const lines = resume.summary.filter((block) => block.runs.some((run) => run.text.trim() !== "")).map((block) => blockAsMarkdown(block));
      out.push("", title("summary", 2), "", lines.join("\n\n"));
    },
    work: () => {
      const work = filled("work");
      out.push("", title("work", 2));
      for (const job of work) {
        out.push("", `### ${[clean(job.company), clean(job.role)].filter(Boolean).join(" — ")}`);
        const line = [clean(job.location), period(job.start, job.end, job.current, language)].filter(Boolean).join(" · ");
        if (line) out.push(`*${line}*`);
        out.push(...bullets(job.description));
      }
    },
    education: () => {
      const education = filled("education");
      out.push("", title("education", 2));
      for (const school of education) {
        out.push("", `### ${clean(school.school)}`);
        const line = [[clean(school.degree), clean(school.field)].filter(Boolean).join(", "), period(school.start, school.end, false, language)].filter(Boolean).join(" · ");
        if (line) out.push(line);
        out.push(...bullets(school.notes));
      }
    },
    projects: () => {
      const projects = filled("projects");
      out.push("", title("projects", 2));
      for (const project of projects) {
        out.push("", `### ${[clean(project.name), clean(project.role)].filter(Boolean).join(" — ")}`);
        const line = [clean(project.link), period(project.start, project.end, false, language)].filter(Boolean).join(" · ");
        if (line) out.push(line);
        out.push(...bullets(project.description));
      }
    },
    skills: () => {
      // One text, as the summary is: a bullet or a number for an item of a list, a paragraph for a line, in the marks Markdown writes.
      const lines = listed(resume.skills);
      if (lines.length === 0) return;
      out.push("", title("skills", 2), "", lines.join("\n\n"));
    },
    certificates: () =>
      list("certificates", (entry) => {
        const when = entry.date.trim() ? month(entry.date, language) : "";
        return [clean(entry.name), [clean(entry.issuer), when].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
      }),
    languages: () => list("languages", (entry) => [clean(entry.name), clean(entry.proficiency)].filter(Boolean).join(" — ")),
  };
  /** A list of single lines, one bullet a record. */
  function list<M extends "certificates" | "languages">(module: M, line: (entry: Resume[M][number]) => string) {
    const entries = filled(module);
    if (entries.length === 0) return;
    out.push("", title(module, 2), ...entries.map((entry) => `- ${line(entry)}`).filter((text) => text !== "- "));
  }
  /** What a module of the user's own writes of itself, under the name its user gave it: a text's paragraphs, a list's records like work's. */
  const custom = (module: CustomModule) => {
    out.push("", `## ${clean(module.title)}`);
    if (module.kind === "text") {
      const lines = module.content.filter((block) => block.runs.some((run) => run.text.trim() !== "")).map((block) => blockAsMarkdown(block));
      if (lines.length > 0) out.push("", lines.join("\n\n"));
      return;
    }
    for (const record of module.records) {
      if (isEntryEmpty(null, record)) continue;
      out.push("", `### ${[clean(record.name), clean(record.role)].filter(Boolean).join(" — ")}`);
      const line = period(record.start, record.end, record.current, language);
      if (line) out.push(`*${line}*`);
      out.push(...bullets(record.description));
    }
  };
  // In the order the resume shows its sections, and only those the page shows.
  for (const module of sectionOrderOf(resume)) {
    if (!showsSection(resume, module)) continue;
    const own = customModuleOf(resume, module);
    if (own) custom(own);
    else sections[module as OrderedModule]();
  }
  return `${out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "")}\n`;
}

const toMonth = (year: string, month: string) => `${year}-${month.padStart(2, "0")}`;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?!:\d)\+?\d[\d\s().-]{7,}\d/;
/** How old the person is, which a header line may say and a résumé's title is not. */
const AGE = /^(?:age|年龄)\s*[:：]?\s*\d{1,2}\s*(?:岁|years? old)?$/i;
/** A web address: with its scheme, with `www.`, or a bare domain that has a known ending. */
const URL = /(?:https?:\/\/|www\.)[^\s<>()]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|dev|me|co|ai|cn|edu|gov|info|app|so|xyz|uk|us|de|fr|jp|tech|sh)\b\/?[^\s<>()]*/i;

/** A month as people write it: `2024-06`, `2024.6`, `2024年6月`, `Jun 2024`, `June 2024`, `06/2024`. */
const MONTH_TOKEN =
  /(\d{4})\s*[./-]\s*(\d{1,2})(?!\d)|(\d{4})\s*年\s*(\d{1,2})\s*月?|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+(\d{4})|(\d{1,2})\s*\/\s*(\d{4})(?!\d)/;

const NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The first month in a text from `from` on, as `YYYY-MM`, and where it starts and ends. */
function monthIn(text: string, from = 0): { value: string; start: number; end: number } | null {
  const found = MONTH_TOKEN.exec(text.slice(from));
  if (!found) return null;
  const [year, month] = found[1] ? [found[1], found[2]] : found[3] ? [found[3], found[4]] : found[5] ? [found[6], String(NAMES.indexOf(found[5].toLowerCase().slice(0, 3)) + 1)] : [found[8], found[7]];
  if (Number(month) < 1 || Number(month) > 12) return monthIn(text, from + found.index + 1);
  return { value: toMonth(year, month), start: from + found.index, end: from + found.index + found[0].length };
}

/** A year alone, where no month is given. */
const YEAR_ONLY = /\b(\d{4})\b(?!\s*[./年]\s*\d)(?!\s*[-–—]\s*\d\d\b)/;

/** The first month in a text, or its first year where it has no month, as the fields take it. */
function dateIn(text: string, from = 0): { value: string; start: number; end: number } | null {
  const whole = monthIn(text, from);
  const year = whole ? null : YEAR_ONLY.exec(text.slice(from));
  return whole ?? (year ? { value: year[1], start: from + year.index, end: from + year.index + year[0].length } : null);
}

/** That a span of time still goes on. */
const STILL_GOING = /^\s*\(?\s*(?:present|now|current|至今|现在|目前)/i;
/** What joins a start and an end. */
const DASH = /^\s*(?:–|-|—|~|\bto\b|\buntil\b|至|直到)\s*/;

/** A span of time in a text: when it starts, when it ends, whether it still goes on, and where it is written. */
function spanIn(text: string): { period: { start: string; end: string; current: boolean }; from: number; to: number } | null {
  const first = dateIn(text);
  if (!first) return null;
  const rest = text.slice(first.end);
  const dash = DASH.exec(rest);
  if (!dash) return null;
  const after = rest.slice(dash[0].length);
  const through = (end: string, current: boolean): NonNullable<ReturnType<typeof spanIn>> => ({ period: { start: first.value, end, current }, from: first.start, to: text.length - (after.length - (current ? STILL_GOING.exec(after)?.[0].length ?? 0 : 0)) });
  if (STILL_GOING.test(after)) return through("", true);
  const second = dateIn(after);
  // The end follows the dash at once: what comes between is no part of the span.
  const between = second ? after.slice(0, second.start).trim() : "";
  if (second && (between === "" || between === "(")) return { period: { start: first.value, end: second.value, current: false }, from: first.start, to: text.length - (after.length - second.end) };
  return through("", false);
}

/** The start, the end and whether it still goes on, where a text has a span of time. */
export function periodIn(text: string): { start: string; end: string; current: boolean } | null {
  return spanIn(text)?.period ?? null;
}

/** The time a record's line writes, and where: a span of time, or one date that closes the line — "Jan 2023", "Acme Inc · 2019" — as a record with only a start is written. */
function timeIn(text: string): { period: { start: string; end: string; current: boolean }; from: number; to: number; span: boolean } | null {
  const span = spanIn(text);
  if (span) return { ...span, span: true };
  let one = dateIn(text);
  for (let at = one?.end ?? 0; ; ) {
    const next = dateIn(text, at);
    if (!next) break;
    one = next;
    at = next.end;
  }
  // The date ends the line, and what comes before it is nothing, or ends as a part of a line ends.
  if (!one || !/^[\s年月日]*$/.test(text.slice(one.end)) || (text.slice(0, one.start).trim() && !/[,，·|—–-]\s*$/.test(text.slice(0, one.start)))) return null;
  return { period: { start: one.value, end: "", current: false }, from: one.start, to: one.end, span: false };
}

/** The last date in a line, as a certificate's date is written at its end. */
function dateOf(text: string): string {
  let last = "";
  for (let at = 0; ; ) {
    const found = dateIn(text, at);
    if (!found) return last;
    last = found.value;
    at = found.end;
  }
}

/** Whether a part of a line is a date and nothing else: "Jun 2024", "2024", "2021 年". */
function onlyDate(part: string): boolean {
  const found = dateIn(part);
  return found !== null && `${part.slice(0, found.start)}${part.slice(found.end)}`.replace(/[\s年月日,，.。()（）]/g, "") === "";
}

/** What follows a certificate's name: who gave it and when, from "Example Cloud", "Example Cloud, Jun 2024", "Jun 2024" or "Example Cloud (Jun 2024)". */
function givenBy(tail: string): { issuer: string; date: string } {
  const parts = tail.split(/\s*[,，]\s*|\s*·\s*/).map((part) => part.trim()).filter(Boolean);
  // The date is a part of its own at the end where the line has one; in brackets it stays with the issuer's name.
  const date = parts.length > 0 && onlyDate(parts[parts.length - 1]) ? dateIn(parts.pop() ?? "")?.value ?? "" : dateOf(tail);
  return { issuer: parts.join(", ").replace(/\([^)]*\)/g, "").trim(), date };
}

/** Splits a record's heading into its name and what it was: "Company — Role", "Company | Role", "Company: Role", "Company · Role". */
function titled(text: string): { primary: string; secondary: string } {
  // Dashes need the spaces around them, or a hyphenated name would split; the other marks do not.
  const parts = text.split(/\s*[—–|:：·•]\s*|\s+[-–]\s+/);
  return { primary: (parts[0] ?? "").trim(), secondary: parts.slice(1).join(", ").trim() };
}

/** How a company's name ends, which a comma before it does not divide from the name: "Acme, Inc.", "腾讯, 有限公司". */
const COMPANY_END = /^(?:inc|llc|ltd|corp|co|gmbh|plc|s\.?[ap]\.?a|limited|incorporated|company|bv|ag|ab|as|oy|kk|pty)\b\.?$|(?:有限公司|有限责任公司|股份有限公司|集团|公司)$/i;

/** A record's name and what the person was there, from a line that holds both with a comma between: "Acme, Senior Engineer", but all of "Acme, Inc." is the name. */
function divided(text: string): [string, string] {
  const cut = /^([^,，]+)[,，]\s*(.+)$/.exec(text);
  return cut && !COMPANY_END.test(cut[2]) ? [cut[1].trim(), cut[2].trim()] : [text, ""];
}

/** A record's name and what the person was there, from a line that holds both as the app writes them — "Company — Role" — or as a PDF does — "Company, Role". */
function namedRole(text: string): [string, string] {
  const split = titled(text);
  return split.secondary ? [split.primary, split.secondary] : divided(split.primary);
}

/** What a degree is called, as the part of a school's line that follows the school's name begins. */
const DEGREE = /^(?:(?:b\.?s\.?c?|b\.?a|b\.?e|b\.?b\.?a|b\.?tech|m\.?s\.?c?|m\.?a|m\.?b\.?a|m\.?e|m\.?f\.?a|m\.?phil|ph\.?d|bachelor|master|doctor|diploma|associate|certificate)\b|本科|学士|硕士|博士|大专|专科)/i;

/** A school's line in its parts: the school, the degree and the field. Its commas divide them only where what follows is called as a degree is, so "University of California, Berkeley" stays one name. */
function schoolOf(text: string): { school: string; degree: string; field: string } {
  const parts = text.split(/\s*[,，]\s*|\s+·\s+/).map((part) => part.trim()).filter(Boolean);
  if (!/\s+·\s+/.test(text) && !parts.slice(1).some((part) => DEGREE.test(part))) return { school: parts.join(", "), degree: "", field: "" };
  return { school: parts[0] ?? "", degree: parts[1] ?? "", field: parts.slice(2).join(", ") };
}

/** What a person was at a company is called, as the part of a line after a company's name begins; "New York, USA" is not one of them. */
const ROLE = /engineer|developer|designer|manager|analyst|consultant|intern|scientist|director|lead\b|architect|specialist|coordinator|assistant|officer|head\b|founder|partner|researcher|attorney|accountant|recruiter|editor|writer|teacher|工程师|设计师|经理|顾问|总监|专员|实习|负责人|分析师|架构师|研究员|讲师|主管|产品|运营|编辑/i;

/** The level a language is known at, as the fields keep it: a level's own name in either of the app's languages — the resume's page shows it so — reads as the level. */
function levelOf(text: string): string {
  const written = text.toLowerCase();
  return proficiencies.find((level) => (["en", "zh"] as const).some((language) => txIn(language, `proficiency.${level}`).toLowerCase() === written)) ?? text;
}

/** Where a list has no record heading, its bullets belong to one record started for them. */
/** Whether a section is a list of single lines: certificates, languages. */
function simple(module: string): module is "certificates" | "languages" {
  return module === "certificates" || module === "languages";
}

/** Whether a section is one rich text: its lines are paragraphs, as the summary's are, and its bullets are points. */
function textual(module: string | null): module is "summary" | "skills" {
  return module === "summary" || module === "skills";
}

/**
 * The lines of a Markdown text with the ones a hard break joins made one
 * line again, as the app writes a break inside a point or a paragraph: a
 * backslash at a line's end says the line under it goes on. A list item's
 * words begin two spaces in and a deeper item's four: so much of the room the
 * line under has is the list's, and the rest is its own. A line that opens a
 * block of its own — a heading, a list item — continues nothing, and neither
 * does the line under a heading.
 */
function unbroken(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const last = out.at(-1);
    if (last === undefined) {
      out.push(raw);
      continue;
    }
    const backslashes = /\\+$/.exec(last)?.[0].length ?? 0;
    const item = /^ *[-*+•] +/.exec(last)?.[0].length ?? 0;
    const room = /^ */.exec(raw)?.[0].length ?? 0;
    const under = backslashes % 2 === 1 && !/^#{1,6} /.test(last.trimStart()) && raw.trim() !== "" && !/^(?:#{1,6} |[-*+•] |\d+[.)] )/.test(raw.trimStart());
    if (under) out[out.length - 1] = `${last.slice(0, -1)}\n${raw.slice(Math.min(item, room))}`;
    else out.push(raw);
  }
  return out;
}

/** A section of a file that names no built-in: its heading, and the lines under it to the next heading of a level the app names sections by. */
interface OwnSection {
  title: string;
  lines: string[];
}

/** A record of a list module of the user's own as the reader gathers it: its fields, its points beside it not yet set under it. */
interface OwnDraft {
  id: string;
  name: string;
  role: string;
  start: string;
  end: string;
  current: boolean;
  points: RichBlock[];
}

/**
 * A file's lines apart: what the sections of the app's hold, and what each
 * heading of no built-in's holds by itself, to be read as a module of the
 * user's own. A heading of the first or second level that the app has a name
 * for keeps its lines in the main — the first-level one that names no section
 * being the person's name — and a heading of a deeper level goes wherever the
 * lines about it go.
 */
function sectionsOf(lines: string[]): { main: string[]; own: OwnSection[] } {
  const main: string[] = [];
  const own: OwnSection[] = [];
  let open: OwnSection | null = null;
  for (const raw of lines) {
    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(raw.trim());
    const bare = heading ? heading[2].replace(/\*\*|__/g, "").trim() : "";
    if (heading && heading[1].length <= 2 && (heading[1].length === 1 || sectionOfHeading(bare) !== null)) {
      open = null;
      main.push(raw);
    } else if (heading && heading[1].length === 2 && bare !== "") {
      open = { title: bare, lines: [] };
      own.push(open);
    } else if (open) {
      open.lines.push(raw);
    } else {
      main.push(raw);
    }
  }
  return { main, own };
}

/**
 * A module of the user's own from the lines a heading of no built-in's holds.
 * A deeper heading in it starts a record, as a project's does — what the
 * heading says apart is the name and what the person was, a line under it
 * that says a time the record's dates, the bullets and the lines under that
 * its points — and the section is a list of the records. What has no deeper
 * heading is a text: a line a paragraph, the marks of its words read as
 * written, a bullet's mark left off as the summary's reader leaves it.
 */

/** A line a list writes, and which list: `- words`, `* words`, `• words`, or `1. words` and `1) words`. `null` for a line that is no item. */
function itemOf(line: string): { text: string; list: ListKind } | null {
  const bullet = /^[-*•]\s+([\s\S]*)$/.exec(line);
  if (bullet) return { text: bullet[1], list: "bullet" };
  const ordered = /^\d{1,3}[.)]\s+([\s\S]*)$/.exec(line);
  return ordered ? { text: ordered[1], list: "ordered" } : null;
}

function ownOf(section: OwnSection): CustomModule {
  const drafts: OwnDraft[] = [];
  const start = (body: string): OwnDraft => {
    const [name, role] = namedRole(body.replace(/\*/g, "").trim());
    const draft: OwnDraft = { id: uid(), name, role, start: "", end: "", current: false, points: [] };
    drafts.push(draft);
    return draft;
  };
  const said: RichBlock[] = [];
  // The deeper headings decide the kind before a line is read: a text is read as whole lines, a list as records under its headings.
  const listed = section.lines.some((line) => /^#{3,6}\s/.test(line.trim()));
  let open: OwnDraft | null = null;
  for (const raw of section.lines) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^#{3,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) {
      open = start(heading[1]);
      continue;
    }
    if (!listed) {
      const runs = markdownRuns(line.replace(/^[-*•]\s+/, ""));
      if (runs.some((run) => run.text.trim() !== "")) said.push({ runs });
      continue;
    }
    // The line a record's heading stands under says when it was, as the writing this app reads back says it. A record of the
    // user's own says no place of its own, so nothing else of the line is kept.
    const when = open !== null && !open.start && !open.end && !itemOf(line) ? timeIn(line.replace(/\*/g, "").trim()) : null;
    if (when && open) {
      open.start = when.period.start;
      open.end = when.period.end;
      open.current = when.period.current;
      continue;
    }
    // A list's item is a point, and so is a line with no mark, as a record's points are read in the main; one two spaces or more
    // under the point before it is a level deeper.
    const item = itemOf(line);
    open ??= start("");
    const depth = (/^\s*/.exec(raw)?.[0] ?? "").replace(/\t/g, "  ").length;
    open.points.push({ runs: markdownRuns(item ? item.text : line), list: item?.list ?? "bullet", level: item && open.points.at(-1)?.list && depth >= 2 ? 1 : 0 });
  }
  return {
    id: uid(),
    kind: listed ? "list" : "text",
    title: section.title,
    content: listed ? emptyRich() : tidyRich(said),
    records: drafts.map(({ points, ...draft }) => ({ ...draft, description: tidyRich(points) })),
  };
}

/**
 * Reads a resume out of Markdown. A first-level heading is the name; what
 * precedes the first section says how to reach the person. A second-level
 * heading names a section, in English or in Chinese; under it a deeper
 * heading starts a record, the line under that says where and when, and the
 * bullets are its points. A second-level heading the app has no name for
 * holds a section of the user's own, read whole in the shape its lines take.
 * What cannot be recognised is left out, not guessed.
 */
export function parseMarkdown(source: string): Partial<Resume> {
  const all = unbroken(source.replace(/\r\n?/g, "\n").split("\n"));
  // What a heading of no built-in's holds goes to its own reader, out of the main's way: its lines are words of a section
  // of the user's own, not of the person or the ways to reach them.
  const { main: lines, own } = sectionsOf(all);
  const basics = emptyBasics();
  // The name is the first-level heading, wherever the file writes it: a sidebar's sections may come before it.
  for (const raw of lines) {
    const found = /^#\s+(.*?)\s*#*\s*$/.exec(raw.trim());
    if (found && sectionOfHeading(found[1]) === null) {
      basics.name = found[1].replace(/\*\*|__/g, "").trim();
      break;
    }
  }
  const summary: RichBlock[] = [];
  /** A line of the summary, its marks read out of it. A line with nothing in it is no paragraph. */
  const say = (marked: string) => {
    const runs = markdownRuns(marked);
    if (runs.some((run) => run.text.trim() !== "")) summary.push({ runs });
  };
  const lists: Record<ListModule, Record<string, unknown>[]> = { work: [], education: [], projects: [], certificates: [], languages: [] };
  const skillsRich: RichBlock[] = [];
  /** A line of the skills text: a paragraph, or an item of a list, with its marks read as written. */
  const know = (marked: string, list: ListKind | null, level = 0) => {
    const runs = markdownRuns(marked);
    if (runs.some((run) => run.text.trim() !== "")) skillsRich.push({ runs, ...(list ? { list, level } : {}) });
  };
  let module: string | null = null;
  let record: Record<string, unknown> | null = null;
  // Whether the line before was a heading made into a list's entry, which the line under it completes.
  let under = false;

  const start = (heading: string) => {
    const split = titled(heading);
    record = { id: uid() };
    if (module === "education") {
      // "School, Degree, Field": the school's name ends where what a degree is called begins; what a dash introduced is the degree.
      const line = schoolOf(split.primary);
      Object.assign(record, { start: "", end: "", points: [], ...line, degree: line.degree || split.secondary });
    } else {
      const [name, rest] = namedRole(heading);
      if (module === "work") Object.assign(record, { company: name, role: rest, location: "", start: "", end: "", current: false, points: [] });
      else Object.assign(record, { name, role: rest, link: "", start: "", end: "", points: [] });
    }
    lists[module as ListModule].push(record);
    return record;
  };
  const entry = (item: string) => {
    // "Skill — level" is cut at the dash and nowhere else, so a skill that is itself a list ("Git, CI/CD") stays whole;
    // a certificate at its first comma or dot, or at a dash where that is what was written, with either language's marks.
    const cut = module === "languages" ? /\s*[—–]\s*/ : /\s*[,，]\s*|\s*[—–·•]\s*/;
    const [head, ...rest] = item.split(cut);
    const tail = rest.join(", ").trim();
    if (module === "languages") lists.languages.push({ id: uid(), name: head, proficiency: levelOf(tail) });
    else lists.certificates.push({ id: uid(), name: head.trim(), ...givenBy(tail) });
  };

  // Whether a time is said within the next few lines of the section: what a school's name under a finished record is
  // owed — its own dates — and what the words a column wrapped out of a field are never followed by, the field's time
  // being the record line's own. A heading ends the block and says nothing of either.
  const timedAhead = (at: number): boolean => {
    for (let next = at + 1; next < lines.length && next <= at + 4; next++) {
      const ahead = lines[next].trim();
      if (!ahead) continue;
      if (/^#{1,6}\s/.test(ahead)) return false;
      if (timeIn(ahead.replace(/\*\*|__/g, "")) !== null) return true;
    }
    return false;
  };

  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index];
    const line = raw.trim();
    if (!line) continue;
    const afterHeading = under;
    under = false;
    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    const bare = (heading ? heading[2] : line).replace(/\*\*|__/g, "").trim();
    if (heading && heading[1].length === 1) {
      // A first-level heading that names a section is one, as a file with no deeper headings writes them.
      if (sectionOfHeading(bare) !== null) {
        module = sectionOfHeading(bare);
        record = null;
      } else if (bare === basics.name) {
        // The name is read before its line comes: what follows it is before every section.
        module = null;
        record = null;
      }
      continue;
    }
    if (heading && heading[1].length === 2) {
      module = sectionOfHeading(bare);
      record = null;
      continue;
    }
    // A record's heading may say when it was, as a text PDF writes one: "Company, Role · 2020 – 2022". It is read as the line it stands for.
    const dated = heading !== null && module !== null && !simple(module) && !textual(module) && timeIn(bare) !== null;
    if (heading && !dated) {
      if (module === null) basics.title ||= bare;
      else if (module === "summary") say(heading[2].replace(/__/g, "").trim());
      else if (module === "skills") know(heading[2].replace(/__/g, "").trim(), null);
      // A list of single lines reads a heading as one of its lines, as it reads a bullet.
      else if (simple(module)) {
        entry(bare);
        under = true;
      } else start(bare);
      continue;
    }
    if (dated) record = null;
    // A section's name on a line of its own, with no mark before it: a text PDF writes its sections this way.
    const bareSection = bare.length <= 30 ? sectionOfHeading(bare) : null;
    if (bareSection) {
      module = bareSection;
      record = null;
      continue;
    }
    const item = heading ? null : itemOf(line);
    if (module === "summary") {
      // A summary is paragraphs: a mark before a line is no list's, and the line stands without it, as it did before there were numbers.
      say(item ? item.text : line);
      continue;
    }
    if (module === "skills") {
      // Every line is a block of the text, a bullet a point, its depth kept as a point's is.
      const depth = (/^\s*/.exec(raw)?.[0] ?? "").replace(/\t/g, "  ").length;
      know(item ? item.text : line, item?.list ?? null, item !== null && skillsRich.at(-1)?.list && depth >= 2 ? 1 : 0);
      continue;
    }
    if (module === null) {
      // Before the first section: what a person can be reached by, each in its own part. A point belongs to no one yet.
      if (itemOf(line)) continue;
      // A line that names something and says what it is — 「微信：wx_12345」 — is an extra of the head, whatever its value
      // reads as: an address or a phone there is kept as the words the user wrote. The label is no scheme and the value no
      // "//…", so that a bare address on its own line still reaches the website field as it did.
      const labeled = /^([^:：|·•\s\d][^:：|·•]{0,23})[:：]\s*(.+)$/.exec(line);
      if (labeled && !/^(?:https?|ftp|mailto|www)$/i.test(labeled[1]) && !labeled[2].startsWith("//")) {
        basics.extras.push({ id: uid(), label: labeled[1].trim(), value: labeled[2].trim() });
        continue;
      }
      for (const part of line.split(/\s*[|·•]\s*/)) {
        const piece = part.replace(/^[*_\s]+|[*_\s]+$/g, "").trim();
        if (!piece) continue;
        const email = EMAIL.exec(piece);
        const link = URL.exec(piece);
        const phone = PHONE.exec(piece.replace(EMAIL, ""));
        if (AGE.test(piece)) continue;
        if (email && !basics.email && !piece.replace(EMAIL, "").trim()) basics.email = email[0];
        else if (link && !basics.website) basics.website = link[0];
        else if (phone && !basics.phone && !piece.replace(PHONE, "").trim()) basics.phone = phone[0].trim();
        else if (!basics.name && !basics.title) basics.name = piece;
        // A place comes among the ways to reach the person, as a title does not: "New York, USA", written on a line of its own.
        else if (!basics.location && (basics.email || basics.phone || basics.website) && /[,，]/.test(piece) && piece.split(/\s+/).length <= 5) basics.location = piece;
        else if (!basics.title) basics.title = piece;
        else if (!basics.location && piece.length <= 40 && !periodIn(piece)) basics.location = piece;
      }
      continue;
    }
    const body = (item ? item.text : bare).replace(/\*/g, "").trim();
    if (simple(module)) {
      // A list a sidebar writes as a name on one line and the rest under it: the line under the heading is the entry's other part.
      const last = lists[module][lists[module].length - 1] as Record<string, unknown> | undefined;
      if (afterHeading && !item && body.length <= 40 && last) {
        if (module === "languages" && !last.proficiency) last.proficiency = levelOf(body);
        else if (module === "certificates" && !last.issuer && !last.date) Object.assign(last, givenBy(body));
        else entry(body);
      } else entry(body);
      continue;
    }
    // A text PDF writes no record headings: a short line with no sentence after it is a record's name — or, under a record that
    // has its name, what the person was there; under a school, its degree or its field; under a job that has its time, where the place is.
    const open = record as Record<string, unknown> | null;
    const timed = open !== null && (Boolean(open.start) || Boolean(open.end));
    const when = timeIn(body);
    // A short line that says a year is no record's name: it is said of the record, as "Class of 2014" is.
    const named = !item && body.length <= 36 && !/[。．.;；!！?？]$/.test(body) && !isUrl(body) && !when && !dateIn(body);
    // A school takes its degree and its field; a job what the person was there and — once it has its time — where it was: "New York, NY", "上海", "Remote".
    const takes =
      open !== null && (module === "education" ? !open.degree || !open.field : module === "work" && (!open.role || (timed && !open.location && (open.points as unknown[]).length === 0)));
    // A school line the page wrapped: its degree, its field and its time said whole, a tail of one word under it is the
    // word the column left out of the field ("…, Bachelor, Software · Sep 2015 – Jun 2019" with "Engineering" under it),
    // not a school of its own — unless a time is said under it again, for a school's name is owed its own dates and a
    // wrapped field is not: 南山学院 over "2021/09 - 2023/06" is the next school, in any language, of one word or two.
    // A longer line keeps starting one: a school's name is seldom a word, and a field that lost two of its words reads
    // apart, as it did before.
    const fieldContinues =
      module === "education" && open !== null && Boolean(open.degree) && Boolean(open.field) && timed && !/\s/.test(body.trim()) && !timedAhead(index);
    if (named && (!open || (timed && !takes && !fieldContinues))) {
      start(body);
      continue;
    }
    if (named && open) {
      if (module === "education") {
        if (!open.degree) {
          const study = body.split(/\s*[,，]\s*|\s+·\s+/);
          open.degree = study[0] ?? "";
          open.field = study.slice(1).join(", ");
        } else open.field = open.field ? `${open.field} ${body}` : body;
      } else if (!open.role) open.role = body;
      else open.location = body;
      continue;
    }
    // The line under a record's heading (not a point) says where and when.
    if (!item && when) {
      const place = `${body.slice(0, when.from)} ${body.slice(when.to)}`.replace(/^[|·,，\s]+|[|·,，\s]+$/g, "").trim();
      // A text PDF writes a record's name, what the person was there and when on one line, its parts apart.
      const parts = place.split(/\s*·\s*/).map((part) => part.trim()).filter(Boolean);
      const key = module === "education" ? "school" : module === "work" ? "company" : "name";
      // Whether the line says a record in more than its name: in parts, or in a name and — after a comma — a degree or what the person was there.
      const school = module === "education" ? schoolOf(place) : null;
      const names = parts.length > 1 || (school ? school.degree !== "" : ROLE.test(divided(parts[0] ?? "")[1]));
      let target = record as Record<string, unknown> | null;
      // A line that names a record of its own starts it, when the open one is named already.
      const own = Boolean(names && target && target[key]);
      // One date alone is the line's time where the record has none yet, or where the line names a record of its own; said under a
      // record that has its time, it is only said, and the line is a point.
      if (when.span || !timed || own) {
        if (own) target = start(parts.shift() ?? "");
        const current = target ?? start("");
        Object.assign(current, { start: when.period.start, end: when.period.end, ...(module === "work" ? { current: when.period.current } : {}) });
        // A project's link is one of the parts.
        const link = parts.findIndex((part) => isUrl(part));
        if (link >= 0 && module === "projects" && !current.link) current.link = parts.splice(link, 1)[0];
        // What the line says besides the time: what the record is missing — its name, what the person was there, where it was.
        if (module === "education") {
          // The school where the record has none, with what its line says of the degree and the field; then what the other parts say of them.
          if (!current.school) Object.assign(current, schoolOf(parts.shift() ?? ""));
          const study = parts.join(", ").split(/\s*[,，]\s*/).map((part) => part.trim()).filter(Boolean);
          if (study.length > 0 && !current.degree) current.degree = study.shift() ?? "";
          if (study.length > 0) current.field = study.join(", ");
        } else if (own) {
          if (!current.role && parts.length > 0) current.role = parts.join(" · ");
        } else if (module === "work" && !current.company) {
          if (!current.role) [current.company, current.role] = namedRole(parts.shift() ?? "");
          if (parts.length > 0) current.role = parts.join(" · ");
        } else if (module === "projects" && !current.name) {
          if (!current.role) [current.name, current.role] = namedRole(parts.shift() ?? "");
          if (parts.length > 0) current.role = parts.join(" · ");
        } else if (parts.length > 0) current.location = place;
        continue;
      }
    }
    const current = record ?? start("");
    if (!item && module === "projects" && isUrl(body)) {
      current.link = body;
      continue;
    }
    // A point: the line's words with their marks, as Markdown writes them. An item indented two spaces or more under the point
    // before it is one level deeper. A line that is no item is a point too: a text written without marks set each line as a point, and still does.
    const said = [...((current.points as RichBlock[] | undefined) ?? [])];
    const depth = (/^\s*/.exec(raw)?.[0] ?? "").replace(/\t/g, "  ").length;
    said.push({ runs: markdownRuns(item ? item.text : line), list: item?.list ?? "bullet", level: item && said.at(-1)?.list && depth >= 2 ? 1 : 0 });
    current.points = said;
  }

  /** A list's records with what was said of each moved from `points` to its field, and tidied as a rich text is kept. */
  const placed = (module: "work" | "education" | "projects") =>
    lists[module].map(({ points, ...record }) => ({ ...record, [module === "education" ? "notes" : "description"]: tidyRich((points as RichText | undefined) ?? []) }));
  const written = /[\u3400-\u9fff]/.test(source) ? "zh" : "en";
  return {
    basics,
    summary: tidyRich(summary),
    // Shaped by hand above, with what a record says of itself under `points`; the importer reads it back through `coerceResume`, which
    // moves it to the record's field and checks every field.
    work: placed("work") as unknown as Resume["work"],
    education: placed("education") as unknown as Resume["education"],
    projects: placed("projects") as unknown as Resume["projects"],
    skills: tidyRich(skillsRich),
    certificates: lists.certificates as unknown as Resume["certificates"],
    languages: lists.languages as unknown as Resume["languages"],
    // The sections of the user's own, shaped by their own reader; the importer reads them back through `coerceResume`, as the rest.
    custom: own.map(ownOf),
    // A resume in Chinese reads its dates the Chinese way and starts in the classic look.
    style: { ...defaultStyle, font: written === "zh" ? "system" : "inter" },
    template: "classic",
  };
}

/** What was read has to have something in it to be a resume. */
export function assertReadable(content: Partial<Resume>): void {
  const something = (value: unknown): boolean =>
    typeof value === "string" ? value.trim() !== "" : Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
  // A summary is kept as blocks, one of them even where nothing is written: what has nothing in it is nothing.
  const said = content.summary === undefined ? undefined : richEmpty(content.summary) ? undefined : content.summary;
  // Skills is one text too: its blocks are not records, and one with nothing written in it is nothing.
  const knows = content.skills === undefined ? undefined : richEmpty(content.skills) ? undefined : content.skills;
  // A section of the user's own is words like any section's: one with something to show keeps the file a resume, asked as
  // `isModuleEmpty` asks one — a text by its words, a list by its records.
  const own = (content.custom ?? []).some((module) => (module.kind === "text" ? !richEmpty(module.content) : module.records.some((record) => !isEntryEmpty(null, record))));
  if (
    ![content.basics?.name, said, knows, content.work, content.education, content.projects, content.certificates, content.languages].some(something) &&
    !own
  ) {
    throw new DataError("scanned");
  }
}
