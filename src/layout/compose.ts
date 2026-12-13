// A resume set on pages. Each template lays the resume's sections out its own
// way, into one column or two, and each column is cut into A4 pages. The page
// the preview shows and the page the PNG export draws both come from here,
// which is what keeps them the same.
import { customModuleOf, dateStyleOf, fontFamily, formatMonth, isEntryEmpty, isProficiency, isUrl, listModules, sectionOrderOf, showsSection, toUrl } from "../domain/resume";
import type { CustomModule, ListModule, OrderedModule, Resume, SectionKey } from "../domain/resume";
import type { Align, RichBlock, RichText } from "../domain/rich";
import { numbersOf } from "../domain/rich";
import { sectionTitleIn, txIn } from "../i18n";
import { A4, luminance, paper } from "./document";
import type { BlockRef, Document, Item, Page, PlacedBlock } from "./document";
import { Flow, Group } from "./flow";
import type { Cluster, Run } from "./flow";
import type { Measurer } from "./measure";
import { pictureSize } from "./picture";
import { paginate } from "./paginate";

/** The language a resume is written in, as far as its dates and levels go. */
export type PageLanguage = "zh" | "en";

/** A resume on its pages. */
export interface LaidOut {
  document: Document;
}

export const blockKey = (ref: BlockRef) => `${ref.module}/${ref.entryId ?? ""}`;

/** An accent a reader can make out on white: darkened until it stands out from the paper enough. */
export function readableAccent(accent: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(accent);
  if (!match) return paper.ink;
  const hex = match[1];
  let r = parseInt(hex.slice(0, 2), 16);
  let g = parseInt(hex.slice(2, 4), 16);
  let b = parseInt(hex.slice(4, 6), 16);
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
  /** The title set in italic. */
  titleItalic: boolean;
  /** How a section's name is set off. */
  heading: "rule" | "sides" | "above" | "none";
  headingColor: "ink" | "accent" | "muted" | "faint";
  headingScale: number;
  headingWeight: number;
  headingTracking: number;
  orgWeight: number;
  roleItalic: boolean;
  mark: string;
  /** The room between records of a section. */
  entryGap: number;
  /** A hairline under the head, before the first section. */
  headRule: boolean;
  /** A tinted band behind the head, the width of the column: the head the template sets apart. */
  headBand: boolean;
  /** A hairline between the records of a section. */
  entryRule: boolean;
  /** A rail down the records of a section, with a dot at each record's head. */
  rail: boolean;
}

const classic: Look = {
  nameScale: 2.1,
  nameWeight: 700,
  nameTracking: -0.3,
  centered: false,
  photo: { width: 64, height: 64, radius: 4 },
  titleScale: 1.12,
  titleWeight: 500,
  titleTracking: 0,
  titleItalic: false,
  heading: "rule",
  headingColor: "ink",
  headingScale: 1.12,
  headingWeight: 500,
  headingTracking: 0,
  orgWeight: 700,
  roleItalic: false,
  mark: "•",
  entryGap: 6,
  headRule: true,
  headBand: false,
  entryRule: false,
  rail: false,
};

const serif: Look = {
  nameScale: 2.2,
  nameWeight: 700,
  nameTracking: 0.4,
  centered: true,
  photo: { width: 64, height: 64, radius: 4 },
  titleScale: 1.05,
  titleWeight: 400,
  titleTracking: 0.2,
  titleItalic: true,
  heading: "sides",
  headingColor: "accent",
  headingScale: 1.05,
  headingWeight: 400,
  headingTracking: 0.2,
  orgWeight: 600,
  roleItalic: true,
  mark: "–",
  entryGap: 7,
  headRule: false,
  headBand: false,
  entryRule: false,
  rail: false,
};

const swiss: Look = {
  nameScale: 2.35,
  nameWeight: 800,
  nameTracking: -0.5,
  centered: false,
  photo: { width: 64, height: 64, radius: 3 },
  titleScale: 1.12,
  titleWeight: 500,
  titleTracking: 0,
  titleItalic: false,
  heading: "above",
  headingColor: "ink",
  headingScale: 1.05,
  headingWeight: 800,
  headingTracking: 0.5,
  orgWeight: 700,
  roleItalic: false,
  mark: "–",
  entryGap: 7,
  headRule: false,
  headBand: false,
  entryRule: false,
  rail: false,
};

const minimal: Look = {
  nameScale: 1.95,
  nameWeight: 300,
  nameTracking: 0.6,
  centered: false,
  photo: { width: 64, height: 64, radius: 32 },
  titleScale: 1,
  titleWeight: 400,
  titleTracking: 0.4,
  titleItalic: false,
  heading: "none",
  headingColor: "faint",
  headingScale: 0.82,
  headingWeight: 600,
  headingTracking: 1.6,
  orgWeight: 600,
  roleItalic: false,
  mark: "–",
  entryGap: 12,
  headRule: false,
  headBand: false,
  entryRule: true,
  rail: false,
};

