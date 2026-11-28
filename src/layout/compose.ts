// A resume set on pages. Each template lays the resume's sections out its own
// way, into one column or two, and each column is cut into A4 pages. The page
// the preview shows and the page the PNG export draws both come from here,
// which is what keeps them the same.
import { dateStyleOf, fontFamily, formatMonth, isEntryEmpty, isModuleEmpty, isUrl } from "../domain/resume";
import type { ListModule, ModuleKey, Resume } from "../domain/resume";
import { moduleTitleIn, txIn } from "../i18n";
import { A4, paper } from "./document";
import type { BlockRef, Document, Item, Page, PlacedBlock } from "./document";
import { Flow, Group } from "./flow";
import type { Cluster, Run } from "./flow";
import type { Measurer } from "./measure";
import { paginate } from "./paginate";

/** The language a resume is written in, as far as its dates and levels go. */
export type PageLanguage = "zh" | "en";

/** A resume on its pages. */
export interface LaidOut {
  document: Document;
  /** By block key: what each record or section is called in the outline. */
  titles: Map<string, string>;
}

export const blockKey = (ref: BlockRef) => `${ref.module}/${ref.entryId ?? ""}`;

const LEVELS = ["native", "fluent", "professional", "conversational", "basic"] as const;

/** An accent a reader can make out on white: darkened until it stands out from the paper enough. */
export function readableAccent(accent: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(accent);
  if (!match) return paper.ink;
  const hex = match[1];
  let r = parseInt(hex.slice(0, 2), 16);
  let g = parseInt(hex.slice(2, 4), 16);
  let b = parseInt(hex.slice(4, 6), 16);
  const luminance = (red: number, green: number, blue: number) => {
    const channel = (value: number) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
  };
  let steps = 0;
  while (steps < 14 && 1.05 / (luminance(r, g, b) + 0.05) < 4.6) {
    r = Math.round(r * 0.86);
    g = Math.round(g * 0.86);
    b = Math.round(b * 0.86);
    steps++;
  }
  // An accent that reads as it is stays as the user wrote it.
  return steps === 0 ? accent : `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** A flat tint of the accent, for the band behind a column. */
function tint(accent: string, alpha: number): string {
  return `${readableAccent(accent)}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;
}

/** How one column of a template sets things. */
interface Look {
  nameScale: number;
  nameWeight: number;
  nameTracking: number;
  centered: boolean;
  /** Whether the template shows the photo, and as what. */
  photo: { width: number; height: number; radius: number } | null;
  titleScale: number;
  titleWeight: number;
  titleTracking: number;
  /** How a section's name is set off. */
  heading: "rule" | "sides";
  headingColor: "ink" | "accent";
  orgWeight: number;
  roleItalic: boolean;
  mark: string;
  /** The room between records of a section. */
  entryGap: number;
}

const classic: Look = {
  nameScale: 2.1,
  nameWeight: 700,
  nameTracking: -0.3,
  centered: false,
  photo: { width: 62, height: 78, radius: 4 },
  titleScale: 1.12,
  titleWeight: 500,
  titleTracking: 0,
  heading: "rule",
  headingColor: "ink",
  orgWeight: 700,
  roleItalic: false,
  mark: "•",
  entryGap: 6,
};

const serif: Look = {
  nameScale: 2.2,
  nameWeight: 700,
  nameTracking: 0.4,
  centered: true,
  photo: null,
  titleScale: 1.05,
  titleWeight: 400,
  titleTracking: 0.2,
  heading: "sides",
  headingColor: "accent",
  orgWeight: 600,
  roleItalic: true,
  mark: "–",
  entryGap: 7,
};

/** What a template lays the resume out with: its measures, colors and words. */
class Kit {
  readonly size: number;
  readonly lineHeight: number;
  readonly accent: string;
  readonly family: string;
  readonly language: PageLanguage;
  private readonly dateStyle: "numeric" | "long";

  constructor(
    readonly measurer: Measurer,
    readonly resume: Resume,
  ) {
    this.size = resume.style.fontSize;
    this.lineHeight = resume.style.fontSize * resume.style.lineHeight;
    this.accent = readableAccent(resume.style.accent);
    this.family = fontFamily(resume.style);
    this.language = dateStyleOf(resume);
    this.dateStyle = this.language === "zh" ? "numeric" : "long";
  }

