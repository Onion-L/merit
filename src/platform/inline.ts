import { safeLink } from "../domain/rich";
import type { RichBlock, RichRun } from "../domain/rich";

interface Made {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: string;
}

const alike = (a: Made, b: Made): boolean => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.underline === !!b.underline && a.link === b.link;

const linkOf = (address: string, inBrackets = false): string | undefined => safeLink(inBrackets ? address.replace(/\\([!-/:-@[-`{-~])/g, "$1") : address);

const addressed = (href: string): string => (/[()<>]/.test(href) ? `<${href.replace(/[\\<>]/g, "\\$&")}>` : href);

const escaped = (text: string): string => text.replace(/[\\*[\]]|<(?=u>|\/u>|[a-z][\w+.-]*:)/gi, "\\$&");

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

const marked = (run: RichRun): string => escaped(run.text).split("\n").map((stretch) => inMarks(run, stretch)).join("\n");

const STRUCTURE = /^(?:[#>+-](?:\s|$)|\d+[.)]\s|[=-]+\s*$)/;

const unstructured = (line: string): string => {
  const room = /^ */.exec(line)?.[0].length ?? 0;
  const body = line.slice(room);
  const kept = /^\d+[.)]\s/.test(body) ? body.replace(/^(\d+)([.)])/, "$1\\$2") : STRUCTURE.test(body) ? `\\${body}` : body;
  return line.slice(0, room) + kept;
};

export function blockAsMarkdown(block: RichBlock, indent = ""): string {
  const lines = block.runs.map(marked).join("").split("\n");
  while (lines.length > 1 && lines.at(-1)!.trim() === "") lines.pop();
  return lines.map(unstructured).join(`\\\n${indent}`);
}

type Mark = "bold" | "italic" | "underline";

type Token = { text: string } | { open: Mark; raw: string } | { close: Mark } | { link: string; words: string };

const read = (source: string): Token[] => {
  const tokens: Token[] = [];
  let text = "";
  const words = () => {
    if (text !== "") tokens.push({ text });
    text = "";
  };
  const opening: Record<Mark, number[]> = { bold: [], italic: [], underline: [] };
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
      if (opening.underline.length > 0) toggle("underline", "");
      else text += "</u>";
      at += 4;
    } else if (char === "[" || /^<[a-z][\w+.-]*:/i.test(rest)) {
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
  const unclosed = new Set(Object.values(opening).flat());
  return tokens.map((token, index) => (unclosed.has(index) ? { text: "raw" in token ? token.raw : "" } : token));
};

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
      for (const run of markdownRuns(token.words, token.link)) add(run.text, { ...made, ...(run.bold ? { bold: true } : {}), ...(run.italic ? { italic: true } : {}), ...(run.underline ? { underline: true } : {}), link: token.link });
    } else {
      const last = runs.at(-1);
      const lead = last && !made.bold && !made.italic && !made.underline && !made.link && !link ? /^(?:[ \t]*\n)+[ \t]*/.exec(token.text)?.[0] : undefined;
      if (last && lead) last.text += lead;
      add(token.text.slice(lead?.length ?? 0), { ...made, ...(link ? { link } : {}) });
    }
  }
  return runs;
}