const timeline: Look = {
  nameScale: 2,
  nameWeight: 700,
  nameTracking: -0.2,
  centered: false,
  photo: { width: 64, height: 64, radius: 32 },
  titleScale: 1.1,
  titleWeight: 600,
  titleTracking: 0,
  titleItalic: false,
  heading: "rule",
  headingColor: "ink",
  headingScale: 1.05,
  headingWeight: 700,
  headingTracking: 0.3,
  orgWeight: 700,
  roleItalic: false,
  mark: "–",
  entryGap: 8,
  headRule: false,
  headBand: false,
  entryRule: false,
  rail: true,
};

/** The campus-recruiting look: a smaller name and tighter records fit a first résumé on the page, under a rule that states where the head ends. */
const compactCareer: Look = {
  nameScale: 1.9,
  nameWeight: 700,
  nameTracking: -0.2,
  centered: false,
  photo: { width: 64, height: 64, radius: 4 },
  titleScale: 1.05,
  titleWeight: 500,
  titleTracking: 0,
  titleItalic: false,
  heading: "rule",
  headingColor: "ink",
  headingScale: 1.05,
  headingWeight: 600,
  headingTracking: 0.2,
  orgWeight: 700,
  roleItalic: false,
  mark: "•",
  entryGap: 4,
  headRule: true,
  headBand: false,
  entryRule: false,
  rail: false,
};

/** The modern-header look: a quiet, even flow under a head the accent tints — its one distinguishing mark, the words left text for the systems that read them. */
const modernHeader: Look = {
  nameScale: 2,
  nameWeight: 700,
  nameTracking: -0.2,
  centered: false,
  photo: { width: 64, height: 64, radius: 4 },
  titleScale: 1.08,
  titleWeight: 500,
  titleTracking: 0,
  titleItalic: false,
  heading: "rule",
  headingColor: "accent",
  headingScale: 1.05,
  headingWeight: 600,
  headingTracking: 0.2,
  orgWeight: 700,
  roleItalic: false,
  mark: "–",
  entryGap: 6,
  headRule: true,
  headBand: true,
  entryRule: false,
  rail: false,
};

/**
 * The one-column looks. Register a new template in the résumé's template list and defaults, both dictionaries and the
 * table of name/description pairs in `src/i18n/index.ts`, here or as a column arrangement of its own, and the gallery;
 * the landing's ported layout is brought over by hand. The layout tests walk the template list, so a template
 * registered without working pages fails there.
 */
