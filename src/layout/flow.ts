// Breaking text into lines, and gathering lines and marks into the groups a
// page keeps together or may cut. A `Flow` lays one column out: it gives each
// paragraph its lines at their widths and each group its height; where the
// column is cut into pages is `paginate`'s, in `paginate.ts`.
import type { BlockRef, Face, Item } from "./document";
import type { Measurer } from "./measure";

/** A run of text in one face and color: what a paragraph is made of. */
export interface Run {
  text: string;
  size?: number;
  weight?: number;
  color?: string;
  italic?: boolean;
  tracking?: number;
  family?: string;
  link?: string;
  underline?: boolean;
}

export interface ParaOptions {
  /** The section, record or field the text is part of. */
  ref: BlockRef;
  /** Room above the paragraph. */
  top?: number;
  size?: number;
  weight?: number;
  color?: string;
  italic?: boolean;
  tracking?: number;
  family?: string;
  /** The line's height in points; the body's by default. */
  lineHeight?: number;
  /** Where every line but the first starts. */
  indent?: number;
  /** Added to `indent` for the first line: negative hangs a bullet out to the left. */
  firstLine?: number;
  /** Where the lines stand; `justify` stretches every line but a paragraph's last to the column's end. */
  align?: "left" | "center" | "right" | "justify";
  /** Text set at the right end of the first line: a date beside a company. */
  end?: Run[];
}

/** Lines and marks that belong together: a heading, a record's first lines, a list. */
export interface Cluster {
  ref: BlockRef;
  /** Room above, dropped when the cluster starts a page. */
  top: number;
  /** The items, placed from the cluster's top. */
  items: Item[];
  height: number;
  /** Another cluster must start on the same page: a title needs what it titles. */
  keepWithNext: boolean;
  /** May be cut between its lines where the page ends. */
  breakable: boolean;
}

interface Token {
  /** Which run the token is from. */
  run: number;
  text: string;
  width: number;
  space: boolean;
}