  /** A column `width` points wide. */
  flow(width: number): Flow {
    return new Flow(this.measurer, width, { family: this.family, size: this.size, lineHeight: this.lineHeight, color: paper.ink });
  }

  /** A span of text in the column's font. Sizes are shares of the body's size. */
  run(text: string, style: { scale?: number; weight?: number; color?: string; italic?: boolean; tracking?: number; link?: string; underline?: boolean } = {}): Run {
    return {
      text,
      size: this.size * (style.scale ?? 1),
      weight: style.weight ?? 400,
      color: style.color ?? paper.ink,
      italic: style.italic,
      tracking: style.tracking,
      link: style.link,
      underline: style.underline,
    };
  }

  /** A month as the resume writes it. */
  date(month: string): string {
    return formatMonth(month, this.language, this.dateStyle);
  }

  /** A start and an end as one span of time; one still going ends in the present. */
  period(start: string, end: string, current = false): string {
    const from = this.date(start);
    const to = current ? txIn(this.language, "date.present") : this.date(end);
    return from && to ? `${from} – ${to}` : from || to;
  }

  /** A level the app knows, in the resume's language; any other as it was written. */
  level(level: string): string {
    const known = LEVELS.find((id) => id === level);
    return known ? txIn(this.language, `proficiency.${known}`) : level;
  }

