// The inline marks of Markdown as a rich text's words are made: bold between
// `**`, italic between `*`, underline inside `<u>`, a link as `[words](address)`,
// a break as a backslash at a line's end. Written here so that what comes back
// is what went in: a character of the text that Markdown would read as one of
// its marks is written after a backslash, and read back as the character.
import { safeLink } from "../domain/rich";
import type { RichBlock, RichRun } from "../domain/rich";

/** The marks one stretch of words is made with, as the reader keeps them while it reads. */
interface Made {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: string;
}

const alike = (a: Made, b: Made): boolean => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.underline === !!b.underline && a.link === b.link;

/**
 * An address as a link is kept, in the three forms Markdown writes one:
 * `[words](address)`, `[words](<address>)` and `<address>`. In an address of
 * its own inside the destination's brackets a character written after a
 * backslash is the character. None for what the app would not open.
 */
const linkOf = (address: string, inBrackets = false): string | undefined => safeLink(inBrackets ? address.replace(/\\([!-/:-@[-`{-~])/g, "$1") : address);

/**
 * A link's address as Markdown writes one: as it is, or, where it has a
 * bracket of its own — a paren, which would end the address early — inside
 * `<` and `>`, its backslash and its brackets written after a backslash.
 */
const addressed = (href: string): string => (/[()<>]/.test(href) ? `<${href.replace(/[\\<>]/g, "\\$&")}>` : href);

/**
 * A character Markdown would read as a mark of its own, written so that it is
 * read as the character: a backslash, an asterisk, a bracket, and the bracket
 * that opens an underline or an address of its own.
 */
const escaped = (text: string): string => text.replace(/[\\*[\]]|<(?=u>|\/u>|[a-z][\w+.-]*:)/gi, "\\$&");

/**
 * One stretch of a run's words inside the marks Markdown writes them in.
 * Space stays outside the marks, as Markdown reads no mark that opens or
 * closes in space.
 */
const inMarks = (run: RichRun, text: string): string => {
  const lead = text.length - text.trimStart().length;
  const tail = text.length - text.trimEnd().length;
  const room = text.slice(lead, text.length - tail);
  if (room === "") return text;
  let inner = room;
  if (run.link) inner = `[${inner}](${addressed(run.link)})`;
  if (run.bold && run.italic) inner = `***${inner}***`;
  else if (run.bold) inner = `**${inner}**`;
  else if (run.italic) inner = `*${inner}*`;
  if (run.underline) inner = `<u>${inner}</u>`;
  return text.slice(0, lead) + inner + text.slice(text.length - tail);
};

/**
 * The words of one run inside the marks Markdown writes them in, a stretch
 * between two breaks at a time: a mark is made and closed on one line, as
 * Markdown reads none that closes in the space a line ends in.
 */
const marked = (run: RichRun): string => escaped(run.text).split("\n").map((stretch) => inMarks(run, stretch)).join("\n");

/** A line Markdown would read as a block of its own: a heading, a quote, a list item, or the line a heading is underlined by. */
const STRUCTURE = /^(?:[#>+-](?:\s|$)|\d+[.)]\s|[=-]+\s*$)/;

/**
 * A line that would be a block of its own with the mark that makes it one
 * written after a backslash, found past the line's own spaces. A number that
 * makes a list item of its line keeps its number: it is the point after it
 * that is written after a backslash.
 */
const unstructured = (line: string): string => {
  const room = /^ */.exec(line)?.[0].length ?? 0;
  const body = line.slice(room);
  const kept = /^\d+[.)]\s/.test(body) ? body.replace(/^(\d+)([.)])/, "$1\\$2") : STRUCTURE.test(body) ? `\\${body}` : body;
  return line.slice(0, room) + kept;
};

/**
 * A block as the Markdown that reads back as the same block: in the marks of
 * its words, and with a first character that would make a heading, a quote
 * or a list item of the line written after a backslash, on a line a break of
 * the block's own starts as on the first. A break is written as Markdown
 * writes one, a backslash at the line's end, and the line under it stands
 * `indent` in, where a list item's words begin. A break with nothing after it
 * is not written: there is no line left to say it on.
 */
export function blockAsMarkdown(block: RichBlock, indent = ""): string {
  const lines = block.runs.map(marked).join("").split("\n");
  while (lines.length > 1 && lines.at(-1)!.trim() === "") lines.pop();
  return lines.map(unstructured).join(`\\\n${indent}`);
}

type Mark = "bold" | "italic" | "underline";

/** What the reader meets in a line: words, a mark opening, a mark closing, or a link, whose words it reads for marks of their own. */
type Token = { text: string } | { open: Mark; raw: string } | { close: Mark } | { link: string; words: string };

/** Reads a line as what it meets, with every mark that nothing closed given back as the characters it is made of. */
const read = (source: string): Token[] => {
  const tokens: Token[] = [];
  let text = "";
  const words = () => {
    if (text !== "") tokens.push({ text });
    text = "";
  };
  /** The tokens that opened each mark and are not closed yet. */
  const opening: Record<Mark, number[]> = { bold: [], italic: [], underline: [] };
  /** A mark is closed where it is made and opened where it is not; `raw` is what is given back should nothing close it. */
  const toggle = (mark: Mark, raw: string) => {
    words();
    if (opening[mark].length > 0) {
      opening[mark].pop();
      tokens.push({ close: mark });
    } else {
      opening[mark].push(tokens.length);
      tokens.push({ open: mark, raw });
    }
  };
  for (let at = 0; at < source.length; ) {
    const char = source[at];
    const rest = source.slice(at);
    if (char === "\\" && /^\\[!-/:-@[-`{-~]/.test(rest)) {
      text += source[at + 1];
      at += 2;
    } else if (rest.startsWith("***")) {
      toggle("bold", "***");
      toggle("italic", "");
      at += 3;
    } else if (rest.startsWith("**")) {
      toggle("bold", "**");
      at += 2;
    } else if (char === "*") {
      toggle("italic", "*");
      at += 1;
    } else if (/^<u>/i.test(rest)) {
      toggle("underline", "<u>");
      at += 3;
    } else if (/^<\/u>/i.test(rest)) {
      // What closes nothing is a character of the text.
      if (opening.underline.length > 0) toggle("underline", "");
      else text += "</u>";
      at += 4;
    } else if (char === "[" || /^<[a-z][\w+.-]*:/i.test(rest)) {
      // A link: `[words](address)`, `[words](<address>)`, or an address in brackets of its own, whose words are the address.
      const inline = /^\[((?:\\.|[^\\\]])*)\]\((?:<((?:\\.|[^\\<>\s])*)>|([^()\s]*))\)/.exec(rest);
      const bare = /^<([a-z][\w+.-]*:[^<>\s]*)>/i.exec(rest);
      const link = inline ? linkOf(inline[2] ?? inline[3] ?? "", inline[2] !== undefined) : bare ? linkOf(bare[1]) : undefined;
      if (link === undefined) {
        text += char;
        at += 1;
        continue;
      }
      words();
      tokens.push({ link, words: inline ? inline[1] : bare![1] });
      at += inline ? inline[0].length : bare![0].length;
    } else {
      text += char;
      at += 1;
    }
  }
  words();
  // A mark that nothing closed is no mark: from where it opened it is made of nothing, and its characters are the text's own.
  const unclosed = new Set(Object.values(opening).flat());
  return tokens.map((token, index) => (unclosed.has(index) ? { text: "raw" in token ? token.raw : "" } : token));
};

/** The words of a line of Markdown as runs, made as its marks say. `link` is made of all of them, as a link's words are read within it. */
export function markdownRuns(source: string, link?: string): RichRun[] {
  const runs: RichRun[] = [];
  let made: Made = {};
  const add = (text: string, as: Made) => {
    if (text === "") return;
    const last = runs.at(-1);
    if (last && alike(last, as)) last.text += text;
    else runs.push({ text, ...(as.bold ? { bold: true } : {}), ...(as.italic ? { italic: true } : {}), ...(as.underline ? { underline: true } : {}), ...(as.link ? { link: as.link } : {}) });
  };
  for (const token of read(source)) {
    if ("open" in token) made = { ...made, [token.open]: true };
    else if ("close" in token) {
      const next = { ...made };
      delete next[token.close];
      made = next;
    } else if ("link" in token) {
      // The words of a link are read within the link; what is made around it is made of them too.
      for (const run of markdownRuns(token.words, token.link)) add(run.text, { ...made, ...(run.bold ? { bold: true } : {}), ...(run.italic ? { italic: true } : {}), ...(run.underline ? { underline: true } : {}), link: token.link });
    } else {
      // A break is written outside the marks that part a run of the words, and so is the space beside it, so both come back at the start of the words
      // after the break, made of nothing. Where words come before, they are made as those are, and stand in their run: as they stood in the run
      // they were written from.
      const last = runs.at(-1);
      const lead = last && !made.bold && !made.italic && !made.underline && !made.link && !link ? /^(?:[ \t]*\n)+[ \t]*/.exec(token.text)?.[0] : undefined;
      if (last && lead) last.text += lead;
      add(token.text.slice(lead?.length ?? 0), { ...made, ...(link ? { link } : {}) });
    }
  }
  return runs;
}
