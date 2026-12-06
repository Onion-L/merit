// What a text sets in bold, as runs of it. The summary keeps its bold apart
// from its words — a resume saved before there was bold has none of it, and
// everything that reads the summary as a string still reads one — so here is
// everything done to such runs: tidied, asked about, switched over a
// selection, carried through an edit of the text, and read and written as the
// `**` of Markdown.
import type { Span } from "./resume";

/** A piece of a text in one weight. */
export interface BoldRun {
  text: string;
  bold: boolean;
}

/** A text as a paste or a reader brings it: the words, and where they are bold. */
export interface MarkedText {
  text: string;
  bold: Span[];
}

const high = (unit: number) => unit >= 0xd800 && unit <= 0xdbff;
const low = (unit: number) => unit >= 0xdc00 && unit <= 0xdfff;

/** Whether `at` falls between the two halves of one character of `text`. */
const splits = (text: string, at: number) => at > 0 && at < text.length && high(text.charCodeAt(at - 1)) && low(text.charCodeAt(at));

/** The spans as they are kept: each a run of the text, in order, none touching or inside another. */
export function tidySpans(text: string, spans: readonly Span[]): Span[] {
  const kept: Span[] = [];
  for (const span of spans) {
    if (!Array.isArray(span) || span.length < 2) continue;
    const first = Number(span[0]);
    const last = Number(span[1]);
    if (!Number.isInteger(first) || !Number.isInteger(last)) continue;
    const start = Math.max(0, first);
    const end = Math.min(text.length, last);
    if (start < end) kept.push([start, end]);
  }
  kept.sort((a, b) => a[0] - b[0]);
  const tidy: Span[] = [];
  for (const [start, end] of kept) {
    const last = tidy.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else tidy.push([start, end]);
  }
  return tidy;
}

/** Whether the character at `at` is bold. */
export function isBold(spans: readonly Span[], at: number): boolean {
  return spans.some(([start, end]) => at >= start && at < end);
}

/** Whether anything from `start` to `end` is bold: what the bold button asks of a selection. */
export function anyBold(spans: readonly Span[], start: number, end: number): boolean {
  return spans.some(([from, to]) => from < end && to > start);
}

/** The spans once bold is switched over `start` to `end`: where nothing in it was bold all of it is set bold, and where anything was all of it is set plain. */
export function toggleBold(text: string, spans: readonly Span[], start: number, end: number): Span[] {
  const from = Math.max(0, Math.min(start, end));
  const to = Math.min(text.length, Math.max(start, end));
  if (from >= to) return tidySpans(text, spans);
  if (!anyBold(spans, from, to)) return tidySpans(text, [...spans, [from, to]]);
  const kept: Span[] = [];
  for (const [start, end] of spans) {
    if (end <= from || start >= to) kept.push([start, end]);
    else kept.push(...(start < from ? [[start, from] as Span] : []), ...(end > to ? [[to, end] as Span] : []));
  }
  return tidySpans(text, kept);
}

/** The spans that fall from `from` to `to` of the text, told as runs of that part alone. */
export function within(spans: readonly Span[], from: number, to: number): Span[] {
  const inner: Span[] = [];
  for (const [start, end] of spans) {
    if (start < to && end > from) inner.push([Math.max(start, from) - from, Math.min(end, to) - from]);
  }
  return inner;
}

/**
 * The spans once `before` became `after` at one place. What the change took
 * away is taken away from them, what stands after it moves with it, and what
 * was put in takes the weight of what it stands in place of — or, where
 * nothing was replaced, of the character typed before it. A paste brings its
 * own: `pasted` is used only where what was put in is exactly its text.
 */
export function spansAfterEdit(before: string, spans: readonly Span[], after: string, pasted?: MarkedText | null): Span[] {
  // The change is what stands between what the two texts share at their start and what they share at their end.
  const limit = Math.min(before.length, after.length);
  let head = 0;
  while (head < limit && before.charCodeAt(head) === after.charCodeAt(head)) head++;
  let tail = 0;
  while (tail < limit - head && before.charCodeAt(before.length - 1 - tail) === after.charCodeAt(after.length - 1 - tail)) tail++;
  // Neither edge may fall between the two halves of one character.
  if (splits(before, head) || splits(after, head)) head--;
  if (splits(before, before.length - tail) || splits(after, after.length - tail)) tail--;
  const from = head;
  const to = before.length - tail;
  const shift = after.length - before.length;
  const moved: Span[] = [];
  for (const [start, end] of spans) {
    if (end <= from) moved.push([start, end]);
    else if (start >= to) moved.push([start + shift, end + shift]);
    else moved.push(...(start < from ? [[start, from] as Span] : []), ...(end > to ? [[to + shift, end + shift] as Span] : []));
  }
  const put = after.slice(from, from + (to - from) + shift);
  if (put.length > 0) {
    if (pasted && pasted.text === put) {
      for (const [start, end] of within(pasted.bold, 0, put.length)) moved.push([from + start, from + end]);
    } else {
      const takes = to > from ? isBold(spans, from) : isBold(spans, Math.max(0, from - 1));
      if (takes) moved.push([from, from + put.length]);
    }
  }
  return tidySpans(after, moved);
}

/** The text as its runs follow one another: a bold one, then what stands between it and the next, as each was written. */
export function runsOf(text: string, spans: readonly Span[]): BoldRun[] {
  const runs: BoldRun[] = [];
  let at = 0;
  for (const [start, end] of tidySpans(text, spans)) {
    if (at < start) runs.push({ text: text.slice(at, start), bold: false });
    runs.push({ text: text.slice(start, end), bold: true });
    at = end;
  }
  if (at < text.length || runs.length === 0) runs.push({ text: text.slice(at), bold: false });
  return runs;
}