  /** The address a link opens, for a website written with or without its scheme. */
  address(text: string): string | undefined {
    const value = text.trim();
    return isUrl(value) ? (/^https?:\/\//.test(value) ? value : `https://${value}`) : undefined;
  }

  /** The name of a section, in the resume's language. */
  sectionName(module: ModuleKey): string {
    return moduleTitleIn(this.language, module);
  }
}

interface TextStyle {
  scale?: number;
  weight?: number;
  color?: string;
  italic?: boolean;
  tracking?: number;
  link?: string;
  underline?: boolean;
}

/** One line that hangs under its mark: a point of a list. */
function point(group: Group, kit: Kit, runs: Run[], ref: BlockRef, mark: string, markColor: string, top: number, options: { align?: "left" | "center" } = {}): void {
  const lead = `${mark}  `;
  const hang = kit.measurer.width(lead, { family: kit.family, size: kit.size, weight: 400 }) + 1;
  group.para([kit.run(lead, { color: markColor }), ...runs], { ref, indent: hang, firstLine: -hang, top, align: options.align });
}

/** A record's first line: its name in bold, what it was beside it, and when beside that. */
function titled(group: Group, kit: Kit, name: string, detail: string, period: string, ref: BlockRef, look: Pick<Look, "orgWeight" | "roleItalic">, options: { detailColor?: string; detailScale?: number } = {}): void {
  const runs = [kit.run(name, { weight: look.orgWeight })];
  if (detail.trim()) runs.push(kit.run(`, ${detail.trim()}`, { italic: look.roleItalic, color: options.detailColor, scale: options.detailScale }));
  group.para(runs, { ref, end: period ? [kit.run(period, { scale: 0.95, color: paper.muted })] : undefined });
}

/** How to reach the person, on one line. */
function contacts(resume: Resume, kit: Kit): Run[] {
  const { email, phone, location, website } = resume.basics;
  const runs: Run[] = [];
  const add = (text: string, style: TextStyle = {}) => {
    if (!text.trim()) return;
    if (runs.length > 0) runs.push(kit.run("  ·  ", { scale: 0.95, color: paper.faint }));
    runs.push(kit.run(text, { scale: 0.95, color: paper.muted, ...style }));
  };
  add(email, email.includes("@") ? { link: `mailto:${email}` } : {});
  add(phone);
  add(location);
  add(website, { link: kit.address(website), underline: true });
  return runs;
}

/** Who the person is, at the top of the column. */
function head(flow: Flow, kit: Kit, look: Look): void {
  const resume = kit.resume;
  const ref: BlockRef = { module: "basics" };
  const photo = look.photo && resume.basics.avatar ? { ...look.photo, src: resume.basics.avatar } : null;
  const beside = photo ? photo.width + 14 : 0;
  const align = look.centered ? "center" : "left";
  flow.group({ ref, top: 0, keepWithNext: true }, (group) => {
    const lines = kit.flow(flow.width - beside);
    lines.para([kit.run(resume.basics.name, { scale: look.nameScale, weight: look.nameWeight, tracking: look.nameTracking })], { ref, align, lineHeight: kit.lineHeight * look.nameScale * 1.05 });
    if (resume.basics.title.trim()) lines.para([kit.run(resume.basics.title, { scale: look.titleScale, weight: look.titleWeight, color: kit.accent })], { ref, top: 2, align });
    const ways = contacts(resume, kit);
    if (ways.length > 0) lines.para(ways, { ref, top: 4, align });
    let y = 0;
    for (const cluster of lines.clusters) {
      group.add(cluster.items, beside, y + cluster.top);
      y += cluster.top + cluster.height;
    }
    if (photo) group.add([{ kind: "image", x: 0, y: 0, width: photo.width, height: photo.height, radius: photo.radius, src: photo.src, ref }], 0, 0);
    group.atLeast(photo?.height ?? 0);
  });
}

/** A section's name, set off the way the template does. */
function heading(flow: Flow, kit: Kit, title: string, ref: BlockRef, look: Look, top: number): void {
  const face = { family: kit.family, size: kit.size * look.titleScale, weight: look.titleWeight, tracking: look.titleTracking };
  flow.group({ ref, top, keepWithNext: true }, (group) => {
    group.para([kit.run(title, { scale: look.titleScale, weight: look.titleWeight, tracking: look.titleTracking, color: look.headingColor === "accent" ? kit.accent : paper.ink })], { ref, align: look.centered ? "center" : "left" });
    if (look.heading === "sides") {
      const side = (flow.width - kit.measurer.width(title, face)) / 2 - 12;
      if (side > 0) {
        const middle = kit.lineHeight * look.titleScale * 0.52;
        group.add(
          [
            { kind: "rule", x: 0, y: middle, width: side, height: 0.6, radius: 0, color: paper.faint, ref },
            { kind: "rule", x: flow.width - side, y: middle, width: side, height: 0.6, radius: 0, color: paper.faint, ref },
          ],
          0,
          0,
        );
      }
    } else {
      group.rule({ ref, thickness: 0.9, color: paper.ink });
    }
  });
}

/** What the person says of themselves. */
function summary(flow: Flow, kit: Kit, look: Look, top: number): void {
  const ref: BlockRef = { module: "summary" };
  const align = look.centered ? "center" : "left";
  heading(flow, kit, kit.sectionName("summary"), ref, look, top);
  flow.group({ ref, top: 6, breakable: true }, (group) => {
    kit.resume.summary
      .split("\n")
      .filter((paragraph) => paragraph.trim())
      .forEach((paragraph, index, all) => {
        void all;
        group.para([kit.run(paragraph)], { ref, top: index === 0 ? 0 : 4, align });
      });
  });
}

/** Writes a section's name at the top of the column; each template does it its own way. */
type Open = (module: ListModule, ref: BlockRef) => void;

function workSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.work.filter((entry) => !isEntryEmpty("work", entry));
  if (entries.length === 0) return;
  open("work", { module: "work" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "work", entryId: entry.id };
    flow.group({ ref: own, top: index === 0 ? 7 : entryGap, breakable: true }, (group) => {
      titled(group, kit, entry.company, entry.role, kit.period(entry.start, entry.end, entry.current), own, look);
      if (entry.location.trim()) group.para([kit.run(entry.location, { scale: 0.95, color: paper.muted })], { ref: own, top: 1 });
      entry.description.filter((line) => line.trim()).forEach((line, at) => point(group, kit, [kit.run(line)], own, look.mark, paper.muted, at === 0 ? 3 : 1));
    });
  });
}

function educationSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.education.filter((entry) => !isEntryEmpty("education", entry));
  if (entries.length === 0) return;
  open("education", { module: "education" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "education", entryId: entry.id };
    flow.group({ ref: own, top: index === 0 ? 7 : entryGap, breakable: true }, (group) => {
      const study = [entry.degree, entry.field].filter((part) => part.trim()).join(", ");
      titled(group, kit, entry.school, study, kit.period(entry.start, entry.end), own, { orgWeight: look.orgWeight, roleItalic: false }, { detailColor: paper.muted });
      if (entry.notes.trim()) point(group, kit, [kit.run(entry.notes)], own, look.mark, paper.muted, 3);
    });
  });
}

function projectSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.projects.filter((entry) => !isEntryEmpty("projects", entry));
  if (entries.length === 0) return;
  open("projects", { module: "projects" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "projects", entryId: entry.id };
    flow.group({ ref: own, top: index === 0 ? 7 : entryGap, breakable: true }, (group) => {
      titled(group, kit, entry.name, entry.role, kit.period(entry.start, entry.end), own, look);
      if (entry.link.trim()) group.para([kit.run(entry.link.trim(), { scale: 0.95, color: kit.accent, link: kit.address(entry.link), underline: true })], { ref: own, top: 1 });
      entry.description.filter((line) => line.trim()).forEach((line, at) => point(group, kit, [kit.run(line)], own, look.mark, paper.muted, at === 0 ? 3 : 1));
    });
  });
}

/** A list of single lines (skills, languages): one group, so that a page's edge never leaves its heading with one line. */
function listOfPoints(flow: Flow, kit: Kit, look: Look, open: Open, module: "skills" | "languages", line: (ref: BlockRef) => Run[] | null, refs: { ref: BlockRef }[]): void {
  if (refs.length === 0) return;
  open(module, { module });
  flow.group({ ref: { module }, top: 7, breakable: true }, (group) => {
    let at = 0;
    for (const { ref } of refs) {
      const runs = line(ref);
      if (!runs) continue;
      point(group, kit, runs, ref, look.mark, paper.muted, at++ === 0 ? 0 : 1);
    }
  });
}

function skillSection(flow: Flow, kit: Kit, look: Look, open: Open): void {
  const refs = kit.resume.skills.filter((entry) => !isEntryEmpty("skills", entry)).map((entry) => ({ ref: { module: "skills", entryId: entry.id } as BlockRef }));
  listOfPoints(flow, kit, look, open, "skills", (ref) => {
    const entry = kit.resume.skills.find((candidate) => candidate.id === ref.entryId);
    if (!entry) return null;
    const runs = [kit.run(entry.name)];
    if (entry.level.trim()) runs.push(kit.run(`  —  ${entry.level.trim()}`, { color: paper.muted }));
    return runs;
  }, refs);
}

function languageSection(flow: Flow, kit: Kit, look: Look, open: Open): void {
  const refs = kit.resume.languages.filter((entry) => !isEntryEmpty("languages", entry)).map((entry) => ({ ref: { module: "languages", entryId: entry.id } as BlockRef }));
  listOfPoints(flow, kit, look, open, "languages", (ref) => {
    const entry = kit.resume.languages.find((candidate) => candidate.id === ref.entryId);
    if (!entry) return null;
    const runs = [kit.run(entry.name)];
    if (entry.proficiency.trim()) runs.push(kit.run(`  —  ${kit.level(entry.proficiency)}`, { color: paper.muted }));
    return runs;
  }, refs);
}

function certificateSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.certificates.filter((entry) => !isEntryEmpty("certificates", entry));
  if (entries.length === 0) return;
  open("certificates", { module: "certificates" });
  flow.group({ ref: { module: "certificates" }, top: 7, breakable: true }, (group) => {
    entries.forEach((entry, index) => {
      const own: BlockRef = { module: "certificates", entryId: entry.id };
      const when = isMonth(entry.date) ? kit.date(entry.date) : entry.date.trim();
      group.gap(index === 0 ? 0 : entryGap);
      titled(group, kit, entry.name, entry.issuer, when, own, { orgWeight: look.orgWeight, roleItalic: false }, { detailColor: paper.muted });
    });
  });
}

/** Every section that holds records, in the order the resume shows them. */
function sections(flow: Flow, kit: Kit, look: Look, open: Open): void {
  workSection(flow, kit, look, open, look.entryGap);
  educationSection(flow, kit, look, open, look.entryGap);
  projectSection(flow, kit, look, open, look.entryGap);
  skillSection(flow, kit, look, open);
  certificateSection(flow, kit, look, open, look.entryGap);
  languageSection(flow, kit, look, open);
}

