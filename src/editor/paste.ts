// What a paste brings into a field that shows bold. A browser or an office
// suite gives HTML with the bold in it, a Markdown editor gives `**`, and
// either way the field takes the words and where they are bold — never the marks.
import { fromMarkdown, tidySpans } from "../domain/bold";
import type { MarkedText } from "../domain/bold";
import type { Span } from "../domain/resume";

/** Tags whose text begins a line of its own: a list item, a row or a cell, a term. */
const LINE = /^(?:br|dd|dt|li|td|th|tr)$/;
/** Tags whose text begins a paragraph of its own, with an empty line before it: a paragraph, a list, a heading, a division of the page. */
const PARAGRAPH =
  /^(?:address|article|aside|blockquote|caption|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|tbody|tfoot|thead|ul)$/;
/** Tags whose content is not the text of the page. */
const LEFT_OUT = /^(?:head|noscript|script|style|svg|title)$/;
/** Tags that close themselves: nothing is left open after them. */
const ALONE = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
/** Whether a tag's own style makes its text bold: by name or by a number, as a word processor or a browser writes it. */
const WEIGHS_BOLD = /font-weight\s*:\s*(?:bold|bolder|[6-9]\d\d)/i;
const NAMED: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"' };

/** The character a number stands for; none for what is not one. */
function character(code: number): string {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
}

/** The characters a text stands for in HTML: `&amp;`, `&#652f;`, `&#x652f;` and the like. What is not one of them is left as it stands. */
function entities(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|apos|gt|lt|nbsp|quot));/gi, (whole, decimal: string, hex: string, named: string) =>
    decimal ? character(Number(decimal)) : hex ? character(parseInt(hex, 16)) : (NAMED[named.toLowerCase()] ?? whole),
  );
}

/** Reads a text out of HTML, with where it is bold. It asks for no more of HTML than what a copy gives: tags, entities, and a style that says bold. */
function readHtml(html: string): MarkedText {
  let text = "";
  const bold: Span[] = [];
  const open: string[] = [];
  const thick: boolean[] = [];
  /** The room a block asked for before the words that follow it: a line (1), or an empty line between paragraphs (2). A block inside a block asks for no more than the outer one. */
  let room = 0;
  /** Adds words, after the room a block asked for, and bold while a tag left open makes them so. */
  const add = (words: string) => {
    for (let n = 0; n < room && text !== ""; n++) text += "\n";
    room = 0;
    if (thick.some(Boolean)) bold.push([text.length, text.length + words.length]);
    text += words;
  };
  for (let at = 0; at < html.length; ) {
    const tag = html.indexOf("<", at);
    // Space in the source, as a browser reads it: one space, and none where a block, or the start of the text, stands before it.
    let words = entities(html.slice(at, tag === -1 ? html.length : tag)).replace(/\s+/g, " ");
    const edge = text === "" || room > 0;
    words = words.trim() === "" && edge ? "" : edge ? words.replace(/^ /, "") : words;
    if (words !== "") add(words);
    if (tag === -1) break;
    const end = html.indexOf(">", tag);
    if (end === -1) break;
    const source = html.slice(tag + 1, end);
    at = end + 1;
    if (source.startsWith("!--")) {
      const last = html.indexOf("-->", at);
      at = last === -1 ? html.length : last + 3;
      continue;
    }
    const name = source.match(/^\/?\s*([a-z][a-z0-9-]*)/i)?.[1].toLowerCase() ?? "";
    if (source.startsWith("/")) {
      // A tag left open is closed where its last opening was; what was opened since is closed with it.
      const last = open.lastIndexOf(name);
      if (last !== -1) {
        open.splice(last);
        thick.splice(last);
      }
      if (LINE.test(name)) room = Math.max(room, 1);
      else if (PARAGRAPH.test(name)) room = Math.max(room, 2);
      continue;
    }
    if (name === "br") {
      room = Math.max(room, 1);
      continue;
    }
    if (LEFT_OUT.test(name)) {
      const last = html.toLowerCase().indexOf(`</${name}`, at);
      at = last === -1 ? html.length : last;
      continue;
    }
    if (LINE.test(name)) room = Math.max(room, 1);
    else if (PARAGRAPH.test(name)) room = Math.max(room, 2);
    if (ALONE.test(name) || source.endsWith("/")) continue;
    open.push(name);
    thick.push(name === "b" || name === "strong" || WEIGHS_BOLD.test(source));
  }
  // What a paste ends on is its last word, not the space a block left after it.
  return { text: text.replace(/\s+$/, ""), bold };
}

/**
 * What a paste puts into a field: the words, and where they are bold. Rich
 * text that says where it is bold is taken as it is; anything else is read
 * for Markdown's `**` — the plain text of the same paste, as any field takes
 * it. `null` when there is nothing to put in.
 */
export function readPaste(paste: { text: string; html: string }): MarkedText | null {
  const rich = paste.html ? readHtml(paste.html) : null;
  const read = rich && rich.bold.length > 0 ? rich : fromMarkdown(paste.text);
  return read.text === "" ? null : { text: read.text, bold: tidySpans(read.text, read.bold) };
}
