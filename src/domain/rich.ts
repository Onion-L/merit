// A text that can be set in bold, in italic, underlined or linked, in
// paragraphs and in lists: what the summary, a description and a note are
// kept as (D21). It is the app's own shape. The editor works on a document
// of its own, and that document is made from this and read back into this
// here, so that nothing else in the app knows of the editor's. A file from
// before is read into this too: a summary that was one string, with what it
// set in bold beside it, and a description that was a list of strings, or a
// note that was one, each a point.
import type { RichNodeJSON } from "nsh/base";

/** A stretch of words and what is made of them. What is not set is not made of them. */
export interface RichRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Where the words lead, as it was written. */
  link?: string;
  /** How large the words are, in points: one of `richSizes`. What is not set is the size of the text it is in. */
  size?: number;
}

/**
 * The sizes a run may be set in, in points. A size is written down as the
 * number it is on the page, so a résumé's style may change under it and the
 * words keep the size the writer gave them; the list is the app's to keep a
 * document, a paste and a file to, and what is not on it is no size.
 */
export const richSizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24] as const;

/** The size a value stands for: one of `richSizes`, or the one nearest to it, and no size at all where it is not a size. */
export function sizeIn(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  let found: number | undefined;
  for (const size of richSizes) if (found === undefined || Math.abs(size - value) < Math.abs(found - value)) found = size;
  return found !== undefined && Math.abs(found - value) <= 0.5 ? found : undefined;
}

/** Where a block's lines stand: a side, both of them, or neither, where the text's own place decides. */
export type Align = "left" | "center" | "right" | "justify";

/** The alignment a value stands for, where it is one of the four. */
export const alignOf = (value: unknown): Align | undefined => (value === "left" || value === "center" || value === "right" || value === "justify" ? value : undefined);

/** The two lists a rich text holds: points under a mark, or items a list numbers. */
export type ListKind = "bullet" | "ordered";

/** A block of a rich text: a paragraph, or an item of a list `level` items deep (0 or 1). */
export interface RichBlock {
  runs: RichRun[];
  /** The list the block is an item of, where it is one. */
  list?: ListKind;
  level?: number;
  /** Where the block's lines stand, where the user has said: the page's own place for it stands where they have not. */
  align?: Align;
}

/** A text in blocks, each made of runs. */
export type RichText = RichBlock[];

/** How deep a list goes: an item of a list, or of a list in an item. */
export const DEPTH = 2;

/** A rich text with nothing in it: one empty paragraph. */
export const emptyRich = (): RichText => [{ runs: [] }];

/** A plain text as a rich text: a block a line. */
export function plainRich(text: string): RichText {
  return text.split("\n").map((line) => ({ runs: line === "" ? [] : [{ text: line }] }));
}

/** Lines as bullets: a block a line, each the item of a list. A break a line holds is a break in its point, where the page set it before there was a list. */
export function bulletRich(lines: readonly string[]): RichText {
  return lines.map((line) => ({ runs: line === "" ? [] : [{ text: line }], list: "bullet", level: 0 }));
}

/** The words of a rich text: a line a block. */
export function textOf(rich: RichText): string {
  return rich.map((block) => block.runs.map((run) => run.text).join("")).join("\n");
}

/** Whether nothing is written in a rich text. */
export const richEmpty = (rich: RichText): boolean => textOf(rich).trim() === "";

/**
 * The address a link opens, as a link is kept: a web page or a mail address,
 * as it was written with its scheme, or a bare name of a web page or a mail
 * address with the scheme it stands for. Anything else is no link: nothing a
 * file or a paste brings makes the app open what its capability does not
 * (`openUrl` in `nsh.json`).
 */