function isMonth(text: string): boolean {
  return /^\d{4}-\d{2}$/.test(text);
}

/** The resume in one column. */
function oneColumn(kit: Kit, width: number): Cluster[] {
  const resume = kit.resume;
  const look = resume.template === "serif" ? serif : classic;
  const flow = kit.flow(width);
  head(flow, kit, look);
  if (!isModuleEmpty(resume, "summary")) summary(flow, kit, look, resume.style.sectionGap);
  sections(flow, kit, look, (module, ref) => heading(flow, kit, kit.sectionName(module), ref, look, resume.style.sectionGap));
  return flow.clusters;
}

/** A section's name in the main column of the two-column template, behind the accent bar. */
function barHeading(flow: Flow, kit: Kit, module: ModuleKey, top: number): void {
  const ref: BlockRef = { module };
  flow.group({ ref, top, keepWithNext: true }, (group) => {
    group.add([{ kind: "fill", x: 0, y: 1, width: 3, height: kit.lineHeight * 1.1 - 2, radius: 1.5, color: kit.accent, ref }], 0, 0);
    group.para([kit.run(kit.sectionName(module), { scale: 1.1, weight: 700 })], { ref, indent: 9 });
  });
}

/** The two-column template: who the person is and what they know beside what they did. */
function twoColumns(kit: Kit, margin: number, width: number): Item[][] {
  const resume = kit.resume;
  const sideWidth = Math.round(width * 0.34);
  const gutter = 20;
  const side = kit.flow(sideWidth);
  const main = kit.flow(width - sideWidth - gutter);
  const gap = resume.style.sectionGap;
  const basics: BlockRef = { module: "basics" };

  // The side column: the photo, how to reach the person, and what they know.
  if (resume.basics.avatar) side.image({ ref: basics, width: 64, height: 64, radius: 32, src: resume.basics.avatar, align: "center", keepWithNext: true });
  const ways = contacts(resume, kit).filter((run) => run.text !== "  ·  ");
  ways.forEach((run, index) => {
    side.para([run], { ref: basics, top: 5, align: "center" }, { keepWithNext: index < ways.length - 1 });
  });
  const sideHeading: Open = (module, ref) => {
    side.group({ ref, top: gap, keepWithNext: true }, (group) => {
      group.para([kit.run(kit.sectionName(module), { scale: 1.05, weight: 700, color: kit.accent })], { ref });
      group.rule({ ref, thickness: 1.2, color: kit.accent, width: 22 });
    });
  };
  // In the side column a record is its name over its detail, not a point in a list.
  const named = <T extends { id: string; name: string }>(module: ListModule, entries: T[], detail: (entry: T) => string) => {
    if (entries.length === 0) return;
    sideHeading(module, { module });
    entries.forEach((entry, index) => {
      const own: BlockRef = { module, entryId: entry.id };
      side.group({ ref: own, top: index === 0 ? 6 : 5 }, (group) => {
        group.para([kit.run(entry.name, { weight: 600 })], { ref: own });
        const text = detail(entry);
        if (text.trim()) group.para([kit.run(text, { scale: 0.9, color: paper.muted })], { ref: own, top: 0.5 });
      });
    });
  };
  named(
    "skills",
    resume.skills.filter((entry) => !isEntryEmpty("skills", entry)),
    (entry) => entry.level,
  );
  named(
    "languages",
    resume.languages.filter((entry) => !isEntryEmpty("languages", entry)),
    (entry) => kit.level(entry.proficiency),
  );
  named(
    "certificates",
    resume.certificates.filter((entry) => !isEntryEmpty("certificates", entry)),
    (entry) => {
      return [entry.issuer.trim(), isMonth(entry.date) ? kit.date(entry.date) : entry.date.trim()].filter(Boolean).join(" · ");
    },
  );

  // The main column: the name, what the person says of themselves, and what they did.
  main.para([kit.run(resume.basics.name, { scale: 1.9, weight: 700, tracking: -0.2 })], { ref: basics, lineHeight: kit.lineHeight * 1.9 }, { keepWithNext: true });
  if (resume.basics.title.trim()) main.para([kit.run(resume.basics.title, { scale: 1.1, weight: 500, color: kit.accent })], { ref: basics, top: 2 }, { keepWithNext: true });
  const look: Look = { ...classic, photo: null };
  if (!isModuleEmpty(resume, "summary")) {
    const ref: BlockRef = { module: "summary" };
    barHeading(main, kit, "summary", gap);
    main.group({ ref, top: 6, breakable: true }, (group) => {
      resume.summary
        .split("\n")
        .filter((paragraph) => paragraph.trim())
        .forEach((paragraph, index) => group.para([kit.run(paragraph)], { ref, top: index === 0 ? 0 : 4 }));
    });
  }
  workSection(main, kit, look, (module) => barHeading(main, kit, module, gap), 6);
  educationSection(main, kit, look, (module) => barHeading(main, kit, module, gap), 6);
  projectSection(main, kit, look, (module) => barHeading(main, kit, module, gap), 6);

  const height = A4.height - margin * 2;
  const sidePages = paginate(side.clusters, height);
  const mainPages = paginate(main.clusters, height);
  const count = Math.max(sidePages.length, mainPages.length);
  const pages: Item[][] = [];
  for (let index = 0; index < count; index++) {
    const band: Item = { kind: "fill", x: -margin, y: -margin, width: margin + sideWidth + 14, height: A4.height, radius: 0, color: tint(resume.style.accent, 0.07), ref: basics };
    pages.push([band, ...(sidePages[index] ?? []), ...(mainPages[index] ?? []).map((item) => ({ ...item, x: item.x + sideWidth + gutter }))]);
  }
  return pages;
}

