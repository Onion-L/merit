import type { RichNodeJSON } from "nsh/base";

export interface RichRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: string;
  size?: number;
}

export const richSizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24] as const;

export function sizeIn(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  let found: number | undefined;
  for (const size of richSizes) if (found === undefined || Math.abs(size - value) < Math.abs(found - value)) found = size;
  return found !== undefined && Math.abs(found - value) <= 0.5 ? found : undefined;
}

export type Align = "left" | "center" | "right" | "justify";

export const alignOf = (value: unknown): Align | undefined => (value === "left" || value === "center" || value === "right" || value === "justify" ? value : undefined);

export type ListKind = "bullet" | "ordered";

export interface RichBlock {
  runs: RichRun[];
  list?: ListKind;
  level?: number;
  align?: Align;
}

export type RichText = RichBlock[];

export const DEPTH = 2;

export const emptyRich = (): RichText => [{ runs: [] }];

export function plainRich(text: string): RichText {
  return text.split("\n").map((line) => ({ runs: line === "" ? [] : [{ text: line }] }));
}

export function bulletRich(lines: readonly string[]): RichText {
  return lines.map((line) => ({ runs: line === "" ? [] : [{ text: line }], list: "bullet", level: 0 }));
}

export function textOf(rich: RichText): string {
  return rich.map((block) => block.runs.map((run) => run.text).join("")).join("\n");
}

export const richEmpty = (rich: RichText): boolean => textOf(rich).trim() === "";

export function safeLink(href: unknown): string | undefined {
  if (typeof href !== "string") return undefined;
  const value = href.trim();
  if (/^(?:https?:\/\/|mailto:)\S+$/i.test(value)) return value;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  if (/^[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?$/.test(value)) return `https://${value}`;
  return undefined;
}

const alike = (a: RichRun, b: RichRun): boolean => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.underline === !!b.underline && (a.link ?? "") === (b.link ?? "") && (a.size ?? 0) === (b.size ?? 0);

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
      const after = rich[index + 1];
      if (!(list !== null && after?.list && (after.level ?? 0) > 0)) continue;
      tidy.push({ runs: [], list, level: 0 });
      continue;
    }
    const asked = typeof block.level === "number" && Number.isFinite(block.level) ? Math.min(DEPTH - 1, Math.trunc(block.level)) : 0;
    const level = list !== null && asked > 0 && tidy.at(-1)?.list ? Math.min(asked, (tidy.at(-1)?.level ?? 0) + 1) : 0;
    const align = alignOf(block.align);
    tidy.push({ runs, ...(list !== null ? { list, level } : {}), ...(align ? { align } : {}) });
  }
  return tidy.length > 0 ? tidy : emptyRich();
}

export const sameRich = (a: RichText, b: RichText): boolean => JSON.stringify(tidyRich(a)) === JSON.stringify(tidyRich(b));

export function numbersOf(rich: RichText): (number | null)[] {
  const count = new Array<number>(DEPTH).fill(0);
  return rich.map((block) => {
    if (!block.list) {
      count.fill(0);
      return null;
    }
    const level = block.level ?? 0;
    count[level] = block.list === "ordered" ? count[level] + 1 : 0;
    for (let deeper = level + 1; deeper < DEPTH; deeper++) count[deeper] = 0;
    return block.list === "ordered" ? count[level] : null;
  });
}

const MARKS = ["bold", "italic", "underline"] as const;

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

const nodeOf = (list: ListKind): string => (list === "ordered" ? "orderedList" : "bulletList");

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

export function sizeOfMark(value: unknown): number | undefined {
  if (typeof value === "number") return sizeIn(value);
  if (typeof value !== "string") return undefined;
  const found = /^\s*(\d+(?:\.\d+)?)\s*(pt|px)?\s*$/i.exec(value);
  if (!found) return undefined;
  const number = Number(found[1]);
  return sizeIn(found[2]?.toLowerCase() === "px" ? number * 0.75 : number);
}

const sizeOf = (node: RichNodeJSON): number => (node.text !== undefined ? node.text.length : node.type === "hardBreak" ? 1 : 2 + (node.content ?? []).reduce((sum, child) => sum + sizeOf(child), 0));

interface Placed {
  from: number;
  runs: RichRun[];
  list: ListKind | null;
  level: number;
  align?: Align;
}

const words = (node: RichNodeJSON): boolean => node.text !== undefined || node.type === "hardBreak";
const textblock = (node: RichNodeJSON): boolean => node.type === "paragraph" || node.type === "heading" || (node.content ?? []).some(words);
const lengthOf = (runs: readonly RichRun[]): number => runs.reduce((n, run) => n + run.text.length, 0);
const listOf = (node: RichNodeJSON): ListKind | null => (node.type === "orderedList" ? "ordered" : node.type === "bulletList" ? "bullet" : null);

