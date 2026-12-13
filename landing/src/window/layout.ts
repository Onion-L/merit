/* Résumé layout: a port of the app's src/layout (flow, compose, paginate), its text measured by a browser's canvas
   where the app asks the platform's own text engine. It gives the pages the window shows: the same items the app's
   preview draws, in page points. It runs in a page only: it measures as it loads. */
import { A4, blockKey } from "./types";
import type { BlockRef, Entry, Face, Item, LaidOut, ListModule, Page, PlacedBlock, Resume, ResumeStyle, RichBlock, RichText, TemplateId } from "./types";

export const PAPER = { white: "#FFFFFF", ink: "#1A1A1A", muted: "#5E5E5E", faint: "#8A8A8A" };
export const FONT_OPTIONS = [
  { id: "inter", family: "MeritInter, sans-serif" },
  { id: "system", family: "system-ui" },
  { id: "helvetica", family: "'Helvetica Neue', 'PingFang SC', sans-serif" },
  { id: "avenir", family: "'Avenir Next', 'PingFang SC', sans-serif" },
  { id: "georgia", family: "Georgia, 'Songti SC', serif" },
  { id: "times", family: "'Times New Roman', 'Songti SC', serif" },
];
export const TEMPLATE_DEFAULTS: Record<TemplateId, { font: string; accent: string }> = {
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
export const DEFAULT_STYLE = { ...TEMPLATE_DEFAULTS.classic!, fontSize: 10.5, lineHeight: 1.4, sectionGap: 14, margin: 48 };
export const PT_PER_MM = 72 / 25.4;
const marginInPoints = (mm: number) => Number((mm * PT_PER_MM).toFixed(2));
export const DENSITY_IDS = ["loose", "standard", "compact"] as const;
export type Density = (typeof DENSITY_IDS)[number];
export type DensityStyle = Pick<ResumeStyle, "fontSize" | "lineHeight" | "sectionGap" | "margin">;
const DENSITY_NUMBERS = ["fontSize", "lineHeight", "sectionGap", "margin"] as const satisfies readonly (keyof DensityStyle)[];
export const DENSITY_PRESETS: Record<Density, DensityStyle> = {
  loose: { fontSize: 12, lineHeight: 1.5, sectionGap: 20, margin: marginInPoints(25) },
  standard: { fontSize: 10.5, lineHeight: 1.4, sectionGap: 14, margin: marginInPoints(18) },
  compact: { fontSize: 10, lineHeight: 1.3, sectionGap: 10, margin: marginInPoints(15) },
};
const DENSITY_TOLERANCE = 0.15;
const KEPT_TO_HUNDREDTHS = 0.001;
/** The density a style reads as, read off its four numbers alone (app D25). */
export function densityOf(style: ResumeStyle): Density | null {
  let match: Density | null = null;
  let nearest = Infinity;
  for (const density of DENSITY_IDS) {
    const preset = DENSITY_PRESETS[density];
    const off = DENSITY_NUMBERS.map((key) => Math.abs(style[key] - preset[key]) / preset[key]);
    if (Math.max(...off) >= DENSITY_TOLERANCE - KEPT_TO_HUNDREDTHS) continue;
    const all = off.reduce((sum, share) => sum + share, 0);
    if (all < nearest) {
      nearest = all;
      match = density;
    }
  }
  return match;
}
export const ORDERED = ["summary", "work", "education", "projects", "skills", "certificates", "languages"];
const PAGE_WORDS = {
  en: {
    present: "Present",
    levels: { native: "Native", fluent: "Fluent", professional: "Professional", conversational: "Conversational", basic: "Basic" },
    sections: { summary: "Summary", work: "Experience", education: "Education", projects: "Projects", skills: "Skills", certificates: "Certificates", languages: "Languages" },
  },
  zh: {
    present: "至今",
    levels: { native: "母语", fluent: "流利", professional: "专业", conversational: "日常交流", basic: "基础" },
    sections: { summary: "个人简介", work: "工作经历", education: "教育经历", projects: "项目经历", skills: "技能", certificates: "证书", languages: "语言能力" },
  },
} as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function luminance(red: number, green: number, blue: number): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

/** An accent darkened until it stands out from white. */
function readableAccent(accent: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(accent);
  if (!match) return PAPER.ink;
  const hex = match[1]!;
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
  return steps === 0 ? accent : `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function tint(accent: string, alpha: number): string {
  return `${readableAccent(accent)}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;
}

const isMonth = (text: string): boolean => /^\d{4}$/.test(text) || (/^\d{4}-\d{2}$/.test(text) && Number(text.slice(5)) >= 1 && Number(text.slice(5)) <= 12);
function formatMonth(text: string, lang: "zh" | "en", style: string): string {
  if (!isMonth(text)) return text.trim();
  if (/^\d{4}$/.test(text)) return lang === "zh" ? `${text}年` : text;
  const year = text.slice(0, 4);
  const month = Number(text.slice(5));
  if (lang === "zh") return style === "numeric" ? `${year}.${month}` : `${year}年${month}月`;
  return style === "numeric" ? `${month}/${year}` : `${MONTHS[month - 1]} ${year}`;
}
function resumeLanguage(resume: Resume): "zh" | "en" {
  const sample = [
    resume.basics.name,
    resume.basics.title,
    // The head's extras are words of the page as any section's are, as the app's `dateStyleOf` reads them.
    ...resume.basics.extras.flatMap((extra) => [extra.label, extra.value]),
    ...resume.summary.flatMap((b) => b.runs.map((r) => r.text)),
    ...resume.work.flatMap((e) => [e.company, e.role]),
  ].join(" ");
  return /[\u3400-\u9fff]/.test(sample) ? "zh" : "en";
}
const isProficiency = (level: string): boolean => level in PAGE_WORDS.en.levels;
const isUrl = (text: string): boolean => /^https?:\/\/\S+\.\S+/.test(text.trim()) || /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(text.trim());
const toUrl = (text: string): string => (/^https?:\/\//.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
const richWords = (rich: { runs: { text: string }[] }[]): string => rich.map((block) => block.runs.map((run) => run.text).join("")).join("\n");
const richEmpty = (rich: { runs: { text: string }[] }[]): boolean => richWords(rich).trim() === "";
const blank = (value: unknown): boolean => typeof value !== "string" || value.trim() === "";

function entryEmpty(entry: Entry): boolean {
  return Object.entries(entry).every(([key, value]) => {
    if (key === "id" || key === "current") return true;
    if (key === "description" || key === "notes") return richEmpty(value as Entry["description"]);
    if (Array.isArray(value)) return value.every(blank);
    return blank(value);
  });
}
function moduleEmpty(resume: Resume, module: string): boolean {
  if (module === "basics") return Object.values(resume.basics).every((value) => value === null || blank(value));
  if (module === "summary") return richEmpty(resume.summary);
  if (module === "skills") return richEmpty(resume.skills);
  return (resume[module as ListModule] as Entry[]).every(entryEmpty);
}
const hiddenSection = (resume: Resume, module: string): boolean => resume.hidden.includes(module);
const showsSection = (resume: Resume, module: string): boolean => !hiddenSection(resume, module) && !moduleEmpty(resume, module);

/* ---- measuring: the browser's own text engine, asked as the app asks the platform's ---- */
const measureContext = document.createElement("canvas").getContext("2d")!; // a page always has a 2D context
const measured = new Map<string, { width: number }>();
function metrics(text: string, face: Face): { width: number } {
  const key = `${face.italic ? "i" : ""}${face.weight}|${face.size}|${face.family}|${face.tracking ?? 0}|${text}`;
  let m = measured.get(key);
  if (!m) {
    measureContext.font = `${face.italic ? "italic " : ""}${face.weight} ${face.size}px ${face.family}`;
    let width = measureContext.measureText(text).width;
    if (face.tracking) width += face.tracking * [...text].length;
    m = { width };
    measured.set(key, m);
  }
  return m;
}
const measure = (text: string, face: Face): number => (text === "" ? 0 : metrics(text, face).width);

/* ---- flow: lines, clusters ---- */
type Align = "left" | "center" | "right" | "justify";

interface RunStyle {
  scale?: number;
  /** A size in points of its own, where a run is set in one. */
  size?: number;
  weight?: number;
  color?: string;
  italic?: boolean;
  tracking?: number;
  link?: string;
  underline?: boolean;
  /** A face other than the column's; none is set by the templates, which set the résumé's font once. */
  family?: string;
}

/** A run as a column lays it: its face's size, weight and color resolved. */
interface KitRun extends RunStyle {
  text: string;
  size: number;
  weight: number;
  color: string;
}

interface Style {
  family: string;
  size: number;
  lineHeight: number;
  color: string;
}

/** A column of text: a style, and its width. */
interface Column extends Style {
  width: number;
}

interface ParaOptions {
  ref: BlockRef;
  top?: number;
  indent?: number;
  firstLine?: number;
  align?: Align;
  lineHeight?: number;
  /** Runs set at the end of the first line, as a date is: a paragraph too long for them goes without them. */
  end?: KitRun[];
}

interface Part {
  text: string;
  x: number;
  width: number;
  face: Face;
  color: string;
  link?: string;
  underline?: boolean;
}

interface Line {
  parts: Part[];
  height: number;
  width: number;
}

const HAN = "\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3040-\u30FF\uAC00-\uD7AF";
const WORD = `A-Za-z0-9\u00C0-\u024F\u0370-\u04FF`;
const TOKEN = new RegExp(`[${HAN}]|[${WORD}]+(?:['\u2019\\-\\u2013_./&@:%#+~!?][${WORD}]+)*|\\s+|.`, "g");
const NO_START = /^[\uFF0C\u3002\u3001\uFF1B\uFF1A\uFF1F\uFF01\uFF09\u3015\u3011\u300B\u300D\u300F\u3009\u201D\u2019\u00B7\u2026%,.;:?!)\]}\u2014\u2013]/;
const NO_END = /^[\uFF08\u3014\u3010\u300A\u300C\u300E\u3008\u201C\u2018([{]/;

function wrap(runs: KitRun[], column: Column, options: ParaOptions): Line[] {
  const resolved = runs.map((run) => ({
    face: { family: run.family ?? column.family, size: run.size ?? column.size, weight: run.weight ?? 400, italic: run.italic, tracking: run.tracking } as Face,
    color: run.color ?? column.color,
    link: run.link,
    underline: run.underline,
  }));
  const lineOf = (face: Face) => options.lineHeight ?? column.lineHeight * (face.size / column.size);
  const tokens: { run: number; text: string; width: number; space: boolean }[] = [];
  runs.forEach((run, index) => {
    for (const match of run.text.matchAll(TOKEN)) {
      const text = match[0];
      tokens.push({ run: index, text, width: text === "\n" ? 0 : measure(text, resolved[index]!.face), space: text === "\n" || /^\s+$/.test(text) });
    }
  });
  const indent = options.indent ?? 0;
  const firstLine = indent + (options.firstLine ?? 0);
  const align = options.align ?? "left";
  const room = (index: number) => column.width - (index === 0 ? Math.min(firstLine, indent) : indent);
  let end: Part[] = [];
  let endRoom = 0;
  if (options.end && options.end.length > 0) {
    const laid = wrap(options.end, { ...column, width: column.width }, { ref: options.ref, align: "right" });
    if (laid.length === 1) {
      end = laid[0]!.parts;
      endRoom = laid[0]!.width + 12;
    }
  }
  const lines: Line[] = [];
  let line: (typeof tokens)[number][] = [];
  let width = 0;
  /** Ends the line being laid; `last` is the line the paragraph ends on, which a justified line leaves at its own width. */
  const emit = (last = false) => {
    while (line.length > 0 && line[line.length - 1]!.space) width -= line.pop()!.width;
    const first = lines.length === 0;
    if (line.length === 0 && !(first && end.length > 0)) {
      line = [];
      width = 0;
      return;
    }
    const start = first ? firstLine : indent;
    const available = room(lines.length) - (first ? endRoom : 0);
    const shift = align === "center" ? (available - width) / 2 : align === "right" ? available - width : 0;
    // What a justified line has to give out: its spaces first, and between its characters where it has none to give.
    const extra = align === "justify" && !last && line.length > 1 ? Math.max(0, available - width) : 0;
    const spaces = line.reduce((count, token) => count + (token.space ? 1 : 0), 0);
    const perSpace = spaces > 0 ? extra / spaces : 0;
    const perGap = spaces === 0 && line.length > 1 ? extra / (line.length - 1) : 0;
    const height = line.reduce((tall, token) => Math.max(tall, lineOf(resolved[token.run]!.face)), 0);
    const parts: Part[] = [];
    const owners: number[] = [];
    let x = start + shift;
    line.forEach((token, at) => {
      const source = resolved[token.run]!;
      const previous = parts[parts.length - 1];
      const stretch = token.space ? perSpace : 0;
      if (extra === 0 && previous && owners[owners.length - 1] === token.run) {
        previous.text += token.text;
        previous.width += token.width;
      } else {
        parts.push({ text: token.text, x, width: token.width + stretch, face: source.face, color: source.color, link: source.link, underline: source.underline });
        owners.push(token.run);
      }
      x += token.width + stretch + (at < line.length - 1 ? perGap : 0);
    });
    lines.push({ parts: first ? [...parts, ...end] : parts, height, width });
    line = [];
    width = 0;
  };
  for (const token of tokens) {
    if (token.text === "\n") {
      emit(true);
      continue;
    }
    if (token.space && line.length === 0) continue;
    const limit = room(lines.length) - (lines.length === 0 ? endRoom : 0);
    if (line.length > 0 && width + token.width > limit + 0.01) {
      const last = line[line.length - 1]!;
      const carry = NO_START.test(token.text) ? 1 : NO_END.test(last.text) && line.length > 1 ? 1 : 0;
      if (!NO_START.test(token.text) || carry) {
        const carried = carry ? line.pop() : undefined;
        if (carry && carried) width -= carried.width;
        emit();
        line = carried ? [carried] : [];
        width = carried ? carried.width : 0;
        if (token.space && line.length === 0) continue;
      }
    }
    // A word wider than the room it has — a URL, a code name — is broken between its characters: a page keeps all its words.
    let word = token;
    while (word.text.length > 1) {
      const available = room(lines.length) - (lines.length === 0 ? endRoom : 0);
      if (width + word.width <= available + 0.01) break;
      if (line.length > 0) {
        emit();
        continue;
      }
      const face = resolved[word.run]!.face;
      const take = longestPrefix(word.text, face, available);
      const piece = word.text.slice(0, take);
      const pieceWidth = measure(piece, face);
      line.push({ ...word, text: piece, width: pieceWidth, space: false });
      width += pieceWidth;
      emit();
      word = { ...word, text: word.text.slice(take), width: measure(word.text.slice(take), face) };
    }
    line.push(word);
    width += word.width;
  }
  emit(true);
  return lines;
}

/** How many characters of `text` fit `room` in `face`: one, even when not even one does, so a word always moves a line at a time. */
function longestPrefix(text: string, face: Face, room: number): number {
  let low = 1;
  let high = text.length;
  while (low < high) {
    const take = Math.ceil((low + high) / 2);
    if (measure(text.slice(0, take), face) <= room + 0.01) low = take;
    else high = take - 1;
  }
  return low;
}

class Group {
  items: Item[] = [];
  y = 0;
  constructor(
    public width: number,
    public style: Style,
  ) {}

  gap(height: number) {
    this.y += height;
  }

  add(items: Item[], x: number, y: number) {
    for (const item of items) this.items.push({ ...item, x: item.x + x, y: item.y + y });
  }

  atLeast(height: number) {
    this.y = Math.max(this.y, height);
  }

  para(runs: KitRun[], options: ParaOptions): number {
    this.y += options.top ?? 0;
    const lines = wrap(runs, { ...this.style, width: this.width }, options);
    for (const line of lines) {
      for (const part of line.parts) {
        this.items.push({ kind: "text", x: part.x, y: this.y, width: part.width, height: line.height, text: part.text, face: part.face, color: part.color, ref: options.ref, link: part.link, underline: part.underline });
      }
      this.y += line.height;
    }
    return lines.length * (lines[0]?.height ?? 0);
  }

  rule(options: { ref: BlockRef; thickness: number; color: string; width?: number; top?: number }) {
    this.items.push({ kind: "rule", x: 0, y: this.y, width: options.width ?? this.width, height: options.thickness, radius: 0, color: options.color, ref: options.ref });
    this.y += options.thickness;
  }
}

interface Cluster {
  ref: BlockRef;
  top: number;
  items: Item[];
  height: number;
  keepWithNext: boolean;
  breakable: boolean;
}

interface GroupOptions extends ParaOptions {
  keepWithNext?: boolean;
  breakable?: boolean;
}

class Flow {
  clusters: Cluster[] = [];
  constructor(
    public width: number,
    public style: Style,
  ) {}

  group(options: GroupOptions, build: (group: Group) => void) {
    const group = new Group(this.width, this.style);
    build(group);
    const lines = new Set(group.items.filter((item) => item.kind === "text").map((item) => Math.round(item.y * 10)));
    this.clusters.push({ ref: options.ref, top: options.top ?? 0, items: group.items, height: group.y, keepWithNext: options.keepWithNext ?? false, breakable: lines.size < 2 ? false : (options.breakable ?? false) });
  }

  para(runs: KitRun[], options: ParaOptions, more: { keepWithNext?: boolean; breakable?: boolean } = {}) {
    this.group({ ref: options.ref, top: options.top, keepWithNext: more.keepWithNext, breakable: more.breakable }, (group) => group.para(runs, { ...options, top: 0 }));
  }

  rule(options: { ref: BlockRef; top?: number; thickness: number; color: string; width?: number }) {
    this.group({ ref: options.ref, top: options.top }, (group) => group.rule(options));
  }

  image(options: { ref: BlockRef; top?: number; keepWithNext?: boolean; align?: Align; width: number; height: number; radius?: number; src: string }) {
    this.group({ ref: options.ref, top: options.top, keepWithNext: options.keepWithNext }, (group) => {
      group.items.push({ kind: "image", x: options.align === "center" ? (group.width - options.width) / 2 : 0, y: group.y, width: options.width, height: options.height, radius: options.radius ?? 0, src: options.src, ref: options.ref });
      group.y += options.height;
    });
  }
}

/* ---- compose: the templates ---- */
interface Look {
  nameScale: number;
  nameWeight: number;
  nameTracking: number;
  centered: boolean;
  photo: { width: number; height: number; radius: number } | null;
  titleScale: number;
  titleWeight: number;
  titleTracking: number;
  titleItalic: boolean;
  heading: "rule" | "sides" | "above" | "none";
  headingColor: "ink" | "accent" | "muted" | "faint";
  headingScale: number;
  headingWeight: number;
  headingTracking: number;
  orgWeight: number;
  roleItalic: boolean;
  mark: string;
  entryGap: number;
  headRule: boolean;
  /** A tinted band behind the head, the width of the column: the head the template sets apart. */
  headBand: boolean;
  entryRule: boolean;
  rail: boolean;
}

const LOOKS: Record<Exclude<TemplateId, "twocolumn" | "asymmetric-sidebar">, Look> = {
  classic: { nameScale: 2.1, nameWeight: 700, nameTracking: -0.3, centered: false, photo: { width: 64, height: 64, radius: 4 }, titleScale: 1.12, titleWeight: 500, titleTracking: 0, titleItalic: false, heading: "rule", headingColor: "ink", headingScale: 1.12, headingWeight: 500, headingTracking: 0, orgWeight: 700, roleItalic: false, mark: "•", entryGap: 6, headRule: true, headBand: false, entryRule: false, rail: false },
  serif: { nameScale: 2.2, nameWeight: 700, nameTracking: 0.4, centered: true, photo: { width: 64, height: 64, radius: 4 }, titleScale: 1.05, titleWeight: 400, titleTracking: 0.2, titleItalic: true, heading: "sides", headingColor: "accent", headingScale: 1.05, headingWeight: 400, headingTracking: 0.2, orgWeight: 600, roleItalic: true, mark: "–", entryGap: 7, headRule: false, headBand: false, entryRule: false, rail: false },
  swiss: { nameScale: 2.35, nameWeight: 800, nameTracking: -0.5, centered: false, photo: { width: 64, height: 64, radius: 3 }, titleScale: 1.12, titleWeight: 500, titleTracking: 0, titleItalic: false, heading: "above", headingColor: "ink", headingScale: 1.05, headingWeight: 800, headingTracking: 0.5, orgWeight: 700, roleItalic: false, mark: "–", entryGap: 7, headRule: false, headBand: false, entryRule: false, rail: false },
  minimal: { nameScale: 1.95, nameWeight: 300, nameTracking: 0.6, centered: false, photo: { width: 64, height: 64, radius: 32 }, titleScale: 1, titleWeight: 400, titleTracking: 0.4, titleItalic: false, heading: "none", headingColor: "faint", headingScale: 0.82, headingWeight: 600, headingTracking: 1.6, orgWeight: 600, roleItalic: false, mark: "–", entryGap: 12, headRule: false, headBand: false, entryRule: true, rail: false },
  timeline: { nameScale: 2, nameWeight: 700, nameTracking: -0.2, centered: false, photo: { width: 64, height: 64, radius: 32 }, titleScale: 1.1, titleWeight: 600, titleTracking: 0, titleItalic: false, heading: "rule", headingColor: "ink", headingScale: 1.05, headingWeight: 700, headingTracking: 0.3, orgWeight: 700, roleItalic: false, mark: "–", entryGap: 8, headRule: false, headBand: false, entryRule: false, rail: true },
  "compact-career": { nameScale: 1.9, nameWeight: 700, nameTracking: -0.2, centered: false, photo: { width: 64, height: 64, radius: 4 }, titleScale: 1.05, titleWeight: 500, titleTracking: 0, titleItalic: false, heading: "rule", headingColor: "ink", headingScale: 1.05, headingWeight: 600, headingTracking: 0.2, orgWeight: 700, roleItalic: false, mark: "•", entryGap: 4, headRule: true, headBand: false, entryRule: false, rail: false },
  "modern-header": { nameScale: 2, nameWeight: 700, nameTracking: -0.2, centered: false, photo: { width: 64, height: 64, radius: 4 }, titleScale: 1.08, titleWeight: 500, titleTracking: 0, titleItalic: false, heading: "rule", headingColor: "accent", headingScale: 1.05, headingWeight: 600, headingTracking: 0.2, orgWeight: 700, roleItalic: false, mark: "–", entryGap: 6, headRule: true, headBand: true, entryRule: false, rail: false },
};
const BOLD = 700;

class Kit {
  size: number;
  lineHeight: number;
  accent: string;
  family: string;
  lang: "zh" | "en";
  constructor(public resume: Resume) {
    this.size = resume.style.fontSize;
    this.lineHeight = resume.style.fontSize * resume.style.lineHeight;
    this.accent = readableAccent(resume.style.accent);
    this.family = FONT_OPTIONS.find((font) => font.id === resume.style.font)?.family ?? FONT_OPTIONS[0]!.family;
    this.lang = resumeLanguage(resume);
  }
  flow(width: number): Flow {
    return new Flow(width, { family: this.family, size: this.size, lineHeight: this.lineHeight, color: PAPER.ink });
  }
  run(text: string, style: RunStyle = {}): KitRun {
    return { text, size: style.size ?? this.size * (style.scale ?? 1), weight: style.weight ?? 400, color: style.color ?? PAPER.ink, italic: style.italic, tracking: style.tracking, link: style.link, underline: style.underline };
  }
  date(month: string): string {
    return formatMonth(month, this.lang, "long");
  }
  period(start: string, end: string, current = false): string {
    const from = this.date(start);
    const to = current ? PAGE_WORDS[this.lang].present : this.date(end);
    return from && to ? `${from} – ${to}` : from || to;
  }
  level(level: string): string {
    const words = PAGE_WORDS[this.lang].levels;
    return isProficiency(level) ? words[level as keyof typeof words] : level;
  }
  address(text: string): string | undefined {
    return isUrl(text.trim()) ? toUrl(text) : undefined;
  }
  sectionName(module: string): string {
    const sections = PAGE_WORDS[this.lang].sections;
    return this.resume.sectionTitles[module]?.trim() || sections[module as keyof typeof sections];
  }
}

function point(group: Group, kit: Kit, runs: KitRun[], ref: BlockRef, mark: string, markColor: string, top: number, options: { level?: number; align?: Align } = {}) {
  const lead = `${mark}  `;
  const hang = measure(lead, { family: kit.family, size: kit.size, weight: 400 }) + 1;
  // A deeper item's mark stands under what the item above it says, and no lower than its own.
  const inset = (options.level ?? 0) * (hang + 12);
  group.para([kit.run(lead, { color: markColor }), ...runs], { ref, indent: hang + inset, firstLine: -hang, top, align: options.align });
}

function titled(group: Group, kit: Kit, name: string, detail: string, period: string | undefined, ref: BlockRef, look: Pick<Look, "orgWeight" | "roleItalic">, options: { detailColor?: string; detailScale?: number } = {}) {
  const runs = [kit.run(name, { weight: look.orgWeight })];
  if (detail.trim()) runs.push(kit.run(`, ${detail.trim()}`, { italic: look.roleItalic, color: options.detailColor, scale: options.detailScale }));
  group.para(runs, { ref, end: period ? [kit.run(period, { scale: 0.95, color: PAPER.muted })] : undefined });
}

function contacts(resume: Resume, kit: Kit): KitRun[] {
  const { email, phone, location, website, extras } = resume.basics;
  const runs: KitRun[] = [];
  const add = (text: string, style: RunStyle = {}) => {
    if (!text.trim()) return;
    if (runs.length > 0) runs.push(kit.run("  ·  ", { scale: 0.95, color: PAPER.faint }));
    runs.push(kit.run(text, { scale: 0.95, color: PAPER.muted, ...style }));
  };
  add(email, email.includes("@") ? { link: `mailto:${email}` } : {});
  add(phone);
  add(location);
  add(website, { link: kit.address(website), underline: true });
  // What the user added to the head beside its fields: a pair with both its sides in, said as the résumé's language says a label and its value.
  const colon = kit.lang === "zh" ? "：" : ": ";
  for (const extra of extras) {
    if (!extra.label.trim() || !extra.value.trim()) continue;
    add(`${extra.label.trim()}${colon}${extra.value.trim()}`);
  }
  return runs;
}

function head(flow: Flow, kit: Kit, look: Look) {
  const resume = kit.resume;
  const ref: BlockRef = { module: "basics" };
  // The photo is drawn only while its résumé shows it: hidden, the head lays out as if there were none, and the photo's data stays.
  const photo = look.photo && resume.basics.avatar && resume.basics.showAvatar ? { ...look.photo, src: resume.basics.avatar } : null;
  // A look that centers its words hangs the photo over them; the others set the words beside it.
  const above = photo !== null && look.centered;
  const beside = photo === null || above ? 0 : photo.width + 12;
  const align: Align = look.centered ? "center" : "left";
  flow.group({ ref, top: 0, keepWithNext: true }, (group) => {
    const lines = kit.flow(flow.width - beside);
    lines.para([kit.run(resume.basics.name, { scale: look.nameScale, weight: look.nameWeight, tracking: look.nameTracking })], { ref, align, lineHeight: kit.lineHeight * look.nameScale * 1.05 });
    if (resume.basics.title.trim()) lines.para([kit.run(resume.basics.title, { scale: look.titleScale, weight: look.titleWeight, color: kit.accent, italic: look.titleItalic })], { ref, top: 2, align });
    const ways = contacts(resume, kit);
    if (ways.length > 0) lines.para(ways, { ref, top: 4, align });
    if (look.headRule) lines.rule({ ref, top: 8, thickness: 0.6, color: PAPER.faint });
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

function heading(flow: Flow, kit: Kit, title: string, ref: BlockRef, look: Look, top: number) {
  const face: Face = { family: kit.family, size: kit.size * look.headingScale, weight: look.headingWeight, tracking: look.headingTracking };
  const color = look.headingColor === "accent" ? kit.accent : look.headingColor === "muted" ? PAPER.muted : look.headingColor === "faint" ? PAPER.faint : PAPER.ink;
  flow.group({ ref, top, keepWithNext: true }, (group) => {
    if (look.heading === "above") {
      group.rule({ ref, thickness: 2, color: kit.accent });
      group.gap(5);
    }
    group.para([kit.run(title, { scale: look.headingScale, weight: look.headingWeight, tracking: look.headingTracking, color })], { ref, align: look.centered ? "center" : "left" });
    if (look.heading === "sides") {
      const side = (flow.width - measure(title, face)) / 2 - 12;
      if (side > 0) {
        const middle = kit.lineHeight * look.headingScale * 0.52;
        group.add(
          [
            { kind: "rule", x: 0, y: middle, width: side, height: 0.6, radius: 0, color: PAPER.faint, ref },
            { kind: "rule", x: flow.width - side, y: middle, width: side, height: 0.6, radius: 0, color: PAPER.faint, ref },
          ],
          0,
          0,
        );
      }
    } else if (look.heading === "rule") {
      group.rule({ ref, thickness: 0.9, color: PAPER.ink });
    }
  });
}

function richRuns(kit: Kit, block: RichBlock, style: RunStyle = {}): KitRun[] {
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

type Open = (module: string, ref: BlockRef) => void;

function summarySection(flow: Flow, kit: Kit, look: Look, open: Open) {
  const ref: BlockRef = { module: "summary" };
  const align: Align = look.centered ? "center" : "left";
  open("summary", ref);
  flow.group({ ref, top: 6, breakable: true }, (group) => {
    let shown = 0;
    for (const block of kit.resume.summary) {
      if (block.runs.every((run) => run.text.trim() === "")) continue;
      group.para(richRuns(kit, block), { ref, top: shown++ === 0 ? 0 : 4, align: block.align ?? align });
    }
  });
}

/** The number each item of a numbered list is given, by the block's place in the text, and `null` for every block that is not one. */
function numbersOf(rich: RichText): (number | null)[] {
  const count = [0, 0];
  return rich.map((block) => {
    if (!block.list) {
      count.fill(0);
      return null;
    }
    const level = block.level ?? 0;
    count[level] = block.list === "ordered" ? count[level] + 1 : 0;
    for (let deeper = level + 1; deeper < count.length; deeper++) count[deeper] = 0;
    return block.list === "ordered" ? count[level] : null;
  });
}

/** The mark an item of a list hangs under: the template's bullet, or its number — a letter for a list a level deep, as the app draws it. */
const markOf = (look: Look, block: RichBlock, number: number | null): string => {
  if (block.list !== "ordered" || number === null) return look.mark;
  return block.level ? `${String.fromCharCode(96 + ((number - 1) % 26) + 1)}.` : `${number}.`;
};

function points(group: Group, kit: Kit, rich: Resume["summary"], ref: BlockRef, look: Look, top: number) {
  const numbers = numbersOf(rich);
  let shown = 0;
  rich.forEach((block, at) => {
    if (block.runs.every((run) => run.text.trim() === "")) return;
    const gap = shown++ === 0 ? top : 1;
    if (block.list) point(group, kit, richRuns(kit, block), ref, markOf(look, block, numbers[at]), PAPER.muted, gap, { level: block.level, align: block.align });
    else group.para(richRuns(kit, block), { ref, top: gap, align: block.align });
  });
}

function entryEnd(group: Group, look: Look, ref: BlockRef, last: boolean) {
  if (!look.entryRule || last) return;
  group.gap(8);
  group.rule({ ref, thickness: 0.5, color: PAPER.faint });
}

function railed(group: Group, kit: Kit, flow: Flow, ref: BlockRef, gapAbove: number, build: (inner: Group) => void) {
  const inset = 16;
  const inner = new Group(flow.width - inset, flow.style);
  build(inner);
  const top = group.y;
  group.add(inner.items, inset, top);
  group.items.push({ kind: "rule", x: 0, y: -gapAbove, width: 1, height: gapAbove + top + inner.y, radius: 0, color: PAPER.faint, ref });
  group.items.push({ kind: "fill", x: -2.5, y: top + kit.lineHeight / 2 - 3, width: 6, height: 6, radius: 3, color: kit.accent, ref });
  group.y = top + inner.y;
}

function workSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number) {
  const entries = kit.resume.work.filter((entry) => !entryEmpty(entry));
  open("work", { module: "work" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "work", entryId: entry.id };
    const gapAbove = index === 0 ? 7 : entryGap;
    flow.group({ ref: own, top: gapAbove, breakable: true }, (group) => {
      const build = (inner: Group) => {
        titled(inner, kit, entry.company, entry.role, kit.period(entry.start, entry.end, entry.current), own, look);
        if (entry.location.trim()) inner.para([kit.run(entry.location, { scale: 0.95, color: PAPER.muted })], { ref: own, top: 1 });
        points(inner, kit, entry.description, own, look, 3);
      };
      if (look.rail) railed(group, kit, flow, own, gapAbove, build);
      else build(group);
      entryEnd(group, look, own, index === entries.length - 1);
    });
  });
}

function educationSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number) {
  const entries = kit.resume.education.filter((entry) => !entryEmpty(entry));
  open("education", { module: "education" });
  entries.forEach((entry, index) => {
    const own: BlockRef = { module: "education", entryId: entry.id };
    const gapAbove = index === 0 ? 7 : entryGap;
    flow.group({ ref: own, top: gapAbove, breakable: true }, (group) => {
      const build = (inner: Group) => {
        const study = [entry.degree, entry.field].filter((part) => part.trim()).join(", ");
        titled(inner, kit, entry.school, study, kit.period(entry.start, entry.end), own, { orgWeight: look.orgWeight, roleItalic: false }, { detailColor: PAPER.muted });
        points(inner, kit, entry.notes, own, look, 3);
      };
      if (look.rail) railed(group, kit, flow, own, gapAbove, build);
      else build(group);
      entryEnd(group, look, own, index === entries.length - 1);
    });
  });
}

function projectSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number) {
  const entries = kit.resume.projects.filter((entry) => !entryEmpty(entry));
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

function listOfPoints(flow: Flow, kit: Kit, look: Look, open: Open, module: string, line: (ref: BlockRef) => KitRun[] | null, refs: { ref: BlockRef }[]) {
  open(module, { module });
  flow.group({ ref: { module }, top: 7, breakable: true }, (group) => {
    let at = 0;
    for (const { ref } of refs) {
      const runs = line(ref);
      if (!runs) continue;
      point(group, kit, runs, ref, look.mark, PAPER.muted, at++ === 0 ? 0 : 1);
    }
  });
}

/** What the person knows: one text, a paragraph or a point for each of its blocks, as the summary is. */
function skillSection(flow: Flow, kit: Kit, look: Look, open: Open) {
  const ref: BlockRef = { module: "skills" };
  open("skills", ref);
  flow.group({ ref, top: 6, breakable: true }, (group) => points(group, kit, kit.resume.skills, ref, look, 0));
}

function languageSection(flow: Flow, kit: Kit, look: Look, open: Open) {
  const refs = kit.resume.languages.filter((entry) => !entryEmpty(entry)).map((entry) => ({ ref: { module: "languages", entryId: entry.id } }));
  listOfPoints(
    flow,
    kit,
    look,
    open,
    "languages",
    (ref) => {
      const entry = kit.resume.languages.find((candidate) => candidate.id === ref.entryId);
      if (!entry) return null;
      const runs = [kit.run(entry.name)];
      if (entry.proficiency.trim()) runs.push(kit.run(`  —  ${kit.level(entry.proficiency)}`, { color: PAPER.muted }));
      return runs;
    },
    refs,
  );
}

function certificateSection(flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number) {
  const entries = kit.resume.certificates.filter((entry) => !entryEmpty(entry));
  open("certificates", { module: "certificates" });
  flow.group({ ref: { module: "certificates" }, top: 7, breakable: true }, (group) => {
    entries.forEach((entry, index) => {
      const own: BlockRef = { module: "certificates", entryId: entry.id };
      const when = kit.date(entry.date);
      group.gap(index === 0 ? 0 : entryGap);
      titled(group, kit, entry.name, entry.issuer, when, own, { orgWeight: look.orgWeight, roleItalic: false }, { detailColor: PAPER.muted });
    });
  });
}

type SectionFn = (flow: Flow, kit: Kit, look: Look, open: Open, entryGap: number) => void;

const RECORD_SECTIONS: Record<string, SectionFn> = {
  work: workSection,
  education: educationSection,
  projects: projectSection,
  certificates: certificateSection,
  languages: languageSection,
};

function sectionOrderOf(resume: Resume): string[] {
  const placed = resume.sectionOrder.filter((module, at) => ORDERED.includes(module) && resume.sectionOrder.indexOf(module) === at);
  return [...placed, ...ORDERED.filter((module) => !placed.includes(module))];
}

function section(flow: Flow, kit: Kit, look: Look, open: Open, module: string) {
  if (!showsSection(kit.resume, module)) return;
  if (module === "summary") summarySection(flow, kit, look, open);
  else if (module === "skills") skillSection(flow, kit, look, open);
  else RECORD_SECTIONS[module]!(flow, kit, look, open, look.entryGap);
}

function oneColumn(kit: Kit, width: number): Cluster[] {
  const resume = kit.resume;
  const look = LOOKS[resume.template as Exclude<TemplateId, "twocolumn" | "asymmetric-sidebar">];
  const flow = kit.flow(width);
  head(flow, kit, look);
  const open: Open = (module, ref) => heading(flow, kit, kit.sectionName(module), ref, look, resume.style.sectionGap);
  for (const module of sectionOrderOf(resume)) section(flow, kit, look, open, module);
  return flow.clusters;
}

const BESIDE = ["languages", "certificates"];
const isBeside = (module: string) => BESIDE.includes(module);

/** The sections the asymmetric template sets in its narrow column: what the person knows. Its certificates and everything else it says go in the main column. */
const NARROW = ["languages"];
const isNarrow = (module: string) => NARROW.includes(module);

function barHeading(flow: Flow, kit: Kit, module: string, top: number) {
  const ref: BlockRef = { module };
  flow.group({ ref, top, keepWithNext: true }, (group) => {
    group.add([{ kind: "fill", x: 0, y: 1, width: 3, height: kit.lineHeight * 1.1 - 2, radius: 1.5, color: kit.accent, ref }], 0, 0);
    group.para([kit.run(kit.sectionName(module), { scale: 1.1, weight: 700 })], { ref, indent: 9 });
  });
}

function twoColumns(kit: Kit, margin: number, width: number): Item[][] {
  const resume = kit.resume;
  const sideWidth = Math.round(width * 0.34);
  const gutter = 20;
  const side = kit.flow(sideWidth);
  const main = kit.flow(width - sideWidth - gutter);
  const gap = resume.style.sectionGap;
  const basics: BlockRef = { module: "basics" };
  const order = sectionOrderOf(resume);

  // The photo is drawn only while its résumé shows it.
  if (resume.basics.avatar && resume.basics.showAvatar) side.image({ ref: basics, width: 64, height: 64, radius: 32, src: resume.basics.avatar, align: "center", keepWithNext: true });
  const ways = contacts(resume, kit).filter((run) => run.text !== "  ·  ");
  ways.forEach((run, index) => {
    side.para([run], { ref: basics, top: 5, align: "center" }, { keepWithNext: index < ways.length - 1 });
  });
  const sideHeading = (module: string, ref: BlockRef) => {
    side.group({ ref, top: gap, keepWithNext: true }, (group) => {
      group.para([kit.run(kit.sectionName(module), { scale: 1.05, weight: 700, color: kit.accent })], { ref });
      group.rule({ ref, thickness: 1.2, color: kit.accent, width: 22 });
    });
  };
  const named = (module: ListModule, detail: (entry: Entry) => string) => {
    const entries = kit.resume[module].filter((entry) => !entryEmpty(entry));
    if (entries.length === 0) return;
    sideHeading(module, { module });
    entries.forEach((entry, index) => {
      const own: BlockRef = { module, entryId: entry.id };
      side.group({ ref: own, top: index === 0 ? 6 : 5 }, (group) => {
        group.para([kit.run(entry.name, { weight: 600 })], { ref: own });
        const text = detail(entry);
        if (text.trim()) group.para([kit.run(text, { scale: 0.9, color: PAPER.muted })], { ref: own, top: 0.5 });
      });
    });
  };
  const known: Record<string, () => void> = {
    languages: () => named("languages", (entry) => kit.level(entry.proficiency)),
    certificates: () => named("certificates", (entry) => [entry.issuer.trim(), kit.date(entry.date)].filter(Boolean).join(" · ")),
  };
  // Skills is a text: its heading, then its paragraphs and points.
  const sideSkills = () => {
    sideHeading("skills", { module: "skills" });
    side.group({ ref: { module: "skills" }, top: 6, breakable: true }, (group) => points(group, kit, resume.skills, { module: "skills" }, LOOKS.classic!, 0));
  };
  main.para([kit.run(resume.basics.name, { scale: 1.9, weight: 700, tracking: -0.2 })], { ref: basics, lineHeight: kit.lineHeight * 1.9 }, { keepWithNext: true });
  if (resume.basics.title.trim()) main.para([kit.run(resume.basics.title, { scale: 1.1, weight: 500, color: kit.accent })], { ref: basics, top: 2 }, { keepWithNext: true });
  for (const module of order) {
    if (module === "skills") {
      if (showsSection(resume, module)) sideSkills();
    } else if (!isBeside(module)) section(main, kit, { ...LOOKS.classic!, photo: null, entryGap: 6 }, (namedModule) => barHeading(main, kit, namedModule, gap), module);
    else if (showsSection(resume, module)) known[module]!();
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
  const order = sectionOrderOf(resume);

  // The narrow column: a card over the photo and the ways to reach the person, then a card for each thing they know.
  // Each card is a cluster of its own, so it moves whole between pages and never straddles a page's edge.
  const card = (top: number, ref: BlockRef, build: (inner: Group) => void): void => {
    side.group({ ref, top }, (group) => {
      const inner = new Group(side.width - 12, side.style);
      build(inner);
      // The tint goes down first, so the card's words stand on it.
      group.items.push({ kind: "fill", x: 0, y: 0, width: side.width, height: inner.y + 10, radius: 5, color: tint(resume.style.accent, 0.06), ref });
      group.add(inner.items, 6, 5);
      group.y = inner.y + 10;
    });
  };
  const ways = contacts(resume, kit).filter((run) => run.text !== "  ·  ");
  // The photo is drawn only while its résumé shows it, centered in the card as it is in the column.
  const photoSrc = resume.basics.avatar && resume.basics.showAvatar ? resume.basics.avatar : null;
  if (photoSrc || ways.length > 0) {
    card(0, basics, (inner) => {
      if (photoSrc) {
        inner.add([{ kind: "image", x: (inner.width - 64) / 2, y: inner.y, width: 64, height: 64, radius: 32, src: photoSrc, ref: basics }], 0, 0);
        inner.y += 64;
      }
      ways.forEach((run) => inner.para([run], { ref: basics, top: 5, align: "center" }));
    });
  }
  // A thing they know is named over its entries, on a card of its own (D30).
  const carded = (module: ListModule, detail: (entry: Entry) => string) => {
    const entries = kit.resume[module].filter((entry) => !entryEmpty(entry));
    if (entries.length === 0) return;
    card(gap, { module }, (inner) => {
      inner.para([kit.run(kit.sectionName(module), { scale: 1.05, weight: 700, color: kit.accent })], { ref: { module } });
      inner.rule({ ref: { module }, thickness: 1.2, color: kit.accent, width: 22 });
      entries.forEach((entry, index) => {
        const own: BlockRef = { module, entryId: entry.id };
        inner.para([kit.run(entry.name, { weight: 600 })], { ref: own, top: index === 0 ? 4 : 5 });
        const text = detail(entry);
        if (text.trim()) inner.para([kit.run(text, { scale: 0.9, color: PAPER.muted })], { ref: own, top: 0.5 });
      });
    });
  };
  const known: Record<string, () => void> = {
    languages: () => carded("languages", (entry) => kit.level(entry.proficiency)),
  };
  // Skills is a text of its own on a card, as the summary is a text in the main column.
  const sideSkills = () => {
    card(gap, { module: "skills" }, (inner) => {
      const ref: BlockRef = { module: "skills" };
      inner.para([kit.run(kit.sectionName("skills"), { scale: 1.05, weight: 700, color: kit.accent })], { ref });
      inner.rule({ ref, thickness: 1.2, color: kit.accent, width: 22 });
      inner.gap(4);
      points(inner, kit, resume.skills, ref, LOOKS.classic!, 0);
    });
  };
  // The main column opens with the name and the title, before any section: the head is always first, however the sections are ordered.
  main.para([kit.run(resume.basics.name, { scale: 1.9, weight: 700, tracking: -0.2 })], { ref: basics, lineHeight: kit.lineHeight * 1.9 }, { keepWithNext: true });
  if (resume.basics.title.trim()) main.para([kit.run(resume.basics.title, { scale: 1.1, weight: 500, color: kit.accent })], { ref: basics, top: 2 }, { keepWithNext: true });
  for (const module of order) {
    if (module === "skills") {
      if (showsSection(resume, module)) sideSkills();
    } else if (!isNarrow(module)) section(main, kit, { ...LOOKS.classic!, photo: null, entryGap: 6 }, (namedModule) => barHeading(main, kit, namedModule, gap), module);
    else if (showsSection(resume, module)) known[module]!();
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

/* ---- paginate ---- */
const KEPT = 2;

interface Row {
  tag: number;
  top: number;
  bottom: number;
  items: Item[];
  text: boolean;
  rail: boolean;
}

function rows(items: Item[]): Row[] {
  const found: Row[] = [];
  for (const item of items) {
    if (item.kind !== "text") continue;
    const tag = Math.round(item.y * 10) / 10;
    const row = found.find((candidate) => candidate.tag === tag);
    if (row) {
      row.items.push(item);
      row.bottom = Math.max(row.bottom, item.y + item.height);
    } else {
      found.push({ tag, top: item.y, bottom: item.y + item.height, items: [item], text: true, rail: false });
    }
  }
  for (const item of items) {
    if (item.kind === "text") continue;
    const within = found.find((row) => row.text && item.y >= row.top - 0.5 && item.y + item.height <= row.bottom + 0.5);
    if (within) within.items.push(item);
    else found.push({ tag: item.y, top: item.y, bottom: item.y + item.height, items: [item], text: false, rail: false });
  }
  found.sort((a, b) => a.top - b.top || Number(b.text) - Number(a.text));
  for (const row of found) row.rail = !row.text && found.some((later) => later.text && later.top > row.top && later.top < row.bottom - 0.5);
  return found;
}

function through(cluster: Cluster, count: number): number {
  if (count <= 0) return 0;
  const lines = rows(cluster.items).filter((row) => !row.rail);
  return lines.length > count ? lines[count - 1]!.bottom : cluster.height;
}

const lineCount = (cluster: Cluster): number => rows(cluster.items).filter((row) => row.text).length;

function demand(clusters: Cluster[], index: number, atTop: boolean): number {
  const own = clusters[index]!;
  let total = own.top + own.height;
  let lines = 0;
  for (let following = index + 1; following < clusters.length; following++) {
    const next = clusters[following]!;
    if (!clusters[following - 1]!.keepWithNext && !(own.keepWithNext && lines < KEPT)) break;
    if (next.breakable && !next.keepWithNext) {
      const wanted = Math.min(KEPT - lines, lineCount(next));
      total += next.top + through(next, wanted);
      lines += wanted;
    } else {
      total += next.top + next.height;
      lines += lineCount(next);
    }
  }
  return atTop ? total - own.top : total;
}

function paginate(clusters: Cluster[], height: number): Item[][] {
  const pages: Item[][] = [[]];
  let used = 0;
  const place = (items: Item[], top: number, from: number) => {
    let bottom = from;
    for (const item of items) {
      pages[pages.length - 1]!.push({ ...item, y: item.y - from + used + top });
      bottom = Math.max(bottom, item.y + item.height);
    }
    used += top + (bottom - from);
  };
  for (let index = 0; index < clusters.length; index++) {
    const cluster = clusters[index]!;
    let rest = cluster.items;
    let first = true;
    let from = 0;
    let resigned = false;
    for (;;) {
      const top = first ? (used === 0 ? 0 : cluster.top) : 0;
      const laid = rows(rest);
      const lines = laid.filter((row) => !row.rail);
      const whole = (lines.at(-1)?.bottom ?? 0) - from;
      const asks = first && !resigned ? demand(clusters, index, used === 0) : top + whole;
      if (used + asks <= height + 0.01) {
        place(rest, top, from);
        break;
      }
      if (cluster.breakable && lines.length > KEPT) {
        let keep = 0;
        for (let count = 1; count <= lines.length; count++) {
          if (used + top + lines[count - 1]!.bottom - from <= height + 0.01) keep = count;
          else break;
        }
        keep = Math.min(keep, lines.length - KEPT);
        if (keep >= KEPT) {
          const head = lines.slice(0, keep);
          const tail = lines.slice(keep);
          const rails = laid.filter((row) => row.rail).flatMap((row) => row.items);
          const piece = (rail: Item, above: boolean): Item | null => {
            const y = above ? rail.y : tail[0]!.top;
            const to = above ? head[head.length - 1]!.bottom : rail.y + rail.height;
            return to - y > 0.01 ? { ...rail, y, height: to - y } : null;
          };
          const kept = (above: boolean) => rails.flatMap((rail) => piece(rail, above) ?? []);
          place([...head.flatMap((row) => row.items), ...kept(true)], top, from);
          rest = [...tail.flatMap((row) => row.items), ...kept(false)];
          from = tail[0]!.top;
          first = false;
          pages.push([]);
          used = 0;
          continue;
        }
      }
      if (used === 0) {
        if (first && !resigned) {
          resigned = true;
          continue;
        }
        place(rest, top, from);
        break;
      }
      pages.push([]);
      used = 0;
    }
  }
  return pages;
}

/** A résumé on its A4 pages: the items of each page in page points, and the box of each block on it. */
export function layoutResume(resume: Resume): LaidOut {
  const kit = new Kit(resume);
  const margin = resume.style.margin;
  const width = A4.width - margin * 2;
  const laid = resume.template === "twocolumn" ? twoColumns(kit, margin, width) : resume.template === "asymmetric-sidebar" ? sidebar(kit, margin, width) : paginate(oneColumn(kit, width), A4.height - margin * 2);
  const pages: Page[] = laid.map((items, index) => ({
    index,
    width: A4.width,
    height: A4.height,
    items: items.map((item) => ({ ...item, x: item.x + margin, y: item.y + margin })),
  }));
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
        parts.push({ ref: item.ref, page: page.index, x: item.x, y: item.y, width: item.width, height: item.height });
      }
    }
  }
  const blocks: PlacedBlock[] = [];
  for (const parts of boxes.values()) blocks.push(...parts);
  return { width: A4.width, height: A4.height, pages, blocks };
}

export const SPARSE_LAST_PAGE_THRESHOLD = 0.3;

export const READABILITY_LIMITS: DensityStyle = {
  fontSize: 9,
  lineHeight: 1.2,
  sectionGap: 8,
  margin: marginInPoints(12),
};

function pageContentHeight(page: Page, margin: number): number {
  let bottom = 0;
  let has = false;
  for (const item of page.items) {
    if (item.kind === "fill" && item.height > page.height - 1) continue;
    has = true;
    bottom = Math.max(bottom, item.y + item.height);
  }
  return has ? Math.max(0, bottom - margin) : 0;
}

export function analyzePages(laid: LaidOut, margin: number): { totalPages: number; lastPageFill: number; sparseLastPage: boolean } {
  const totalPages = laid.pages.length;
  const last = laid.pages[totalPages - 1];
  const room = Math.max(1, laid.height - margin * 2);
  const used = last ? pageContentHeight(last, margin) : 0;
  const lastPageFill = Math.min(1, Math.max(0, used / room));
  return { totalPages, lastPageFill, sparseLastPage: totalPages === 2 && lastPageFill < SPARSE_LAST_PAGE_THRESHOLD };
}

function marginSteps(fromPt: number, toPt: number): number[] {
  if (fromPt <= toPt + 0.01) return [];
  const fromMm = fromPt / PT_PER_MM;
  const toMm = toPt / PT_PER_MM;
  const steps: number[] = [];
  let mm = fromMm - Math.floor(fromMm) > 0.35 ? Math.floor(fromMm) : Math.floor(fromMm) - 1;
  while (mm > toMm + 0.05) {
    steps.push(Number((mm * PT_PER_MM).toFixed(2)));
    mm -= 1;
  }
  const final = Number(toPt.toFixed(2));
  if (steps.length === 0 || Math.abs(steps[steps.length - 1]! - final) > 0.01) steps.push(final);
  return steps;
}

function linearSteps(from: number, to: number, step: number): number[] {
  if (from <= to + 1e-6) return [];
  const round = (v: number) => Number(v.toFixed(2));
  const target = round(to);
  const steps: number[] = [];
  let value = round(from - step);
  while (value > target + 1e-6) {
    steps.push(value);
    value = round(value - step);
  }
  if (steps.length === 0 || steps[steps.length - 1] !== target) steps.push(target);
  return steps;
}

export function optimizeToOnePage(resume: Resume, limits: DensityStyle = READABILITY_LIMITS): { fit: boolean; applied: boolean; style: ResumeStyle } {
  const current = resume.style;
  const initial = layoutResume(resume);
  if (initial.pages.length <= 1) return { fit: true, applied: false, style: { ...current } };
  const floor: DensityStyle = {
    margin: Math.max(28, Math.min(current.margin, limits.margin)),
    sectionGap: Math.max(6, Math.min(current.sectionGap, limits.sectionGap)),
    lineHeight: Math.max(1.15, Math.min(current.lineHeight, limits.lineHeight)),
    fontSize: Math.max(8.5, Math.min(current.fontSize, limits.fontSize)),
  };
  const floorStyle: ResumeStyle = { ...current, ...floor };
  const floorLaid = layoutResume({ ...resume, style: floorStyle });
  if (floorLaid.pages.length > 1) {
    const initialExtra = initial.pages.slice(1).reduce((sum, page) => sum + pageContentHeight(page, current.margin), 0);
    const floorExtra = floorLaid.pages.slice(1).reduce((sum, page) => sum + pageContentHeight(page, floor.margin), 0);
    const axes: (keyof DensityStyle)[] = ["margin", "sectionGap", "lineHeight", "fontSize"];
    const changed = axes.some((axis) => floor[axis] < current[axis] - 0.01);
    const improves = changed && (floorLaid.pages.length < initial.pages.length || floorExtra < initialExtra - 0.5);
    return improves ? { fit: false, applied: true, style: floorStyle } : { fit: false, applied: false, style: { ...current } };
  }
  const candidate: ResumeStyle = { ...current };
  const schedule: [keyof DensityStyle, number[]][] = [
    ["margin", marginSteps(current.margin, floor.margin)],
    ["sectionGap", linearSteps(current.sectionGap, floor.sectionGap, 1)],
    ["lineHeight", linearSteps(current.lineHeight, floor.lineHeight, 0.05)],
    ["fontSize", linearSteps(current.fontSize, floor.fontSize, 0.5)],
  ];
  for (const [axis, steps] of schedule) {
    for (const value of steps) {
      candidate[axis] = value;
      if (layoutResume({ ...resume, style: candidate }).pages.length <= 1) return { fit: true, applied: true, style: candidate };
    }
  }
  return { fit: true, applied: true, style: floorStyle };
}