/** Lays a resume out on A4 pages in its template and style. */
export function layoutResume(resume: Resume, measurer: Measurer): LaidOut {
  const kit = new Kit(measurer, resume);
  const margin = resume.style.margin;
  const width = A4.width - margin * 2;
  const laid = resume.template === "twocolumn" ? twoColumns(kit, margin, width) : paginate(oneColumn(kit, width), A4.height - margin * 2);
  const pages: Page[] = laid.map((items, index) => ({
    index,
    width: A4.width,
    height: A4.height,
    items: items.map((item) => ({ ...item, x: item.x + margin, y: item.y + margin })),
  }));

  // Each record's box on each page it reaches, for the editor to scroll to and light up.
  const boxes = new Map<string, PlacedBlock[]>();
  for (const page of pages) {
    for (const item of page.items) {
      if (item.kind === "fill" && item.height > A4.height - 1) continue;
      const parts = boxes.get(blockKey(item.ref)) ?? [];
      boxes.set(blockKey(item.ref), parts);
      const part = parts.find((candidate) => candidate.page === page.index);
      if (part) {
        const right = Math.max(part.x + part.width, item.x + item.width);
        const bottom = Math.max(part.y + part.height, item.y + item.height);
        part.x = Math.min(part.x, item.x);
        part.y = Math.min(part.y, item.y);
        part.width = right - part.x;
        part.height = bottom - part.y;
      } else {
        parts.push({ ref: item.ref, title: "", page: page.index, x: item.x, y: item.y, width: item.width, height: item.height });
      }
    }
  }
  const titles = new Map<string, string>();
  const blocks: PlacedBlock[] = [];
  for (const [key, parts] of boxes) {
    const title = entryTitle(resume, parts[0].ref) ?? moduleTitleIn(kit.language, parts[0].ref.module);
    titles.set(key, title);
    blocks.push(...parts.map((part) => ({ ...part, title })));
  }
  return { document: { width: A4.width, height: A4.height, pages, blocks }, titles };
}

/** What a record is called in the outline: its company, school or name. */
export function entryTitle(resume: Resume, ref: BlockRef): string | undefined {
  if (ref.entryId === undefined) return undefined;
  for (const module of ["work", "education", "projects", "skills", "certificates", "languages"] as const) {
    const entry = (resume[module] as { id: string; company?: string; school?: string; name?: string }[]).find((candidate) => candidate.id === ref.entryId);
    if (entry) return entry.company || entry.school || entry.name || "";
  }
  return undefined;
}