const HAN = "\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3040-\u30FF\uAC00-\uD7AF";
const WORD = `A-Za-z0-9\u00C0-\u024F\u0370-\u04FF`;
const TOKEN = new RegExp(`[${HAN}]|[${WORD}]+(?:['\u2019\\-\\u2013_./&@:%#+~!?][${WORD}]+)*|\\s+|.`, "g");
/** What a line does not start with. */
const NO_START = /^[\uFF0C\u3002\u3001\uFF1B\uFF1A\uFF1F\uFF01\uFF09\u3015\u3011\u300B\u300D\u300F\u3009\u201D\u2019\u00B7\u2026%,.;:?!)\]}\u2014\u2013]/;
/** What a line does not end with. */
const NO_END = /^[\uFF08\u3014\u3010\u300A\u300C\u300E\u3008\u201C\u2018(\[{]/;

const isText = (item: Item): item is Extract<Item, { kind: "text" }> => item.kind === "text";

/** The column's defaults, which each run can differ from. */
export interface ColumnStyle {
  family: string;
  size: number;
  lineHeight: number;
  color: string;
}

/** Lays one column out as clusters. */
export class Flow {
  readonly clusters: Cluster[] = [];

  constructor(
    private readonly measurer: Measurer,
    readonly width: number,
    readonly style: ColumnStyle,
  ) {}

  /** One paragraph, on its own. */
  para(runs: Run[], options: ParaOptions, more: { keepWithNext?: boolean; breakable?: boolean } = {}): void {
    this.group({ ref: options.ref, top: options.top, keepWithNext: more.keepWithNext, breakable: more.breakable }, (group) => {
      // The paragraph's room above is the cluster's here, so it is dropped at the top of a page.
      group.para(runs, { ...options, top: 0 });
    });
  }

  /** A line across the column. */
  rule(options: { ref: BlockRef; top?: number; thickness: number; color: string; width?: number; inset?: number }): void {
    this.group({ ref: options.ref, top: options.top }, (group) => group.rule(options));
  }

  /** A picture on its own, or one the following lines flow beside. */
  image(options: { ref: BlockRef; top?: number; width: number; height: number; radius?: number; src: string; align?: "left" | "center"; keepWithNext?: boolean }): void {
    this.group({ ref: options.ref, top: options.top, keepWithNext: options.keepWithNext }, (group) => group.image(options));
  }

  /** Several paragraphs and marks as one cluster. */
  group(options: { ref: BlockRef; top?: number; keepWithNext?: boolean; breakable?: boolean }, build: (group: Group) => void): void {
    const group = new Group(this.measurer, this.width, this.style);
    build(group);
    this.clusters.push({
      ref: options.ref,
      top: options.top ?? 0,
      items: group.items,
      height: group.y,
      keepWithNext: options.keepWithNext ?? false,
      breakable: options.breakable ?? false,
    });
    // A cluster with one line is not cut, whatever it was called.
    const lines = new Set(group.items.filter(isText).map((item) => Math.round(item.y * 10)));
    if (lines.size < 2) this.clusters[this.clusters.length - 1].breakable = false;
  }
}

/** The inside of a cluster: what it holds, each under the last. */
export class Group {
  readonly items: Item[] = [];
  y = 0;

  constructor(
    private readonly measurer: Measurer,
    readonly width: number,
    readonly style: ColumnStyle,
  ) {}

  /** Room. */
  gap(height: number): void {
    this.y += height;
  }

  /** Items laid out elsewhere, set at `x`, `y` in the cluster: a head's lines beside its photo. */
  add(items: Item[], x: number, y: number): void {
    for (const item of items) this.items.push({ ...item, x: item.x + x, y: item.y + y });
  }

  /** The cluster is at least this tall. */
  atLeast(height: number): void {
    this.y = Math.max(this.y, height);
  }

  /** The paragraph's lines, under `top` points of room. */
  para(runs: Run[], options: ParaOptions): number {
    this.y += options.top ?? 0;
    const lines = wrap(this.measurer, runs, { ...this.style, width: this.width }, options);
    for (const line of lines) {
      for (const part of line.parts) {
        this.items.push({ kind: "text", x: part.x, y: this.y, width: part.width, height: line.height, text: part.text, face: part.face, color: part.color, ref: options.ref, link: part.link, underline: part.underline });
      }
      this.y += line.height;
    }
    return lines.length * (lines[0]?.height ?? 0);
  }

  rule(options: { ref: BlockRef; thickness: number; color: string; width?: number; inset?: number }): void {
    const inset = options.inset ?? 0;
    this.items.push({ kind: "rule", x: inset, y: this.y, width: options.width ?? this.width - inset * 2, height: options.thickness, radius: 0, color: options.color, ref: options.ref });
    this.y += options.thickness;
  }

  image(options: { ref: BlockRef; width: number; height: number; radius?: number; src: string; align?: "left" | "center" }): void {
    this.items.push({
      kind: "image",
      x: options.align === "center" ? (this.width - options.width) / 2 : 0,
      y: this.y,
      width: options.width,
      height: options.height,
      radius: options.radius ?? 0,
      src: options.src,
      ref: options.ref,
    });
    this.y += options.height;
  }
}

export interface LaidPart {
  text: string;
  x: number;
  width: number;
  face: Face;
  color: string;
  link?: string;
  underline?: boolean;
}

export interface LaidLine {
  parts: LaidPart[];
  height: number;
  width: number;
}

interface Resolved {
  face: Face;
  color: string;
  link?: string;
  underline?: boolean;
}

/** Breaks runs into lines that fit the column: at spaces between words, between a line's characters in Chinese, never inside a word. */
export function wrap(measurer: Measurer, runs: Run[], column: ColumnStyle & { width: number }, options: ParaOptions): LaidLine[] {
  const resolved: Resolved[] = runs.map((run) => ({
    face: {
      family: run.family ?? column.family,
      size: run.size ?? column.size,
      weight: run.weight ?? 400,
      italic: run.italic,
      tracking: run.tracking,
    },
    color: run.color ?? column.color,
    link: run.link,
    underline: run.underline,
  }));
  // A line is as tall as its tallest text: the column's height for the body's size, or the paragraph's own.
  const lineOf = (face: Face) => (options.lineHeight ?? column.lineHeight * (face.size / column.size));
  const tokens: Token[] = [];
  runs.forEach((run, index) => {
    for (const match of run.text.matchAll(TOKEN)) {
      const text = match[0];
      tokens.push({ run: index, text, width: text === "\n" ? 0 : measurer.width(text, resolved[index].face), space: text === "\n" || /^\s+$/.test(text) });
    }
  });

  const indent = options.indent ?? 0;
  const firstLine = indent + (options.firstLine ?? 0);
  const align = options.align ?? "left";
  // The room a line has, from where it starts to the column's end.
  const room = (index: number) => column.width - (index === 0 ? Math.min(firstLine, indent) : indent);

  // Text set at the right end of the first line.
  let end: LaidPart[] = [];
  let endRoom = 0;
  if (options.end && options.end.length > 0) {
    const laid = wrap(measurer, options.end, { ...column, width: column.width }, { ref: options.ref, align: "right" });
    if (laid.length === 1) {
      end = laid[0].parts;
      endRoom = laid[0].width + 12;
    }
  }

  const lines: LaidLine[] = [];
  let line: Token[] = [];
  let width = 0;

  /**
   * Ends the line being laid. `last` is the line a paragraph ends on: a justified line stretches to the column's end, but the last one
   * keeps its own width, as a line that a break of the writer's ended does — the ragged end of a paragraph is its own shape.
   */
  const emit = (last = false) => {
    while (line.length > 0 && line[line.length - 1].space) width -= line.pop()!.width;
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
    const height = line.reduce((tall, token) => Math.max(tall, lineOf(resolved[token.run].face)), 0);
    // Tokens of one run set side by side are one part — but a justified line keeps them apart, for the room between them is the stretch.
    const parts: LaidPart[] = [];
    const owners: number[] = [];
    let x = start + shift;
    line.forEach((token, at) => {
      const source = resolved[token.run];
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
    // No line starts with the space that ended the one before.
    if (token.space && line.length === 0) continue;
    const limit = room(lines.length) - (lines.length === 0 ? endRoom : 0);
    if (line.length > 0 && width + token.width > limit + 0.01) {
      // A closing mark does not start a line: what it closes comes down with it.
      // An opening mark does not end one: it goes down with what it opens.
      const last = line[line.length - 1];
      const carry = NO_START.test(token.text) ? 1 : NO_END.test(last.text) && line.length > 1 ? 1 : 0;
      if (!NO_START.test(token.text) || carry) {
        const taken = carry ? [line.pop()!] : [];
        if (carry) width -= taken[0].width;
        emit();
        line = taken;
        width = taken.reduce((sum, item) => sum + item.width, 0);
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
      const take = longestPrefix(measurer, word.text, resolved[word.run].face, available);
      const piece = word.text.slice(0, take);
      const pieceWidth = measurer.width(piece, resolved[word.run].face);
      line.push({ ...word, text: piece, width: pieceWidth, space: false });
      width += pieceWidth;
      emit();
      word = { ...word, text: word.text.slice(take), width: measurer.width(word.text.slice(take), resolved[word.run].face) };
    }
    line.push(word);
    width += word.width;
  }
  emit(true);
  return lines;
}

/** How many characters of `text` fit `room` in `face`: one, even when not even one does, so a word always moves a line at a time. */
function longestPrefix(measurer: Measurer, text: string, face: Face, room: number): number {
  let low = 1;
  let high = text.length;
  while (low < high) {
    const take = Math.ceil((low + high) / 2);
    if (measurer.width(text.slice(0, take), face) <= room + 0.01) low = take;
    else high = take - 1;
  }
  return low;
}
