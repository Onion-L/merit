// A resume as Markdown, and Markdown as a resume: the plain-text way to keep
// a resume's content, and the common ground of most tools that make one.
import { DataError } from "../domain/backup";
import { dateStyleOf, defaultStyle, emptyBasics, formatMonth, isEntryEmpty, isModuleEmpty, isUrl, uid } from "../domain/resume";
import type { Certificate, Entry, Language, ListModule, Resume, Skill } from "../domain/resume";
import { moduleTitleIn } from "../i18n";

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
 * The resume as Markdown: its sections in order, each record under its own
 * heading, each point a bullet. Written in the resume's own language, as its
 * page is; what is empty is left out, as it is off the page.
 */
export function toMarkdown(resume: Resume, language: "zh" | "en" = dateStyleOf(resume)): string {
  const basics = resume.basics;
  const out: string[] = [];
  const title = (module: string, level: number) => `${"#".repeat(level)} ${moduleTitleIn(language, module)}`;
  // A resume not yet named has no name here either: a word in its place would be read as the person's on the way back in.
  if (basics.name.trim()) out.push(`# ${clean(basics.name)}`);
  if (basics.title.trim()) out.push("", clean(basics.title));
  const ways = [basics.email, basics.phone, basics.location, basics.website].map(clean).filter(Boolean);
  if (ways.length > 0) out.push("", ways.join(" · "));
  if (!isModuleEmpty(resume, "summary")) out.push("", title("summary", 2), "", resume.summary.trim());
  const bullets = (points: string[]) => points.map((point) => `- ${clean(point)}`).filter((point) => point !== "- ");
  const filled = <M extends ListModule>(module: M): Resume[M] => resume[module].filter((entry) => !isEntryEmpty(module, entry)) as Resume[M];

  const work = filled("work");
  if (work.length > 0) {
    out.push("", title("work", 2));
    for (const job of work) {
      out.push("", `### ${[clean(job.company), clean(job.role)].filter(Boolean).join(" — ")}`);
      const line = [clean(job.location), period(job.start, job.end, job.current, language)].filter(Boolean).join(" · ");
      if (line) out.push(`*${line}*`);
      out.push(...bullets(job.description));
    }
  }
  const education = filled("education");
  if (education.length > 0) {
    out.push("", title("education", 2));
    for (const school of education) {
      out.push("", `### ${clean(school.school)}`);
      const line = [[clean(school.degree), clean(school.field)].filter(Boolean).join(", "), period(school.start, school.end, false, language)].filter(Boolean).join(" · ");
      if (line) out.push(line);
      if (school.notes.trim()) out.push(`- ${clean(school.notes)}`);
    }
  }
  const projects = filled("projects");
  if (projects.length > 0) {
    out.push("", title("projects", 2));
    for (const project of projects) {
      out.push("", `### ${[clean(project.name), clean(project.role)].filter(Boolean).join(" — ")}`);
      const line = [clean(project.link), period(project.start, project.end, false, language)].filter(Boolean).join(" · ");
      if (line) out.push(line);
      out.push(...bullets(project.description));
    }
  }
  const list = (module: "skills" | "certificates" | "languages", line: (entry: Entry<{ name: string }>) => string) => {
    const entries = filled(module);
    if (entries.length === 0) return;
    out.push("", title(module, 2), ...entries.map((entry) => `- ${line(entry as Entry<{ name: string }>)}`).filter((text) => text !== "- "));
  };
  list("skills", (entry) => [clean(entry.name), clean((entry as Entry<Skill>).level)].filter(Boolean).join(" — "));
  list("certificates", (entry) => {
    const certificate = entry as Entry<Certificate>;
    const when = certificate.date.trim() ? month(certificate.date, language) : "";
    return [clean(certificate.name), [clean(certificate.issuer), when].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  });
  list("languages", (entry) => [clean(entry.name), clean((entry as Entry<Language>).proficiency)].filter(Boolean).join(" — "));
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

/** The text without the span of time in it. */
function withoutSpan(text: string): string {
  const span = spanIn(text);
  return span ? `${text.slice(0, span.from)} ${text.slice(span.to)}` : text;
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

/** Splits a record's heading into its name and what it was: "Company — Role", "Company | Role", "Company: Role", "Company · Role". */
function titled(text: string): { primary: string; secondary: string } {
  // Dashes need the spaces around them, or a hyphenated name would split; the other marks do not.
  const parts = text.split(/\s*[—–|:：·•]\s*|\s+[-–]\s+/);
  return { primary: (parts[0] ?? "").trim(), secondary: parts.slice(1).join(", ").trim() };
}

/** Where a list has no record heading, its bullets belong to one record started for them. */
/** Whether a section is a list of single lines: skills, certificates, languages. */
function simple(module: string): module is "skills" | "certificates" | "languages" {
  return module === "skills" || module === "certificates" || module === "languages";
}

/**
 * Reads a resume out of Markdown. A first-level heading is the name; what
 * precedes the first section says how to reach the person. A second-level
 * heading names a section, in English or in Chinese; under it a deeper
 * heading starts a record, the line under that says where and when, and the
 * bullets are its points. What cannot be recognised is left out, not guessed.
 */
export function parseMarkdown(source: string): Partial<Resume> {
  const basics = emptyBasics();
  const summary: string[] = [];
  const lists: Record<ListModule, Record<string, unknown>[]> = { work: [], education: [], projects: [], skills: [], certificates: [], languages: [] };
  let module: string | null = null;
  let record: Record<string, unknown> | null = null;

  const start = (heading: string) => {
    const { primary, secondary } = titled(heading);
    record = { id: uid() };
    if (module === "education") Object.assign(record, { school: primary, degree: "", field: "", start: "", end: "", notes: "" });
    else if (module === "work") Object.assign(record, { company: primary, role: secondary, location: "", start: "", end: "", current: false, description: [] });
    else Object.assign(record, { name: primary, role: secondary, link: "", start: "", end: "", description: [] });
    lists[module as ListModule].push(record);
    return record;
  };
  const entry = (item: string) => {
    // "Skill — level" is cut at the dash and nowhere else, so a skill that is itself a list ("Git, CI/CD") stays whole;
    // "Certificate, Issuer" at its first comma, or at a dash where that is what was written, with either language's marks.
    const cut = module === "skills" || module === "languages" ? /\s*[—–]\s*/ : /\s*[,，]\s*|\s*[—–]\s*/;
    const [head, ...rest] = item.split(cut);
    const tail = rest.join(", ").trim();
    const withoutDate = tail.replace(/\([^)]*\)/g, "").trim();
    if (module === "skills") lists.skills.push({ id: uid(), name: head, level: tail });
    else if (module === "languages") lists.languages.push({ id: uid(), name: head, proficiency: tail });
    else lists.certificates.push({ id: uid(), name: head, issuer: withoutDate, date: dateOf(tail) });
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    const bare = (heading ? heading[2] : line).replace(/\*\*|__/g, "").trim();
    if (heading && heading[1].length === 1) {
      basics.name ||= bare;
      continue;
    }
    if (heading && heading[1].length === 2) {
      module = sectionOfHeading(bare);
      record = null;
      continue;
    }
    if (heading) {
      if (module === null) basics.title ||= bare;
      else if (module === "summary") summary.push(bare);
      else start(bare);
      continue;
    }
    // A section's name on a line of its own, with no mark before it: a text PDF writes its sections this way.
    const bareSection = bare.length <= 30 ? sectionOfHeading(bare) : null;
    if (bareSection) {
      module = bareSection;
      record = null;
      continue;
    }
    if (module === "summary") {
      summary.push(line.replace(/^[*-]\s+/, ""));
      continue;
    }
    if (module === null) {
      // Before the first section: what a person can be reached by, each in its own part. A point belongs to no one yet.
      if (/^[-*•]\s+/.test(line)) continue;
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
        else if (!basics.title) basics.title = piece;
        else if (!basics.location && piece.length <= 40 && !periodIn(piece)) basics.location = piece;
      }
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const body = (bullet ? bullet[1] : line).replace(/\*/g, "").trim();
    if (simple(module)) {
      entry(body);
      continue;
    }
    // A text PDF writes no record headings: a short line with no sentence after it is a record's name — or,
    // under a name that has no time yet, what the person was there.
    const open = record as Record<string, unknown> | null;
    const named = !bullet && body.length <= 36 && !/[。．.;；!！?？]$/.test(body) && !isUrl(body) && !periodIn(body);
    if (named && (!open || Boolean(open.start || open.end))) {
      start(body);
      continue;
    }
    if (named && open) {
      if (module === "education") {
        const study = body.split(/\s*[,，]\s*|\s+·\s+/);
        open.degree = study[0] ?? "";
        open.field = study.slice(1).join(", ");
      } else if (!open.role) open.role = body;
      continue;
    }
    const when = periodIn(body);
    // The line under a record's heading (not a point) says where and when.
    if (!bullet && when) {
      const place = withoutSpan(body).replace(/^[|·,，\s]+|[|·,，\s]+$/g, "").trim();
      // A text PDF writes a record's name, what the person was there and when on one line, its parts apart.
      const parts = place.split(/\s*·\s*/).map((part) => part.trim()).filter(Boolean);
      const key = module === "education" ? "school" : module === "work" ? "company" : "name";
      let target = record as Record<string, unknown> | null;
      // A line that names a record of its own starts it, when the open one is named already.
      if (parts.length > 1 && target && target[key]) {
        target = start(parts.shift() ?? "");
        if (module === "education") {
          target.degree = parts[0] ?? "";
          target.field = parts.slice(1).join(", ");
        } else target.role = parts.join(" · ");
        parts.length = 0;
      }
      const current = target ?? start("");
      Object.assign(current, { start: when.start, end: when.end, ...(module === "work" ? { current: when.current } : {}) });
      if (parts.length > 0) {
        if (module === "education") {
          if (!current.school) current.school = parts.shift() ?? "";
          const study = parts.join(" · ").split(/\s*[,，]\s*|\s+·\s+/);
          current.degree = study[0] ?? "";
          current.field = study.slice(1).join(", ");
        } else if (module === "work" && !current.company) {
          current.company = parts.shift() ?? "";
          if (parts.length > 0) current.role = parts.join(" · ");
        } else if (module === "projects" && !current.name) {
          current.name = parts.shift() ?? "";
          if (parts.length > 0) current.role = parts.join(" · ");
        } else current.location = place;
      }
      continue;
    }
    const current = record ?? start("");
    if (!bullet && module === "projects" && isUrl(body)) {
      current.link = body;
      continue;
    }
    if (module === "education") current.notes = [current.notes, body].filter(Boolean).join("\n");
    else (current.description as string[]).push(body);
  }

  const written = /[\u3400-\u9fff]/.test(source) ? "zh" : "en";
  return {
    basics,
    summary: summary.join("\n\n").trim(),
    // Shaped by hand above; the importer reads it back through `coerceResume`, which checks every field.
    work: lists.work as unknown as Resume["work"],
    education: lists.education as unknown as Resume["education"],
    projects: lists.projects as unknown as Resume["projects"],
    skills: lists.skills as unknown as Resume["skills"],
    certificates: lists.certificates as unknown as Resume["certificates"],
    languages: lists.languages as unknown as Resume["languages"],
    // A resume in Chinese reads its dates the Chinese way and starts in the classic look.
    style: { ...defaultStyle, font: written === "zh" ? "system" : "inter" },
    template: "classic",
  };
}

/** What was read has to have something in it to be a resume. */
export function assertReadable(content: Partial<Resume>): void {
  const something = (value: unknown): boolean =>
    typeof value === "string" ? value.trim() !== "" : Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
  if (![content.basics?.name, content.summary, content.work, content.education, content.projects, content.skills, content.certificates, content.languages].some(something)) {
    throw new DataError("scanned");
  }
}