export function safeLink(href: unknown): string | undefined {
  if (typeof href !== "string") return undefined;
  const value = href.trim();
  if (/^(?:https?:\/\/|mailto:)\S+$/i.test(value)) return value;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  if (/^[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?$/.test(value)) return `https://${value}`;
  return undefined;
}

/** Whether two runs are made the same way. */
const alike = (a: RichRun, b: RichRun): boolean => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.underline === !!b.underline && (a.link ?? "") === (b.link ?? "") && (a.size ?? 0) === (b.size ?? 0);

/** The run as it is kept: only what is made of it is written down, a link only where it leads somewhere the app opens, and a size only one of `richSizes`. */
const lean = (run: RichRun): RichRun => {
  const link = safeLink(run.link);
  const size = sizeIn(run.size);
  return {
    text: run.text,
    ...(run.bold ? { bold: true } : {}),
    ...(run.italic ? { italic: true } : {}),
    ...(run.underline ? { underline: true } : {}),
    ...(link ? { link } : {}),
    ...(size !== undefined ? { size } : {}),
  };
};

/**
 * A rich text as it is kept: runs with nothing in them are left out, runs
 * made the same way are one, a list item goes no deeper than `DEPTH`, a deep
 * item with nothing to be deep in is one of the list's own, and a block with
 * nothing in it is left out, but for the one of an empty text and for an
 * empty item a deeper item stands in. The page shows nothing of an empty
 * block, so keeping it would only tell two texts apart that read the same.
 */
export function tidyRich(rich: RichText): RichText {
  const tidy: RichText = [];
  for (const [index, block] of rich.entries()) {
    const runs: RichRun[] = [];
    for (const run of block.runs ?? []) {
      if (typeof run?.text !== "string" || run.text === "") continue;
      const last = runs.at(-1);
      if (last && alike(last, run)) last.text += run.text;
      else runs.push(lean(run));
    }
    const list: ListKind | null = block.list === "ordered" ? "ordered" : block.list === "bullet" ? "bullet" : null;
    if (runs.length === 0) {
      // The empty item a deeper item stands in is what gives the depth its place.
      const after = rich[index + 1];
      if (!(list !== null && after?.list && (after.level ?? 0) > 0)) continue;
      tidy.push({ runs: [], list, level: 0 });
      continue;
    }
    // An item deeper than the one before it is one deeper at most: a list is made in the item of a list. A level that is not a whole number from 0 up is
    // none: a damaged file's `-1` makes the item one of the list's own, which a Markdown export can write.
    const asked = typeof block.level === "number" && Number.isFinite(block.level) ? Math.min(DEPTH - 1, Math.trunc(block.level)) : 0;
    const level = list !== null && asked > 0 && tidy.at(-1)?.list ? Math.min(asked, (tidy.at(-1)?.level ?? 0) + 1) : 0;
    const align = alignOf(block.align);
    tidy.push({ runs, ...(list !== null ? { list, level } : {}), ...(align ? { align } : {}) });
  }
  return tidy.length > 0 ? tidy : emptyRich();
}

/** Whether two rich texts are the same text, made the same way. */
export const sameRich = (a: RichText, b: RichText): boolean => JSON.stringify(tidyRich(a)) === JSON.stringify(tidyRich(b));

/**
 * The number each item of a numbered list is given, by the block's place in
 * the text, and `null` for every block that is not one. A list numbers its
 * items from 1, a list inside an item numbers its own from 1 again, and a
 * list ends where a block that is not an item of a list at its level stands,
 * or where one of another list's starts: two lists of two kinds are two.
 */
export function numbersOf(rich: RichText): (number | null)[] {
  const count = new Array<number>(DEPTH).fill(0);
  return rich.map((block) => {
    if (!block.list) {
      count.fill(0);
      return null;
    }
    const level = block.level ?? 0;
    // An item of the other list ends the one its level held: the numbers under it start over, as they do under any item that begins a list of its own.
    count[level] = block.list === "ordered" ? count[level] + 1 : 0;
    for (let deeper = level + 1; deeper < DEPTH; deeper++) count[deeper] = 0;
    return block.list === "ordered" ? count[level] : null;
  });
}

/** The marks of a run, in the order they are kept. */
const MARKS = ["bold", "italic", "underline"] as const;

/** The nodes of a block's runs: text with its marks, and a hard break where a run breaks its line. */
const inlines = (runs: readonly RichRun[]): RichNodeJSON[] => {
  const nodes: RichNodeJSON[] = [];
  for (const run of runs) {
    const marks: { type: string; attrs?: Record<string, unknown> }[] = [];
    for (const mark of MARKS) if (run[mark]) marks.push({ type: mark });
    const size = sizeIn(run.size);
    if (size !== undefined) marks.push({ type: "textStyle", attrs: { fontSize: `${size}pt` } });
    if (run.link) marks.push({ type: "link", attrs: { href: run.link } });
    run.text.split("\n").forEach((part, at) => {
      if (at > 0) nodes.push({ type: "hardBreak" });
      if (part !== "") nodes.push(marks.length > 0 ? { type: "text", text: part, marks } : { type: "text", text: part });
    });
  }
  return nodes;
};

const paragraphOf = (block: RichBlock): RichNodeJSON => ({ type: "paragraph", ...(block.align ? { attrs: { textAlign: block.align } } : {}), content: inlines(block.runs) });

/** The document's node for a list: the two lists of the starter schema. */
const nodeOf = (list: ListKind): string => (list === "ordered" ? "orderedList" : "bulletList");

/**
 * A rich text as the editor's document: a paragraph for each block, and one
 * list for the items in a row, a deeper item being an item of a list inside
 * the item before it. A text with nothing in it is one empty paragraph,
 * whatever the field can make: the writer makes a point of a line when they
 * ask for one, and a new record starts as a line.
 */
export function docOf(rich: RichText): RichNodeJSON {
  const blocks = tidyRich(rich);
  const content: RichNodeJSON[] = [];
  let kind: ListKind | null = null;
  let list: RichNodeJSON[] | null = null;
  let item: RichNodeJSON | null = null;
  for (const block of blocks) {
    if (!block.list) {
      kind = null;
      list = null;
      item = null;
      content.push(paragraphOf(block));
      continue;
    }
    if (block.level && list && item) {
      let nested = item.content!.find((node) => node.type === nodeOf(block.list!));
      if (!nested) {
        nested = { type: nodeOf(block.list), content: [] };
        item.content!.push(nested);
      }
      nested.content!.push({ type: "listItem", content: [paragraphOf(block)] });
      continue;
    }
    // Items of another list than the one before them start a list of their own: a mark is not a number.
    if (!list || kind !== block.list) {
      list = [];
      kind = block.list;
      content.push({ type: nodeOf(block.list), content: list });
    }
    item = { type: "listItem", content: [paragraphOf(block)] };
    list.push(item);
  }
  return content.length > 0 ? { type: "doc", content } : { type: "doc", content: [paragraphOf({ runs: [] })] };
}

/** The runs of a block's nodes: text under the same marks is one run, a hard break is a line break in it. */
const runsOf = (nodes: readonly RichNodeJSON[]): RichRun[] => {
  const runs: RichRun[] = [];
  for (const node of nodes) {
    const marks = node.marks ?? [];
    const run: RichRun = {
      text: node.type === "hardBreak" ? "\n" : typeof node.text === "string" ? node.text : "",
      ...(marks.some((mark) => mark.type === "bold") ? { bold: true } : {}),
      ...(marks.some((mark) => mark.type === "italic") ? { italic: true } : {}),
      ...(marks.some((mark) => mark.type === "underline") ? { underline: true } : {}),
    };
    const href = safeLink(marks.find((mark) => mark.type === "link")?.attrs?.href);
    if (href) run.link = href;
    const size = sizeOfMark(marks.find((mark) => mark.type === "textStyle")?.attrs?.fontSize);
    if (size !== undefined) run.size = size;
    const last = runs.at(-1);
    if (last && alike(last, run)) last.text += run.text;
    else runs.push(run);
  }
  return runs;
};

/**
 * A size as a document writes it, in points: `12pt`, or `16px` as a page
 * that knows no points writes one, which is two points to three. What is no
 * size is none.
 */
export function sizeOfMark(value: unknown): number | undefined {
  if (typeof value === "number") return sizeIn(value);
  if (typeof value !== "string") return undefined;
  const found = /^\s*(\d+(?:\.\d+)?)\s*(pt|px)?\s*$/i.exec(value);
  if (!found) return undefined;
  const number = Number(found[1]);
  return sizeIn(found[2]?.toLowerCase() === "px" ? number * 0.75 : number);
}

/** How many positions a node takes up in its document: its text, a hard break's one, or its children's and the two that open and close it. */
const sizeOf = (node: RichNodeJSON): number => (node.text !== undefined ? node.text.length : node.type === "hardBreak" ? 1 : 2 + (node.content ?? []).reduce((sum, child) => sum + sizeOf(child), 0));

/**
 * A block of a document as the document holds it, at its place: where its
 * content begins, as ProseMirror counts positions (a node's content begins
 * one past where the node begins, and the document's at 0), its runs,
 * and its list, where it is an item of one.
 */
interface Placed {
  from: number;
  runs: RichRun[];
  list: ListKind | null;
  level: number;
  align?: Align;
}

const words = (node: RichNodeJSON): boolean => node.text !== undefined || node.type === "hardBreak";
/** A textblock, whatever it is called: a paragraph, a heading, or a block whose children are words. */
const textblock = (node: RichNodeJSON): boolean => node.type === "paragraph" || node.type === "heading" || (node.content ?? []).some(words);
const lengthOf = (runs: readonly RichRun[]): number => runs.reduce((n, run) => n + run.text.length, 0);
/** The list a node is, where it is one. */
const listOf = (node: RichNodeJSON): ListKind | null => (node.type === "orderedList" ? "ordered" : node.type === "bulletList" ? "bullet" : null);

/**
 * The document's blocks, each paragraph a block, in a list where the
 * document has it, a list in an item being one deeper; what is not a
 * paragraph, a list or an item is read for what it holds. As the document
 * holds them: an empty paragraph, which a rich text does not keep, is a
 * block here, so that every place in the document is in one of them.
 */
const placedOfDoc = (doc: RichNodeJSON): Placed[] => {
  const found: Placed[] = [];
  /** A node whose content begins at `at`: a block of its own, a list, or a container of blocks. */
  const one = (node: RichNodeJSON, at: number, list: ListKind | null, level: number): void => {
    if (words(node)) {
      // Words straight in a container: kept as a paragraph of their own.
      found.push({ from: at, runs: runsOf([node]), list, level });
    } else if (textblock(node)) {
      // A block whose children are words, whatever it is called, were it empty.
      const align = alignOf(node.attrs?.textAlign);
      found.push({ from: at + 1, runs: runsOf(node.content ?? []), list, level, ...(align ? { align } : {}) });
    } else if (listOf(node)) {
      lists(node, at + 1, listOf(node)!, level);
    } else {
      // Any other container: each block in it is a block.
      each(node, at + 1, list, level);
    }
  };
  /** The children of a node whose content begins at `at`. */
  const each = (node: RichNodeJSON, at: number, list: ListKind | null, level: number): void => {
    let inner = at;
    for (const child of node.content ?? []) {
      one(child, inner, list, level);
      inner += sizeOf(child);
    }
  };
  /** A list whose content begins at `at`: what each item holds is in the list; a list in an item is one deeper, and no deeper than `DEPTH`. */
  const lists = (node: RichNodeJSON, at: number, kind: ListKind, level: number): void => {
    let item = at;
    for (const entry of node.content ?? []) {
      let inner = item + 1;
      for (const child of entry.content ?? []) {
        if (listOf(child)) lists(child, inner + 1, listOf(child)!, Math.min(level + 1, DEPTH - 1));
        else one(child, inner, kind, level);
        inner += sizeOf(child);
      }
      item += sizeOf(entry);
    }
  };
  // The document's content begins at 0.
  each(doc, 0, null, 0);
  return found;
};

/**
 * The editor's document as a rich text. Each paragraph is a block, in a list
 * where the document has it, a list in an item being one deeper. What is not
 * a paragraph, a list or an item is read for what it holds.
 */
export function richOfDoc(doc: RichNodeJSON): RichText {
  return tidyRich(placedOfDoc(doc).map(({ runs, list, level, align }) => ({ runs, ...(list ? { list, level } : {}), ...(align ? { align } : {}) })));
}

/**
 * The document's blocks with the empty paragraphs at its two ends left out,
 * and their words, a block a line. A rich text does not keep those, so they
 * are not in the words it becomes: a place in one is the start or the end of
 * the words. The empty bullet a deeper bullet stands in is kept, so it stays.
 */
const linesOf = (doc: RichNodeJSON): { placed: Placed[]; words: string } => {
  const all = placedOfDoc(doc);
  // What a rich text keeps of an empty block: the one an empty text is, which is every block here, and an empty item a deeper item stands in.
  const kept = (at: number): boolean => lengthOf(all[at].runs) > 0 || (!!all[at].list && !!all[at + 1]?.list && (all[at + 1]?.level ?? 0) > 0);
  let first = 0;
  let last = all.length;
  while (first < all.length - 1 && !kept(first)) first++;
  while (last > first + 1 && !kept(last - 1)) last--;
  const placed = all.slice(first, last);
  return { placed, words: placed.map((block) => block.runs.map((run) => run.text).join("")).join("\n") };
};

/**
 * Where a place in a document stands in the words of it: a block a line,
 * an empty paragraph in the middle of it an empty line. The place is in the
 * document's positions.
 */
const offsetIn = (placed: readonly Placed[], pos: number): { block: number; offset: number; flat: number } => {
  let flat = 0;
  for (const [block, span] of placed.entries()) {
    const length = lengthOf(span.runs);
    if (pos <= span.from + length) {
      const offset = Math.min(Math.max(0, pos - span.from), length);
      return { block, offset, flat: flat + offset };
    }
    flat += length + 1;
  }
  const offset = placed.at(-1) ? lengthOf(placed.at(-1)!.runs) : 0;
  return { block: Math.max(0, placed.length - 1), offset, flat: Math.max(0, flat - 1) };
};

/** A place in a document as a place in its words: a block a line, and a line for each empty paragraph between them. */
export function offsetOfPos(doc: RichNodeJSON, pos: number): { block: number; offset: number; flat: number } {
  return offsetIn(linesOf(doc).placed, pos);
}

/** How deep in a list the block a place in a document is: a paragraph's is 0, an item of a list's own 0, and an item of a list in an item 1. */
export function levelOfPos(doc: RichNodeJSON, pos: number): number {
  const { placed } = linesOf(doc);
  return placed[offsetIn(placed, pos).block]?.level ?? 0;
}

/** How many lists one in another a document holds at its deepest. */
const listsIn = (node: RichNodeJSON): number => (listOf(node) ? 1 : 0) + Math.max(0, ...(node.content ?? []).map(listsIn));

/** Whether a document holds a list a level deeper than a rich text keeps, as a paste brings in: the field brings its document back to what the résumé holds. */
export function deeperThanKept(doc: RichNodeJSON): boolean {
  return listsIn(doc) > DEPTH;
}

/** A place in the words of a rich text as a place in the document made of it. */
export function posOfOffset(rich: RichText, flat: number): number {
  const found = placedOfDoc(docOf(rich));
  let at = 0;
  for (const span of found) {
    const length = lengthOf(span.runs);
    if (flat <= at + length) return span.from + (flat - at);
    at += length + 1;
  }
  return found.at(-1) ? found.at(-1)!.from + lengthOf(found.at(-1)!.runs) : 1;
}

/** Whether `at` falls between the two halves of one character. */
const splits = (text: string, at: number): boolean => at > 0 && at < text.length && high(text.charCodeAt(at - 1)) && low(text.charCodeAt(at));
const high = (unit: number): boolean => unit >= 0xd800 && unit <= 0xdbff;
const low = (unit: number): boolean => unit >= 0xdc00 && unit <= 0xdfff;

/**
 * Where a place in a text stands once the text has changed: where it was
 * before the change, moved on with what comes after it, after words put
 * where it stood, and where the new words end when the change took the place
 * itself. A line is counted for each block, as the words of a rich text are.
 */
export function placeAfter(before: string, after: string, at: number): number {
  let lead = 0;
  while (lead < before.length && lead < after.length && lead < at && before.charCodeAt(lead) === after.charCodeAt(lead)) lead++;
  if (splits(before, lead)) lead--;
  let tail = 0;
  while (tail < before.length - lead && tail < after.length - lead && before.charCodeAt(before.length - 1 - tail) === after.charCodeAt(after.length - 1 - tail)) tail++;
  if (splits(after, after.length - tail)) tail--;
  // Words put where the place stood, and nothing taken: it stands after them, as it would had they been typed.
  if (at === lead && before.length - tail === lead && after.length - tail > lead) return after.length - tail;
  if (at <= lead) return at;
  if (at >= before.length - tail) return at + after.length - before.length;
  return after.length - tail;
}

/**
 * The selection of a document, as the selection of the document the text has
 * become: each end is placed where the words it stood by stand now. What the
 * undo of the app's history gives back is another text, not a step the
 * editor could follow, so the place is found from the words (D21).
 */
export function selectionAfter(before: RichNodeJSON, after: RichText, from: number, to: number): { from: number; to: number } {
  // As the document holds it, an empty paragraph in the middle of it an empty line: the line is where a caret in it stands.
  const { placed, words } = linesOf(before);
  const now = textOf(tidyRich(after));
  const start = offsetIn(placed, from);
  const end = offsetIn(placed, to);
  return { from: posOfOffset(after, placeAfter(words, now, start.flat)), to: posOfOffset(after, placeAfter(words, now, end.flat)) };
}

/**
 * The runs of a document's text between two places, in the document's
 * positions, an empty paragraph between them left out. A run is given as it
 * is in the document, cut to what lies between the two places; a hard break
 * is a line break in it and one position, as a character is.
 */
export function runsBetween(doc: RichNodeJSON, from: number, to: number): RichRun[] {
  const found: RichRun[] = [];
  for (const { from: start, runs } of placedOfDoc(doc)) {
    let at = start;
    for (const run of runs) {
      const end = at + run.text.length;
      const lead = Math.max(0, from - at);
      const tail = Math.max(0, end - to);
      if (end > from && at < to && run.text.length > lead + tail) found.push({ ...run, text: run.text.slice(lead, run.text.length - tail) });
      at = end;
    }
  }
  return found;
}

/** A run of a text set in bold, as a file from before the summary was a rich text writes it: from `start` to `end` in the characters of its string. */
type Span = [number, number];

/** What such a file says a text sets in bold: each run as two whole numbers, where it starts and where it ends. What is not that is no run. */
const spansOf = (value: unknown): Span[] =>
  Array.isArray(value)
    ? value.filter((span): span is Span => Array.isArray(span) && span.length === 2 && span.every((at) => typeof at === "number" && Number.isInteger(at)))
    : [];

/**
 * A summary as a file from before the summary was a rich text kept it: its
 * words, with the runs it set in bold beside them. A run that reaches past
 * the text ends where the text does, and one that ends in the line break
 * between two paragraphs ends where its paragraph does.
 */
export function legacyRich(text: string, bold: unknown): RichText {
  const runs: Span[] = [];
  for (const [first, last] of spansOf(bold)) {
    const start = Math.max(0, first);
    const end = Math.min(text.length, last);
    if (start < end) runs.push([start, end]);
  }
  runs.sort((a, b) => a[0] - b[0]);
  const rich: RichText = [];
  let at = 0;
  for (const line of text.split("\n")) {
    const from = at;
    at += line.length + 1;
    const block: RichRun[] = [];
    let word = 0;
    for (const [start, end] of runs) {
      // Only what of the run is in this line is this line's.
      const lead = Math.max(start, from, from + word);
      const tail = Math.min(end, from + line.length);
      if (lead >= tail) continue;
      if (lead > from + word) block.push({ text: line.slice(word, lead - from) });
      block.push({ text: line.slice(lead - from, tail - from), bold: true });
      word = tail - from;
    }
    if (word < line.length || block.length === 0) block.push({ text: line.slice(word) });
    rich.push({ runs: block });
  }
  return tidyRich(rich);
}

/** A block as a file holds it, or `null` where it holds none. */
const blockOf = (value: unknown): RichBlock | null => {
  if (typeof value !== "object" || value === null || !Array.isArray((value as { runs?: unknown }).runs)) return null;
  const block = value as { runs: unknown[]; list?: unknown; bullet?: unknown; level?: unknown; align?: unknown };
  const runs = block.runs.filter((run): run is RichRun => typeof run === "object" && run !== null && typeof (run as { text?: unknown }).text === "string");
  const level = block.level;
  // A file from before the numbered list kept a bullet as a `true` beside the block's runs, and reads as the bullet it was.
  const list: ListKind | null = block.list === "ordered" ? "ordered" : block.list === "bullet" || block.bullet === true ? "bullet" : null;
  const align = alignOf(block.align);
  return {
    // Only what is set as a boolean is made of the words, and a size only where it is one of the app's.
    runs: runs.map((run) => lean({ text: run.text, ...(run.bold === true ? { bold: true } : {}), ...(run.italic === true ? { italic: true } : {}), ...(run.underline === true ? { underline: true } : {}), ...(run.link !== undefined ? { link: run.link } : {}), ...(typeof run.size === "number" ? { size: run.size } : {}) })),
    ...(list !== null ? { list, level: typeof level === "number" ? level : 0 } : {}),
    ...(align ? { align } : {}),
  };
};

/**
 * A rich text as a file holds it. What is not a block is left out, a run that
 * is not one is left out, and a link that leads somewhere the app does not
 * open is no link. `null` where the file holds no rich text at all: a summary
 * that was one string, as files from before kept it.
 */
export function richOfJson(value: unknown): RichText | null {
  if (!Array.isArray(value)) return null;
  return tidyRich(value.map(blockOf).filter((block): block is RichBlock => block !== null));
}
