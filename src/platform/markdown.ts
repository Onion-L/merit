import { DataError } from "../domain/backup";
import { customModuleOf, dateStyleOf, defaultStyle, emptyBasics, formatMonth, isEntryEmpty, isUrl, proficiencies, sectionOrderOf, showsSection, uid } from "../domain/resume";
import type { CustomModule, ListModule, OrderedModule, Resume } from "../domain/resume";
import { emptyRich, numbersOf, richEmpty, tidyRich } from "../domain/rich";
import type { ListKind, RichBlock, RichText } from "../domain/rich";
import { sectionTitleIn, txIn } from "../i18n";
import { blockAsMarkdown, markdownRuns } from "./inline";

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

const singular = (text: string) => text.replace(/\b([a-z]{3,})s\b/g, "$1");

const followed = (rest: string) => rest === "" || /^[\s&/、,，(（:：–-]/.test(rest);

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

export function toMarkdown(resume: Resume, language: "zh" | "en" = dateStyleOf(resume)): string {
  const basics = resume.basics;
  const out: string[] = [];
  const title = (module: OrderedModule, level: number) => `${"#".repeat(level)} ${sectionTitleIn(language, module, resume.sectionTitles)}`;
  if (basics.name.trim()) out.push(`# ${clean(basics.name)}`);
  if (basics.title.trim()) out.push("", clean(basics.title));
  const ways = [basics.email, basics.phone, basics.location, basics.website].map(clean).filter(Boolean);
  if (ways.length > 0) out.push("", ways.join(" · "));
  const colon = language === "zh" ? "：" : ": ";
  for (const extra of basics.extras) {
    if (!clean(extra.label) || !clean(extra.value)) continue;
    out.push(`${clean(extra.label)}${colon}${clean(extra.value)}`);
  }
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
  const bullets = (points: RichText) => listed(points, true);
  const filled = <M extends ListModule>(module: M): Resume[M] => resume[module].filter((entry) => !isEntryEmpty(module, entry)) as Resume[M];
  const sections: Record<OrderedModule, () => void> = {
    summary: () => {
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
  function list<M extends "certificates" | "languages">(module: M, line: (entry: Resume[M][number]) => string) {
    const entries = filled(module);
    if (entries.length === 0) return;
    out.push("", title(module, 2), ...entries.map((entry) => `- ${line(entry)}`).filter((text) => text !== "- "));
  }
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
const AGE = /^(?:age|年龄)\s*[:：]?\s*\d{1,2}\s*(?:岁|years? old)?$/i;
const URL = /(?:https?:\/\/|www\.)[^\s<>()]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|dev|me|co|ai|cn|edu|gov|info|app|so|xyz|uk|us|de|fr|jp|tech|sh)\b\/?[^\s<>()]*/i;

const MONTH_TOKEN =
  /(\d{4})\s*[./-]\s*(\d{1,2})(?!\d)|(\d{4})\s*年\s*(\d{1,2})\s*月?|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+(\d{4})|(\d{1,2})\s*\/\s*(\d{4})(?!\d)/;

const NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function monthIn(text: string, from = 0): { value: string; start: number; end: number } | null {
  const found = MONTH_TOKEN.exec(text.slice(from));
  if (!found) return null;
  const [year, month] = found[1] ? [found[1], found[2]] : found[3] ? [found[3], found[4]] : found[5] ? [found[6], String(NAMES.indexOf(found[5].toLowerCase().slice(0, 3)) + 1)] : [found[8], found[7]];
  if (Number(month) < 1 || Number(month) > 12) return monthIn(text, from + found.index + 1);
  return { value: toMonth(year, month), start: from + found.index, end: from + found.index + found[0].length };
}

const YEAR_ONLY = /\b(\d{4})\b(?!\s*[./年]\s*\d)(?!\s*[-–—]\s*\d\d\b)/;

function dateIn(text: string, from = 0): { value: string; start: number; end: number } | null {
  const whole = monthIn(text, from);
  const year = whole ? null : YEAR_ONLY.exec(text.slice(from));
  return whole ?? (year ? { value: year[1], start: from + year.index, end: from + year.index + year[0].length } : null);
}

const STILL_GOING = /^\s*\(?\s*(?:present|now|current|至今|现在|目前)/i;
const DASH = /^\s*(?:–|-|—|~|\bto\b|\buntil\b|至|直到)\s*/;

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
  const between = second ? after.slice(0, second.start).trim() : "";
  if (second && (between === "" || between === "(")) return { period: { start: first.value, end: second.value, current: false }, from: first.start, to: text.length - (after.length - second.end) };
  return through("", false);
}

export function periodIn(text: string): { start: string; end: string; current: boolean } | null {
  return spanIn(text)?.period ?? null;
}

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
  if (!one || !/^[\s年月日]*$/.test(text.slice(one.end)) || (text.slice(0, one.start).trim() && !/[,，·|—–-]\s*$/.test(text.slice(0, one.start)))) return null;
  return { period: { start: one.value, end: "", current: false }, from: one.start, to: one.end, span: false };
}

function dateOf(text: string): string {
  let last = "";
  for (let at = 0; ; ) {
    const found = dateIn(text, at);
    if (!found) return last;
    last = found.value;
    at = found.end;
  }
}

function onlyDate(part: string): boolean {
  const found = dateIn(part);
  return found !== null && `${part.slice(0, found.start)}${part.slice(found.end)}`.replace(/[\s年月日,，.。()（）]/g, "") === "";
}

function givenBy(tail: string): { issuer: string; date: string } {
  const parts = tail.split(/\s*[,，]\s*|\s*·\s*/).map((part) => part.trim()).filter(Boolean);
  const date = parts.length > 0 && onlyDate(parts[parts.length - 1]) ? dateIn(parts.pop() ?? "")?.value ?? "" : dateOf(tail);
  return { issuer: parts.join(", ").replace(/\([^)]*\)/g, "").trim(), date };
}

function titled(text: string): { primary: string; secondary: string } {
  const parts = text.split(/\s*[—–|:：·•]\s*|\s+[-–]\s+/);
  return { primary: (parts[0] ?? "").trim(), secondary: parts.slice(1).join(", ").trim() };
}

const COMPANY_END = /^(?:inc|llc|ltd|corp|co|gmbh|plc|s\.?[ap]\.?a|limited|incorporated|company|bv|ag|ab|as|oy|kk|pty)\b\.?$|(?:有限公司|有限责任公司|股份有限公司|集团|公司)$/i;

function divided(text: string): [string, string] {
  const cut = /^([^,，]+)[,，]\s*(.+)$/.exec(text);
  return cut && !COMPANY_END.test(cut[2]) ? [cut[1].trim(), cut[2].trim()] : [text, ""];
}

function namedRole(text: string): [string, string] {
  const split = titled(text);
  return split.secondary ? [split.primary, split.secondary] : divided(split.primary);
}

const DEGREE = /^(?:(?:b\.?s\.?c?|b\.?a|b\.?e|b\.?b\.?a|b\.?tech|m\.?s\.?c?|m\.?a|m\.?b\.?a|m\.?e|m\.?f\.?a|m\.?phil|ph\.?d|bachelor|master|doctor|diploma|associate|certificate)\b|本科|学士|硕士|博士|大专|专科)/i;

function schoolOf(text: string): { school: string; degree: string; field: string } {
  const parts = text.split(/\s*[,，]\s*|\s+·\s+/).map((part) => part.trim()).filter(Boolean);
  if (!/\s+·\s+/.test(text) && !parts.slice(1).some((part) => DEGREE.test(part))) return { school: parts.join(", "), degree: "", field: "" };
  return { school: parts[0] ?? "", degree: parts[1] ?? "", field: parts.slice(2).join(", ") };
}

const ROLE = /engineer|developer|designer|manager|analyst|consultant|intern|scientist|director|lead\b|architect|specialist|coordinator|assistant|officer|head\b|founder|partner|researcher|attorney|accountant|recruiter|editor|writer|teacher|工程师|设计师|经理|顾问|总监|专员|实习|负责人|分析师|架构师|研究员|讲师|主管|产品|运营|编辑/i;

function levelOf(text: string): string {
  const written = text.toLowerCase();
  return proficiencies.find((level) => (["en", "zh"] as const).some((language) => txIn(language, `proficiency.${level}`).toLowerCase() === written)) ?? text;
}

function simple(module: string): module is "certificates" | "languages" {
  return module === "certificates" || module === "languages";
}

function textual(module: string | null): module is "summary" | "skills" {
  return module === "summary" || module === "skills";
}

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

interface OwnSection {
  title: string;
  lines: string[];
}

interface OwnDraft {
  id: string;
  name: string;
  role: string;
  start: string;
  end: string;
  current: boolean;
  points: RichBlock[];
}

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
    const when = open !== null && !open.start && !open.end && !itemOf(line) ? timeIn(line.replace(/\*/g, "").trim()) : null;
    if (when && open) {
      open.start = when.period.start;
      open.end = when.period.end;
      open.current = when.period.current;
      continue;
    }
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

export function parseMarkdown(source: string): Partial<Resume> {
  const all = unbroken(source.replace(/\r\n?/g, "\n").split("\n"));
  const { main: lines, own } = sectionsOf(all);
  const basics = emptyBasics();
  for (const raw of lines) {
    const found = /^#\s+(.*?)\s*#*\s*$/.exec(raw.trim());
    if (found && sectionOfHeading(found[1]) === null) {
      basics.name = found[1].replace(/\*\*|__/g, "").trim();
      break;
    }
  }
  const summary: RichBlock[] = [];
  const say = (marked: string) => {
    const runs = markdownRuns(marked);
    if (runs.some((run) => run.text.trim() !== "")) summary.push({ runs });
  };
  const lists: Record<ListModule, Record<string, unknown>[]> = { work: [], education: [], projects: [], certificates: [], languages: [] };
  const skillsRich: RichBlock[] = [];
  const know = (marked: string, list: ListKind | null, level = 0) => {
    const runs = markdownRuns(marked);
    if (runs.some((run) => run.text.trim() !== "")) skillsRich.push({ runs, ...(list ? { list, level } : {}) });
  };
  let module: string | null = null;
  let record: Record<string, unknown> | null = null;
  let under = false;

  const start = (heading: string) => {
    const split = titled(heading);
    record = { id: uid() };
    if (module === "education") {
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
    const cut = module === "languages" ? /\s*[—–]\s*/ : /\s*[,，]\s*|\s*[—–·•]\s*/;
    const [head, ...rest] = item.split(cut);
    const tail = rest.join(", ").trim();
    if (module === "languages") lists.languages.push({ id: uid(), name: head, proficiency: levelOf(tail) });
    else lists.certificates.push({ id: uid(), name: head.trim(), ...givenBy(tail) });
  };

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
      if (sectionOfHeading(bare) !== null) {
        module = sectionOfHeading(bare);
        record = null;
      } else if (bare === basics.name) {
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
    const dated = heading !== null && module !== null && !simple(module) && !textual(module) && timeIn(bare) !== null;
    if (heading && !dated) {
      if (module === null) basics.title ||= bare;
      else if (module === "summary") say(heading[2].replace(/__/g, "").trim());
      else if (module === "skills") know(heading[2].replace(/__/g, "").trim(), null);
      else if (simple(module)) {
        entry(bare);
        under = true;
      } else start(bare);
      continue;
    }
    if (dated) record = null;
    const bareSection = bare.length <= 30 ? sectionOfHeading(bare) : null;
    if (bareSection) {
      module = bareSection;
      record = null;
      continue;
    }
    const item = heading ? null : itemOf(line);
    if (module === "summary") {
      say(item ? item.text : line);
      continue;
    }
    if (module === "skills") {
      const depth = (/^\s*/.exec(raw)?.[0] ?? "").replace(/\t/g, "  ").length;
      know(item ? item.text : line, item?.list ?? null, item !== null && skillsRich.at(-1)?.list && depth >= 2 ? 1 : 0);
      continue;
    }
    if (module === null) {
      if (itemOf(line)) continue;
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
        else if (!basics.location && (basics.email || basics.phone || basics.website) && /[,，]/.test(piece) && piece.split(/\s+/).length <= 5) basics.location = piece;
        else if (!basics.title) basics.title = piece;
        else if (!basics.location && piece.length <= 40 && !periodIn(piece)) basics.location = piece;
      }
      continue;
    }
    const body = (item ? item.text : bare).replace(/\*/g, "").trim();
    if (simple(module)) {
      const last = lists[module][lists[module].length - 1] as Record<string, unknown> | undefined;
      if (afterHeading && !item && body.length <= 40 && last) {
        if (module === "languages" && !last.proficiency) last.proficiency = levelOf(body);
        else if (module === "certificates" && !last.issuer && !last.date) Object.assign(last, givenBy(body));
        else entry(body);
      } else entry(body);
      continue;
    }
    const open = record as Record<string, unknown> | null;
    const timed = open !== null && (Boolean(open.start) || Boolean(open.end));
    const when = timeIn(body);
    const named = !item && body.length <= 36 && !/[。．.;；!！?？]$/.test(body) && !isUrl(body) && !when && !dateIn(body);
    const takes =
      open !== null && (module === "education" ? !open.degree || !open.field : module === "work" && (!open.role || (timed && !open.location && (open.points as unknown[]).length === 0)));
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
    if (!item && when) {
      const place = `${body.slice(0, when.from)} ${body.slice(when.to)}`.replace(/^[|·,，\s]+|[|·,，\s]+$/g, "").trim();
      const parts = place.split(/\s*·\s*/).map((part) => part.trim()).filter(Boolean);
      const key = module === "education" ? "school" : module === "work" ? "company" : "name";
      const school = module === "education" ? schoolOf(place) : null;
      const names = parts.length > 1 || (school ? school.degree !== "" : ROLE.test(divided(parts[0] ?? "")[1]));
      let target = record as Record<string, unknown> | null;
      const own = Boolean(names && target && target[key]);
      if (when.span || !timed || own) {
        if (own) target = start(parts.shift() ?? "");
        const current = target ?? start("");
        Object.assign(current, { start: when.period.start, end: when.period.end, ...(module === "work" ? { current: when.period.current } : {}) });
        const link = parts.findIndex((part) => isUrl(part));
        if (link >= 0 && module === "projects" && !current.link) current.link = parts.splice(link, 1)[0];
        if (module === "education") {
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
    const said = [...((current.points as RichBlock[] | undefined) ?? [])];
    const depth = (/^\s*/.exec(raw)?.[0] ?? "").replace(/\t/g, "  ").length;
    said.push({ runs: markdownRuns(item ? item.text : line), list: item?.list ?? "bullet", level: item && said.at(-1)?.list && depth >= 2 ? 1 : 0 });
    current.points = said;
  }

  const placed = (module: "work" | "education" | "projects") =>
    lists[module].map(({ points, ...record }) => ({ ...record, [module === "education" ? "notes" : "description"]: tidyRich((points as RichText | undefined) ?? []) }));
  const written = /[\u3400-\u9fff]/.test(source) ? "zh" : "en";
  return {
    basics,
    summary: tidyRich(summary),
    work: placed("work") as unknown as Resume["work"],
    education: placed("education") as unknown as Resume["education"],
    projects: placed("projects") as unknown as Resume["projects"],
    skills: tidyRich(skillsRich),
    certificates: lists.certificates as unknown as Resume["certificates"],
    languages: lists.languages as unknown as Resume["languages"],
    custom: own.map(ownOf),
    style: { ...defaultStyle, font: written === "zh" ? "system" : "inter" },
    template: "classic",
  };
}

export function assertReadable(content: Partial<Resume>): void {
  const something = (value: unknown): boolean =>
    typeof value === "string" ? value.trim() !== "" : Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
  const said = content.summary === undefined ? undefined : richEmpty(content.summary) ? undefined : content.summary;
  const knows = content.skills === undefined ? undefined : richEmpty(content.skills) ? undefined : content.skills;
  const own = (content.custom ?? []).some((module) => (module.kind === "text" ? !richEmpty(module.content) : module.records.some((record) => !isEntryEmpty(null, record))));
  if (
    ![content.basics?.name, said, knows, content.work, content.education, content.projects, content.certificates, content.languages].some(something) &&
    !own
  ) {
    throw new DataError("scanned");
  }
}