const looks: Record<Exclude<Resume["template"], "twocolumn" | "asymmetric-sidebar">, Look> = {
  classic,
  serif,
  swiss,
  minimal,
  timeline,
  "compact-career": compactCareer,
  "modern-header": modernHeader,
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
  run(text: string, style: { size?: number; scale?: number; weight?: number; color?: string; italic?: boolean; tracking?: number; link?: string; underline?: boolean } = {}): Run {
    return {
      text,
      size: style.size ?? this.size * (style.scale ?? 1),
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

  /** A level the app has a word for, in the resume's language; any other as it was written. */
  level(level: string): string {
    return isProficiency(level) ? txIn(this.language, `proficiency.${level}`) : level;
  }

  /** The address a link opens, for a website written with or without its scheme; none for what is not one. */
  address(text: string): string | undefined {
    return isUrl(text.trim()) ? toUrl(text) : undefined;
  }

  /** The name of a section as the resume prints it: what its user calls a built-in, a module of the user's own by its own title — it has none of the app's to fall back to. */
  sectionName(module: SectionKey): string {
    const own = customModuleOf(this.resume, module);
    return own ? own.title : sectionTitleIn(this.language, module as OrderedModule, this.resume.sectionTitles);
  }
}

interface TextStyle {
  scale?: number;
  /** A size in points of its own, where a run is set in one: the page's body size where it is not. */
  size?: number;
  weight?: number;
  color?: string;
  italic?: boolean;
  tracking?: number;
  link?: string;
  underline?: boolean;
}

/** One line that hangs under its mark: a point of a list. A point a level deep stands a step in from the side, its mark with it, clear of the words above it. */
function point(group: Group, kit: Kit, runs: Run[], ref: BlockRef, mark: string, markColor: string, top: number, options: { align?: Align; level?: number } = {}): void {
  const lead = `${mark}  `;
  const hang = kit.measurer.width(lead, { family: kit.family, size: kit.size, weight: 400 }) + 1;
  // The step is the mark's own room and a breath besides: a deeper item's mark stands under what the item above it says, and no lower than its own.
  const inset = (options.level ?? 0) * (hang + 12);
  group.para([kit.run(lead, { color: markColor }), ...runs], { ref, indent: hang + inset, firstLine: -hang, top, align: options.align });
}

/**
 * The mark an item of a list hangs under: the template's bullet, or the number its list gives it — a letter for a list a level deep,
 * as the field draws it: a number inside a numbered list would read as one of its own, where the field writes `a.`.
 */
const markOf = (look: Look, block: RichBlock, number: number | null): string => {
  if (block.list !== "ordered" || number === null) return look.mark;
  return block.level ? `${String.fromCharCode(96 + ((number - 1) % 26) + 1)}.` : `${number}.`;
};

/** A record's first line: its name in bold, what it was beside it, and when beside that. */
function titled(group: Group, kit: Kit, name: string, detail: string, period: string, ref: BlockRef, look: Pick<Look, "orgWeight" | "roleItalic">, options: { detailColor?: string; detailScale?: number } = {}): void {
  const runs = [kit.run(name, { weight: look.orgWeight })];
  if (detail.trim()) runs.push(kit.run(`, ${detail.trim()}`, { italic: look.roleItalic, color: options.detailColor, scale: options.detailScale }));
  group.para(runs, { ref, end: period ? [kit.run(period, { scale: 0.95, color: paper.muted })] : undefined });
}

/** How to reach the person, on one line. */
function contacts(resume: Resume, kit: Kit): Run[] {
  const { email, phone, location, website, extras } = resume.basics;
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
  // What the user added to the head beside its fields: a pair with both its sides in, said as the resume's language says a label and its value.
  const colon = kit.language === "zh" ? "：" : ": ";
  for (const extra of extras) {
    if (!extra.label.trim() || !extra.value.trim()) continue;
    add(`${extra.label.trim()}${colon}${extra.value.trim()}`);
  }
  return runs;
}

/**
 * The box a template draws the photo in: its height the template's, and a card's width the picture's own shape — a portrait is not cut
 * square to fit a card — between bounds a head's line can hold. A circle keeps the square box the template gives it, for a circle of
 * another shape is an ellipse; a picture whose size cannot be read is drawn in the square, as it was.
 */
function photoBox(base: NonNullable<Look["photo"]>, src: string): { width: number; height: number; radius: number; src: string } {
  const round = base.radius >= base.height / 2;
  const size = round ? null : pictureSize(src);
  const width = size ? Math.min(96, Math.max(40, Math.round((base.height * size.width) / size.height))) : base.width;
  return { width, height: base.height, radius: base.radius, src };
}

/** Who the person is, at the top of the column. */
function head(flow: Flow, kit: Kit, look: Look): void {
  const resume = kit.resume;
  const ref: BlockRef = { module: "basics" };
  // The photo is drawn only while its resume shows it: hidden, the head lays out as if there were none, and the photo's data stays.
  const photo = look.photo && resume.basics.avatar && resume.basics.showAvatar ? photoBox(look.photo, resume.basics.avatar) : null;
  // A look that centers its words hangs the photo over them; the others set the words beside it.
  const above = photo !== null && look.centered;
  const beside = photo === null || above ? 0 : photo.width + 12;
  const align = look.centered ? "center" : "left";
  flow.group({ ref, top: 0, keepWithNext: true }, (group) => {
    const lines = kit.flow(flow.width - beside);
    lines.para([kit.run(resume.basics.name, { scale: look.nameScale, weight: look.nameWeight, tracking: look.nameTracking })], { ref, align, lineHeight: kit.lineHeight * look.nameScale * 1.05 });
    if (resume.basics.title.trim()) lines.para([kit.run(resume.basics.title, { scale: look.titleScale, weight: look.titleWeight, color: kit.accent, italic: look.titleItalic })], { ref, top: 2, align });
    const ways = contacts(resume, kit);
    if (ways.length > 0) lines.para(ways, { ref, top: 4, align });
    if (look.headRule) lines.rule({ ref, top: 8, thickness: 0.6, color: paper.faint });
    let y = above ? photo!.height + 8 : 0;
    for (const cluster of lines.clusters) {
      group.add(cluster.items, above ? 0 : beside, y + cluster.top);
      y += cluster.top + cluster.height;
    }
    if (photo) group.add([{ kind: "image", x: above ? (flow.width - photo.width) / 2 : 0, y: 0, width: photo.width, height: photo.height, radius: photo.radius, src: photo.src, ref }], 0, 0);
    group.atLeast(photo ? (above ? photo.height + 8 : photo.height) : 0);
    // A look that bands its head sets the tint down first, so every word of the head stands on it; the words keep the
    // place the photo's box gives them, the band breathing six points above and below and no further.
    if (look.headBand) {
      const content = Math.max(y, photo ? photo.height : 0);
      group.items.unshift({ kind: "fill", x: 0, y: -6, width: flow.width, height: content + 12, radius: 6, color: tint(resume.style.accent, 0.08), ref });
    }
  });
}

/** A section's name, set off the way the template does. */
function heading(flow: Flow, kit: Kit, title: string, ref: BlockRef, look: Look, top: number): void {
  const face = { family: kit.family, size: kit.size * look.headingScale, weight: look.headingWeight, tracking: look.headingTracking };
  const color = look.headingColor === "accent" ? kit.accent : look.headingColor === "muted" ? paper.muted : look.headingColor === "faint" ? paper.faint : paper.ink;
  flow.group({ ref, top, keepWithNext: true }, (group) => {
    if (look.heading === "above") {
      group.rule({ ref, thickness: 2, color: kit.accent });
      group.gap(5);
    }
    group.para([kit.run(title, { scale: look.headingScale, weight: look.headingWeight, tracking: look.headingTracking, color })], { ref, align: look.centered ? "center" : "left" });
    if (look.heading === "sides") {
      const side = (flow.width - kit.measurer.width(title, face)) / 2 - 12;
      if (side > 0) {
        const middle = kit.lineHeight * look.headingScale * 0.52;
        group.add(
          [
            { kind: "rule", x: 0, y: middle, width: side, height: 0.6, radius: 0, color: paper.faint, ref },
            { kind: "rule", x: flow.width - side, y: middle, width: side, height: 0.6, radius: 0, color: paper.faint, ref },
          ],
          0,
          0,
        );
      }
    } else if (look.heading === "rule") {
      group.rule({ ref, thickness: 0.9, color: paper.ink });
    }
  });
}

/** The weight the page sets what the user made bold in: the boldest face the fonts are kept in. */
const BOLD = 700;

/**
 * A rich text's block as the page sets it: what is bold in the bold face, what is italic in the italic, what is underlined under a
 * line, and a link under a line too, as every link of the page is, one to open from the page and from the PDF. `style` is what
 * the block's place sets for all of it.
 */
function richRuns(kit: Kit, block: RichBlock, style: { scale?: number; color?: string } = {}): Run[] {
  // A run of nothing but space is kept: it is the room between two words, whichever run it is made in.
  return block.runs.map((run) =>
    kit.run(run.text, {
      ...style,
      ...(run.size !== undefined ? { size: run.size } : {}),
      ...(run.bold ? { weight: BOLD } : {}),
      ...(run.italic ? { italic: true } : {}),
      ...(run.underline || run.link ? { underline: true } : {}),
      ...(run.link ? { link: run.link } : {}),
    }),
  );
}

/** What the person says of themselves: a paragraph for each of its blocks. */
function summary(flow: Flow, kit: Kit, look: Look, open: Open): void {
  const ref: BlockRef = { module: "summary" };
  const align = look.centered ? "center" : "left";
  open("summary", ref);
  flow.group({ ref, top: 6, breakable: true }, (group) => {
    let shown = 0;
    for (const block of kit.resume.summary) {
      if (block.runs.every((run) => run.text.trim() === "")) continue;
      group.para(richRuns(kit, block), { ref, top: shown++ === 0 ? 0 : 4, align: block.align ?? align });
    }
  });
}

/**
 * What is said of a record beyond its lines: a point for each of its blocks that is one, a paragraph for each that is not, and nothing
 * for one with nothing in it (D21). The first stands `top` under what came before, the rest a point apart.
 */
function points(group: Group, kit: Kit, rich: RichText, ref: BlockRef, look: Look, top: number): void {
  // The numbers a numbered list gives its items are counted over the text as it is kept, so a block with nothing in it still holds its place.
  const numbers = numbersOf(rich);
  let shown = 0;
  rich.forEach((block, at) => {
    if (block.runs.every((run) => run.text.trim() === "")) return;
    const gap = shown++ === 0 ? top : 1;
    if (block.list) point(group, kit, richRuns(kit, block), ref, markOf(look, block, numbers[at]), paper.muted, gap, { level: block.level, align: block.align });
    else group.para(richRuns(kit, block), { ref, top: gap, align: block.align });
  });
}

/** Writes a section's name at the top of the column; each template does it its own way. */
type Open = (module: SectionKey, ref: BlockRef) => void;

/** A record's closing hairline, when the template draws one between records. */
function entryEnd(group: Group, look: Look, ref: BlockRef, last: boolean): void {
  if (!look.entryRule || last) return;
  group.gap(8);
  group.rule({ ref, thickness: 0.5, color: paper.faint });
}

/** A record on a template's rail: the record set inside the column, a line down its left, and a dot at its head. */
function railed(group: Group, kit: Kit, flow: Flow, ref: BlockRef, gapAbove: number, build: (inner: Group) => void): void {
  const inset = 16;
  const inner = new Group(kit.measurer, flow.width - inset, flow.style);
  build(inner);
  const top = group.y;
  group.add(inner.items, inset, top);
  group.items.push({ kind: "rule", x: 0, y: -gapAbove, width: 1, height: gapAbove + top + inner.y, radius: 0, color: paper.faint, ref });
  group.items.push({ kind: "fill", x: -2.5, y: top + kit.lineHeight / 2 - 3, width: 6, height: 6, radius: 3, color: kit.accent, ref });
  group.y = top + inner.y;
}

function workSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.work.filter((entry) => !isEntryEmpty("work", entry));
  open("work", { module: "work" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "work", entryId: entry.id };
    const gapAbove = index === 0 ? 7 : entryGap;
    flow.group({ ref: own, top: gapAbove, breakable: true }, (group) => {
      const build = (inner: Group) => {
        titled(inner, kit, entry.company, entry.role, kit.period(entry.start, entry.end, entry.current), own, look);
        if (entry.location.trim()) inner.para([kit.run(entry.location, { scale: 0.95, color: paper.muted })], { ref: own, top: 1 });
        points(inner, kit, entry.description, own, look, 3);
      };
      if (look.rail) railed(group, kit, flow, own, gapAbove, build);
      else build(group);
      entryEnd(group, look, own, index === entries.length - 1);
    });
  });
}

function educationSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.education.filter((entry) => !isEntryEmpty("education", entry));
  open("education", { module: "education" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "education", entryId: entry.id };
    const gapAbove = index === 0 ? 7 : entryGap;
    flow.group({ ref: own, top: gapAbove, breakable: true }, (group) => {
      const build = (inner: Group) => {
        const study = [entry.degree, entry.field].filter((part) => part.trim()).join(", ");
        titled(inner, kit, entry.school, study, kit.period(entry.start, entry.end), own, { orgWeight: look.orgWeight, roleItalic: false }, { detailColor: paper.muted });
        points(inner, kit, entry.notes, own, look, 3);
      };
      if (look.rail) railed(group, kit, flow, own, gapAbove, build);
      else build(group);
      entryEnd(group, look, own, index === entries.length - 1);
    });
  });
}

function projectSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number): void {
  const entries = kit.resume.projects.filter((entry) => !isEntryEmpty("projects", entry));
  open("projects", { module: "projects" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "projects", entryId: entry.id };
    const gapAbove = index === 0 ? 7 : entryGap;
    flow.group({ ref: own, top: gapAbove, breakable: true }, (group) => {
      const build = (inner: Group) => {
        titled(inner, kit, entry.name, entry.role, kit.period(entry.start, entry.end), own, look);
        if (entry.link.trim()) inner.para([kit.run(entry.link.trim(), { scale: 0.95, color: kit.accent, link: kit.address(entry.link), underline: true })], { ref: own, top: 1 });
        points(inner, kit, entry.description, own, look, 3);
      };
      if (look.rail) railed(group, kit, flow, own, gapAbove, build);
      else build(group);
      entryEnd(group, look, own, index === entries.length - 1);
    });
  });
}