const placedOfDoc = (doc: RichNodeJSON): Placed[] => {
  const found: Placed[] = [];
  const one = (node: RichNodeJSON, at: number, list: ListKind | null, level: number): void => {
    if (words(node)) {
      found.push({ from: at, runs: runsOf([node]), list, level });
    } else if (textblock(node)) {
      const align = alignOf(node.attrs?.textAlign);
      found.push({ from: at + 1, runs: runsOf(node.content ?? []), list, level, ...(align ? { align } : {}) });
    } else if (listOf(node)) {
      lists(node, at + 1, listOf(node)!, level);
    } else {
      each(node, at + 1, list, level);
    }
  };
  const each = (node: RichNodeJSON, at: number, list: ListKind | null, level: number): void => {
    let inner = at;
    for (const child of node.content ?? []) {
      one(child, inner, list, level);
      inner += sizeOf(child);
    }
  };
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
  each(doc, 0, null, 0);
  return found;
};

export function richOfDoc(doc: RichNodeJSON): RichText {
  return tidyRich(placedOfDoc(doc).map(({ runs, list, level, align }) => ({ runs, ...(list ? { list, level } : {}), ...(align ? { align } : {}) })));
}

const linesOf = (doc: RichNodeJSON): { placed: Placed[]; words: string } => {
  const all = placedOfDoc(doc);
  const kept = (at: number): boolean => lengthOf(all[at].runs) > 0 || (!!all[at].list && !!all[at + 1]?.list && (all[at + 1]?.level ?? 0) > 0);
  let first = 0;
  let last = all.length;
  while (first < all.length - 1 && !kept(first)) first++;
  while (last > first + 1 && !kept(last - 1)) last--;
  const placed = all.slice(first, last);
  return { placed, words: placed.map((block) => block.runs.map((run) => run.text).join("")).join("\n") };
};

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

export function offsetOfPos(doc: RichNodeJSON, pos: number): { block: number; offset: number; flat: number } {
  return offsetIn(linesOf(doc).placed, pos);
}

export function levelOfPos(doc: RichNodeJSON, pos: number): number {
  const { placed } = linesOf(doc);
  return placed[offsetIn(placed, pos).block]?.level ?? 0;
}

const listsIn = (node: RichNodeJSON): number => (listOf(node) ? 1 : 0) + Math.max(0, ...(node.content ?? []).map(listsIn));

export function deeperThanKept(doc: RichNodeJSON): boolean {
  return listsIn(doc) > DEPTH;
}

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

const splits = (text: string, at: number): boolean => at > 0 && at < text.length && high(text.charCodeAt(at - 1)) && low(text.charCodeAt(at));
const high = (unit: number): boolean => unit >= 0xd800 && unit <= 0xdbff;
const low = (unit: number): boolean => unit >= 0xdc00 && unit <= 0xdfff;

export function placeAfter(before: string, after: string, at: number): number {
  let lead = 0;
  while (lead < before.length && lead < after.length && lead < at && before.charCodeAt(lead) === after.charCodeAt(lead)) lead++;
  if (splits(before, lead)) lead--;
  let tail = 0;
  while (tail < before.length - lead && tail < after.length - lead && before.charCodeAt(before.length - 1 - tail) === after.charCodeAt(after.length - 1 - tail)) tail++;
  if (splits(after, after.length - tail)) tail--;
  if (at === lead && before.length - tail === lead && after.length - tail > lead) return after.length - tail;
  if (at <= lead) return at;
  if (at >= before.length - tail) return at + after.length - before.length;
  return after.length - tail;
}

export function selectionAfter(before: RichNodeJSON, after: RichText, from: number, to: number): { from: number; to: number } {
  const { placed, words } = linesOf(before);
  const now = textOf(tidyRich(after));
  const start = offsetIn(placed, from);
  const end = offsetIn(placed, to);
  return { from: posOfOffset(after, placeAfter(words, now, start.flat)), to: posOfOffset(after, placeAfter(words, now, end.flat)) };
}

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

type Span = [number, number];

const spansOf = (value: unknown): Span[] =>
  Array.isArray(value)
    ? value.filter((span): span is Span => Array.isArray(span) && span.length === 2 && span.every((at) => typeof at === "number" && Number.isInteger(at)))
    : [];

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

const blockOf = (value: unknown): RichBlock | null => {
  if (typeof value !== "object" || value === null || !Array.isArray((value as { runs?: unknown }).runs)) return null;
  const block = value as { runs: unknown[]; list?: unknown; bullet?: unknown; level?: unknown; align?: unknown };
  const runs = block.runs.filter((run): run is RichRun => typeof run === "object" && run !== null && typeof (run as { text?: unknown }).text === "string");
  const level = block.level;
  const list: ListKind | null = block.list === "ordered" ? "ordered" : block.list === "bullet" || block.bullet === true ? "bullet" : null;
  const align = alignOf(block.align);
  return {
    runs: runs.map((run) => lean({ text: run.text, ...(run.bold === true ? { bold: true } : {}), ...(run.italic === true ? { italic: true } : {}), ...(run.underline === true ? { underline: true } : {}), ...(run.link !== undefined ? { link: run.link } : {}), ...(typeof run.size === "number" ? { size: run.size } : {}) })),
    ...(list !== null ? { list, level: typeof level === "number" ? level : 0 } : {}),
    ...(align ? { align } : {}),
  };
};

export function richOfJson(value: unknown): RichText | null {
  if (!Array.isArray(value)) return null;
  return tidyRich(value.map(blockOf).filter((block): block is RichBlock => block !== null));
}