/** What an input method is still making of its keystrokes, and what it stands in place of: a run of the text, empty where it stands at a caret. */
export interface Mark {
  text: string;
  from: number;
  to: number;
}

/** A text as it is read while an input method is at work on it: the words, where they are bold, and the run that is still being made. */
export interface Shown {
  text: string;
  bold: Span[];
  marked: Span | null;
}

/** Whether `text` already holds what is being composed, where it stands. A browser reports an input method's text as typed while it is still being made; macOS holds it back, and reports it once, when it is committed. */
export function holdsMark(text: string, mark: Mark): boolean {
  return mark.text !== "" && text.slice(mark.from, mark.from + mark.text.length) === mark.text;
}

/** The text as it is read while an input method is at work on it: as it is where it already holds what is being composed, and with it set in place of what it stood for where it does not. */
export function withMark(text: string, bold: readonly Span[], mark: Mark | null): Shown {
  if (mark === null || mark.text === "") return { text, bold: tidySpans(text, bold), marked: null };
  if (holdsMark(text, mark)) return { text, bold: tidySpans(text, bold), marked: [mark.from, mark.from + mark.text.length] };
  const from = Math.max(0, Math.min(mark.from, text.length));
  const to = Math.max(from, Math.min(mark.to, text.length));
  const shown = text.slice(0, from) + mark.text + text.slice(to);
  return { text: shown, bold: spansAfterEdit(text, bold, shown), marked: [from, from + mark.text.length] };
}

/** A selection as an input told of it, and when, in the performance clock's milliseconds. */
export interface Told {
  from: number;
  to: number;
  at: number;
}

/**
 * How long before a composition the caret may have been moved by it. macOS tells of the selection its marked text moved
 * and of the composition together, a fifth of a millisecond apart; what a user did was told tens of milliseconds
 * earlier at the least.
 */
const TOGETHER_MS = 10;

/**
 * Where a composition stands when it begins with `made` characters, from the selection as the input last told of it
 * (`selected`) and the one before that (`before`), at `now`, as the composition is told. macOS sets what it composes as
 * marked text and moves the caret on to the end of that, and tells of that selection and of the composition together; a
 * browser, and the headless engine, tell of the composition with the selection as the user left it, long after it was
 * told. A caret told together with the composition, which has just moved on from where the selection before it began by
 * as many characters as are being composed, was moved by the composition: it stands where that selection was, in place
 * of what it held.
 */
export function whereCompositionStands(selected: Told, before: Told | null, made: number, length: number, now: number): { from: number; to: number } {
  const moved = before !== null && made > 0 && now - selected.at < TOGETHER_MS && selected.from === selected.to && selected.from === before.from + made;
  const was = moved && before ? before : selected;
  return { from: Math.max(0, Math.min(was.from, length)), to: Math.max(0, Math.min(was.to, length)) };
}

/** A piece of a text that is wholly one weight, and wholly marked by an input method or not at all. */
export interface Piece {
  text: string;
  bold: boolean;
  marked: boolean;
}

/** The text cut where its weight changes and where an input method's mark begins and ends. */
export function piecesOf(text: string, bold: readonly Span[], marked: Span | null): Piece[] {
  const cuts = new Set([0, text.length]);
  for (const [start, end] of bold) {
    cuts.add(start);
    cuts.add(end);
  }
  if (marked) {
    cuts.add(marked[0]);
    cuts.add(marked[1]);
  }
  const edges = [...cuts].sort((a, b) => a - b);
  const pieces: Piece[] = [];
  for (let n = 1; n < edges.length; n++) {
    const [from, to] = [edges[n - 1], edges[n]];
    if (from < 0 || from === to) continue;
    pieces.push({ text: text.slice(from, to), bold: isBold(bold, from), marked: marked !== null && from >= marked[0] && to <= marked[1] });
  }
  return pieces;
}

/** A character of a text that Markdown would read as a mark of its own, written so that it is read as the character. */
const escaped = (text: string) => text.replace(/[\\*]/g, "\\$&");

/** The text as Markdown writes it: what is bold stands between two asterisks, and an asterisk of the text's own is kept from standing for one. */
export function asMarkdown(text: string, spans: readonly Span[]): string {
  return runsOf(text, spans)
    .map((run) => {
      if (!run.bold) return escaped(run.text);
      // Markdown reads no bold in a run that begins or ends in space: the space stands outside the asterisks.
      const lead = run.text.length - run.text.trimStart().length;
      const tail = run.text.length - run.text.trimEnd().length;
      if (lead + tail >= run.text.length) return escaped(run.text);
      return run.text.slice(0, lead) + "**" + escaped(run.text.slice(lead, run.text.length - tail)) + "**" + run.text.slice(run.text.length - tail);
    })
    .join("");
}

/**
 * The text as Markdown's bold is read out of it: `**` opens a bold run and
 * closes it, a backslash keeps an asterisk from standing for one, and an
 * asterisk that closes nothing is a character of the text.
 */
export function fromMarkdown(source: string): MarkedText {
  let text = "";
  const bold: Span[] = [];
  let opened = -1;
  for (let at = 0; at < source.length; ) {
    if (source[at] === "\\" && (source[at + 1] === "*" || source[at + 1] === "\\")) {
      text += source[at + 1];
      at += 2;
    } else if (source[at] === "*" && source[at + 1] === "*") {
      if (opened === -1) opened = text.length;
      else {
        bold.push([opened, text.length]);
        opened = -1;
      }
      at += 2;
    } else {
      text += source[at];
      at++;
    }
  }
  // An opening that nothing closed is two characters of the text.
  if (opened !== -1) text = text.slice(0, opened) + "**" + text.slice(opened);
  return { text, bold };
}