/** A list of single lines (languages): one group, so that a page's edge never leaves its heading with one line. */
function listOfPoints(flow: Flow, kit: Kit, look: Look, open: Open, module: "languages", line: (ref: BlockRef) => Run[] | null, refs: { ref: BlockRef }[]): void {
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

/** A rich text as a column sets it: a paragraph, or a point of a list, for each of its blocks that has words in it. */
function richBlocks(group: Group, kit: Kit, look: Look, rich: RichText, ref: BlockRef): void {
  const numbers = numbersOf(rich);
  let shown = 0;
  rich.forEach((block, at) => {
    if (block.runs.every((run) => run.text.trim() === "")) return;
    const top = shown++ === 0 ? 0 : 1;
    if (block.list) point(group, kit, richRuns(kit, block), ref, markOf(look, block, numbers[at]), paper.muted, top, { level: block.level, align: block.align });
    else group.para(richRuns(kit, block), { ref, top, align: block.align });
  });
}

/** What the person knows: one text, a paragraph or a point for each of its blocks, as the summary is. */
function skillSection(flow: Flow, kit: Kit, look: Look, open: Open): void {
  const ref: BlockRef = { module: "skills" };
  open("skills", ref);
  flow.group({ ref, top: 6, breakable: true }, (group) => richBlocks(group, kit, look, kit.resume.skills, ref));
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
  open("certificates", { module: "certificates" });
  flow.group({ ref: { module: "certificates" }, top: 7, breakable: true }, (group) => {
    entries.forEach((entry, index) => {
      const own: BlockRef = { module: "certificates", entryId: entry.id };
      const when = kit.date(entry.date);
      group.gap(index === 0 ? 0 : entryGap);
      titled(group, kit, entry.name, entry.issuer, when, own, { orgWeight: look.orgWeight, roleItalic: false }, { detailColor: paper.muted });
    });
  });
}

/** Every section that holds records, and what draws it on a page. `section` decides whether it is drawn at all. */
const recordSections: Record<ListModule, (flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number) => void> = {
  work: workSection,
  education: educationSection,
  projects: projectSection,
  certificates: certificateSection,
  languages: (flow, kit, look, open) => languageSection(flow, kit, look, open),
};

/** A module of the user's own: its text a paragraph a block, or its records like work's and projects', each said of itself in points (D27). */
function customSection(flow: Flow, kit: Kit, look: Look, open: Open, own: CustomModule, entryGap: number): void {
  open(own.id, { module: own.id });
  if (own.kind === "text") {
    const align = look.centered ? "center" : "left";
    flow.group({ ref: { module: own.id }, top: 6, breakable: true }, (group) => {
      let shown = 0;
      for (const block of own.content) {
        if (block.runs.every((run) => run.text.trim() === "")) continue;
        group.para(richRuns(kit, block), { ref: { module: own.id }, top: shown++ === 0 ? 0 : 4, align: block.align ?? align });
      }
    });
    return;
  }
  const records = own.records.filter((record) => !isEntryEmpty(null, record));
  records.forEach((record, index) => {
    const ref: BlockRef = { module: own.id, entryId: record.id };
    const gapAbove = index === 0 ? 7 : entryGap;
    flow.group({ ref, top: gapAbove, breakable: true }, (group) => {
      titled(group, kit, record.name, record.role, kit.period(record.start, record.end, record.current), ref, look);
      points(group, kit, record.description, ref, look, 3);
      entryEnd(group, look, ref, index === records.length - 1);
    });
  });
}

/** One section after the head, its heading before it: nothing at all while the resume hides it or has nothing of it to show. */
function section(flow: Flow, kit: Kit, look: Look, open: Open, module: SectionKey): void {
  if (!showsSection(kit.resume, module)) return;
  if (module === "summary") {
    summary(flow, kit, look, open);
    return;
  }
  if (module === "skills") {
    skillSection(flow, kit, look, open);
    return;
  }
  const own = customModuleOf(kit.resume, module);
  if (own) {
    customSection(flow, kit, look, open, own, look.entryGap);
    return;
  }
  recordSections[module as ListModule](flow, kit, look, open, look.entryGap);
}

/** The resume in one column. */
function oneColumn(kit: Kit, width: number): Cluster[] {
  const resume = kit.resume;
  const look = looks[resume.template as Exclude<Resume["template"], "twocolumn" | "asymmetric-sidebar">];
  const flow = kit.flow(width);
  head(flow, kit, look);
  // Each section's heading, the same for them all.
  const open: Open = (module, ref) => heading(flow, kit, kit.sectionName(module), ref, look, resume.style.sectionGap);
  for (const module of sectionOrderOf(resume)) section(flow, kit, look, open, module);
  return flow.clusters;
}

/** A section's name in the main column of the two-column template, behind the accent bar. */
function barHeading(flow: Flow, kit: Kit, module: SectionKey, top: number): void {
  const ref: BlockRef = { module };
  flow.group({ ref, top, keepWithNext: true }, (group) => {
    group.add([{ kind: "fill", x: 0, y: 1, width: 3, height: kit.lineHeight * 1.1 - 2, radius: 1.5, color: kit.accent, ref }], 0, 0);
    group.para([kit.run(kit.sectionName(module), { scale: 1.1, weight: 700 })], { ref, indent: 9 });
  });
}

/** The sections the two-column template sets in its side column: what the person knows. The others — a module of the user's own among them — go in the main column. */
const beside = ["languages", "certificates"] as const satisfies readonly OrderedModule[];
const isBeside = (module: SectionKey): module is (typeof beside)[number] => (beside as readonly SectionKey[]).includes(module);

/** The two-column template: who the person is and what they know beside what they did. */
function twoColumns(kit: Kit, margin: number, width: number): Item[][] {
  const resume = kit.resume;
  const sideWidth = Math.round(width * 0.34);
  const gutter = 20;
  const side = kit.flow(sideWidth);
  const main = kit.flow(width - sideWidth - gutter);
  const gap = resume.style.sectionGap;
  const basics: BlockRef = { module: "basics" };
  // The resume's order holds in each column on its own: a section never changes columns.
  const order = sectionOrderOf(resume);

  // The side column: the photo, how to reach the person, and what they know. The photo is drawn only while its resume shows it.
  if (resume.basics.avatar && resume.basics.showAvatar) side.image({ ref: basics, width: 64, height: 64, radius: 32, src: resume.basics.avatar, align: "center", keepWithNext: true });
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
  const named = <M extends (typeof beside)[number]>(module: M, detail: (entry: Resume[M][number]) => string) => {
    const entries = kit.resume[module].filter((entry) => !isEntryEmpty(module, entry));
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
  const known: Record<(typeof beside)[number], () => void> = {
    languages: () => named("languages", (entry) => kit.level(entry.proficiency)),
    certificates: () => named("certificates", (entry) => [entry.issuer.trim(), kit.date(entry.date)].filter(Boolean).join(" · ")),
  };
  // Skills is a text: its heading, then its paragraphs and points.
  const sideSkills = () => {
    sideHeading("skills", { module: "skills" });
    side.group({ ref: { module: "skills" }, top: 6, breakable: true }, (group) => richBlocks(group, kit, classic, resume.skills, { module: "skills" }));
  };
  // The main column opens with the name and the title, before any section: the head is always first, however the sections are ordered.
  main.para([kit.run(resume.basics.name, { scale: 1.9, weight: 700, tracking: -0.2 })], { ref: basics, lineHeight: kit.lineHeight * 1.9 }, { keepWithNext: true });
  if (resume.basics.title.trim()) main.para([kit.run(resume.basics.title, { scale: 1.1, weight: 500, color: kit.accent })], { ref: basics, top: 2 }, { keepWithNext: true });
  for (const module of order) {
    // The main column's sections are drawn through `section`, which draws nothing the page is not to show; the side column's are asked that here.
    if (module === "skills") {
      if (showsSection(resume, module)) sideSkills();
    } else if (!isBeside(module)) section(main, kit, { ...classic, photo: null, entryGap: 6 }, (named) => barHeading(main, kit, named, gap), module);
    else if (showsSection(resume, module)) known[module]();
  }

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

/** The sections the asymmetric template sets in its narrow column: what the person knows. Its certificates and everything else it says — a module of the user's own among them — go in the main column. */
const narrow = ["languages"] as const satisfies readonly OrderedModule[];
const isNarrow = (module: SectionKey): module is (typeof narrow)[number] => (narrow as readonly SectionKey[]).includes(module);

/**
 * The asymmetric template: a narrow column of about a third — who the person is and what they know — beside a main
 * column of about two thirds of what they did, so a résumé with little in it still fills its page (D30).
 */
function sidebar(kit: Kit, margin: number, width: number): Item[][] {
  const resume = kit.resume;
  const sideWidth = Math.round(width * 0.3);
  const gutter = 18;
  const side = kit.flow(sideWidth);
  const main = kit.flow(width - sideWidth - gutter);
  const gap = resume.style.sectionGap;
  const basics: BlockRef = { module: "basics" };
  // The resume's order holds in each column on its own: a section never changes columns.
  const order = sectionOrderOf(resume);

  // The narrow column: a card over the photo and the ways to reach the person, then a card for each thing they know.
  // Each card is a cluster of its own, so a small one moves whole between pages; one taller than a page is cut between
  // its lines instead, its tint going with them, as nothing of the resume runs past a page's edge.
  const room = A4.height - margin * 2;
  const card = (top: number, ref: BlockRef, build: (inner: Group) => void): void => {
    const inner = new Group(kit.measurer, side.width - 12, side.style);
    build(inner);
    side.group({ ref, top, breakable: inner.y + 10 > room }, (group) => {
      // The tint goes down first, so the card's words stand on it.
      group.items.push({ kind: "fill", x: 0, y: 0, width: side.width, height: inner.y + 10, radius: 5, color: tint(resume.style.accent, 0.06), ref });
      group.add(inner.items, 6, 5);
      group.y = inner.y + 10;
    });
  };
  const ways = contacts(resume, kit).filter((run) => run.text !== "  ·  ");
  // The photo is drawn only while its resume shows it, centered in the card as it is in the column (D29).
  const photoSrc = resume.basics.avatar && resume.basics.showAvatar ? resume.basics.avatar : null;
  if (photoSrc || ways.length > 0) {
    card(0, basics, (inner) => {
      if (photoSrc) inner.image({ ref: basics, width: 64, height: 64, radius: 32, src: photoSrc, align: "center" });
      ways.forEach((run) => inner.para([run], { ref: basics, top: 5, align: "center" }));
    });
  }
  // A thing they know is named over its entries, on a card of its own (D30).
  const carded = <M extends (typeof narrow)[number]>(module: M, detail: (entry: Resume[M][number]) => string) => {
    const entries = kit.resume[module].filter((entry) => !isEntryEmpty(module, entry));
    if (entries.length === 0) return;
    card(gap, { module }, (inner) => {
      inner.para([kit.run(kit.sectionName(module), { scale: 1.05, weight: 700, color: kit.accent })], { ref: { module } });
      inner.rule({ ref: { module }, thickness: 1.2, color: kit.accent, width: 22 });
      entries.forEach((entry, index) => {
        const own: BlockRef = { module, entryId: entry.id };
        inner.para([kit.run(entry.name, { weight: 600 })], { ref: own, top: index === 0 ? 4 : 5 });
        const text = detail(entry);
        if (text.trim()) inner.para([kit.run(text, { scale: 0.9, color: paper.muted })], { ref: own, top: 0.5 });
      });
    });
  };
  const known: Record<(typeof narrow)[number], () => void> = {
    languages: () => carded("languages", (entry) => kit.level(entry.proficiency)),
  };
  // Skills is a text of its own on a card, as the summary is a text in the main column.
  const sideSkills = () => {
    card(gap, { module: "skills" }, (inner) => {
      const ref: BlockRef = { module: "skills" };
      inner.para([kit.run(kit.sectionName("skills"), { scale: 1.05, weight: 700, color: kit.accent })], { ref });
      inner.rule({ ref, thickness: 1.2, color: kit.accent, width: 22 });
      inner.gap(4);
      richBlocks(inner, kit, classic, resume.skills, ref);
    });
  };
  // The main column opens with the name and the title, before any section: the head is always first, however the sections are ordered.
  main.para([kit.run(resume.basics.name, { scale: 1.9, weight: 700, tracking: -0.2 })], { ref: basics, lineHeight: kit.lineHeight * 1.9 }, { keepWithNext: true });
  if (resume.basics.title.trim()) main.para([kit.run(resume.basics.title, { scale: 1.1, weight: 500, color: kit.accent })], { ref: basics, top: 2 }, { keepWithNext: true });
  for (const module of order) {
    // The main column's sections are drawn through `section`, which draws nothing the page is not to show; the narrow column's are asked that here.
    if (module === "skills") {
      if (showsSection(resume, module)) sideSkills();
    } else if (!isNarrow(module)) section(main, kit, { ...classic, photo: null, entryGap: 6 }, (named) => barHeading(main, kit, named, gap), module);
    else if (showsSection(resume, module)) known[module]();
  }

  const height = A4.height - margin * 2;
  const sidePages = paginate(side.clusters, height);
  const mainPages = paginate(main.clusters, height);
  const count = Math.max(sidePages.length, mainPages.length);
  const pages: Item[][] = [];
  for (let index = 0; index < count; index++) {
    pages.push([...(sidePages[index] ?? []), ...(mainPages[index] ?? []).map((item) => ({ ...item, x: item.x + sideWidth + gutter }))]);
  }
  return pages;
}

/** Lays a resume out on A4 pages in its template and style. */
export function layoutResume(resume: Resume, measurer: Measurer): LaidOut {
  const kit = new Kit(measurer, resume);
  const margin = resume.style.margin;
  const width = A4.width - margin * 2;
  const laid = resume.template === "twocolumn" ? twoColumns(kit, margin, width) : resume.template === "asymmetric-sidebar" ? sidebar(kit, margin, width) : paginate(oneColumn(kit, width), A4.height - margin * 2);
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
  const blocks: PlacedBlock[] = [];
  for (const parts of boxes.values()) {
    const title = entryTitle(resume, parts[0].ref) ?? kit.sectionName(parts[0].ref.module);
    blocks.push(...parts.map((part) => ({ ...part, title })));
  }
  return { document: { width: A4.width, height: A4.height, pages, blocks } };
}

/** What a record is called on the page, where it can be pressed: its company, school or name — a record of a module of the user's own by its own. */
export function entryTitle(resume: Resume, ref: BlockRef): string | undefined {
  if (ref.entryId === undefined) return undefined;
  const own = customModuleOf(resume, ref.module);
  if (own) return own.records.find((record) => record.id === ref.entryId)?.name;
  for (const module of listModules) {
    const entry = (resume[module] as { id: string; company?: string; school?: string; name?: string }[]).find((candidate) => candidate.id === ref.entryId);
    if (entry) return entry.company || entry.school || entry.name || "";
  }
  return undefined;
}
