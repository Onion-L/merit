// What other tools write a resume in: a Word file and a text PDF, read into
// the Markdown the importer understands. Only the content is taken, as the
// requirements say: not the fonts, the layout or the pages. The portrait is
// content too: the picture a file shows of the person is found here, as a
// `Picture` for `portrait.ts` to keep.
import { inflateRawSync, inflateSync } from "zlib";
import { DataError } from "../domain/backup";
import { isUrl, sectionOrderOf } from "../domain/resume";
import type { Resume } from "../domain/resume";
import { periodIn, sectionOfHeading } from "./markdown";
import { unfilter } from "./png";
import type { Pixels } from "./png";

/**
 * The most a compressed stream is allowed to open out to. What a resume needs
 * is a fraction of it; a stream that opens out further is a picture the
 * reader has no use for, or a file made to exhaust the app's memory.
 */
const OPENED_LIMIT = 32 * 1024 * 1024;

/** The bytes of a file as text, one character a byte: for reading the structure of a ZIP or a PDF, which is written in ASCII. */
function latin1(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return text;
}

const view = (buffer: Uint8Array): Uint8Array => new Uint8Array(buffer);

/** Reads a ZIP archive: every entry's path and its bytes. */
export function readZip(bytes: Uint8Array): Map<string, Uint8Array> {
  const text = latin1(bytes);
  // The directory sits at the end of the file, found by its signature.
  const end = text.lastIndexOf("PK\u0005\u0006");
  if (end < 0 || end + 22 > bytes.length) throw new DataError("corrupt", "not a ZIP file");
  const u16 = (at: number) => bytes[at] | (bytes[at + 1] << 8);
  const u32 = (at: number) => (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
  const count = u16(end + 10);
  let at = u32(end + 16);
  const entries = new Map<string, Uint8Array>();
  for (let n = 0; n < count && text.slice(at, at + 4) === "PK\u0001\u0002"; n++) {
    const method = u16(at + 10);
    const size = u32(at + 20);
    const nameLength = u16(at + 28);
    const extraLength = u16(at + 30);
    const commentLength = u16(at + 32);
    const local = u32(at + 42);
    // A name is UTF-8 where the entry says so (its eleventh flag), as the app's own archives write it; else a byte a character.
    const nameBytes = bytes.subarray(at + 46, at + 46 + nameLength);
    const name = u16(at + 8) & 0x800 ? new TextDecoder().decode(nameBytes) : latin1(nameBytes);
    at += 46 + nameLength + extraLength + commentLength;
    if (text.slice(local, local + 4) !== "PK\u0003\u0004") continue;
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    const data = bytes.subarray(start, start + size);
    if (method === 0) entries.set(name, data);
    else if (method === 8) entries.set(name, view(inflateRawSync(data, { maxOutputLength: OPENED_LIMIT })));
  }
  if (entries.size === 0) throw new DataError("docx", "no entries");
  return entries;
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ensp: " ", emsp: " ", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };

/** The text of XML content: marks taken out, entities read back. */
function unescapeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : whole;
    }
    return entities[name.toLowerCase()] ?? whole;
  });
}

/** What a paragraph of a Word document says, and what it is. */
interface Paragraph {
  text: string;
  /** `title`, a number for a heading's level, `list`, or `body`. */
  kind: "title" | "heading" | "list" | "body";
  level: number;
  bold: boolean;
  /** The numbering a list's item is written under, as the document's numbering says: `decimal`, `bullet`, `lowerLetter`, `none`… */
  numbering?: string;
}

/**
 * A Word document's numbering: for each list it numbers (`w:numId`) and each of its levels (`w:ilvl`), the format its items are
 * written in. A list's number names an abstract list, and that list's levels name the formats: `bullet`, `decimal`, `lowerLetter`…
 * Anything a file does not say is left out, and an item of a list nothing names is a bullet.
 */
function docxNumbering(xml: string): Map<string, string> {
  const formats = new Map<string, string>();
  for (const abstract of xml.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="([^"]+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)) {
    for (const level of abstract[2].matchAll(/<w:lvl\b[^>]*w:ilvl="([^"]+)"[^>]*>([\s\S]*?)<\/w:lvl>/g)) {
      const format = /<w:numFmt\s+w:val="([^"]+)"/.exec(level[2])?.[1];
      if (format) formats.set(`${abstract[1]}:${level[1]}`, format);
    }
  }
  const numbering = new Map<string, string>();
  for (const num of xml.matchAll(/<w:num\b[^>]*w:numId="([^"]+)"[^>]*>([\s\S]*?)<\/w:num>/g)) {
    const abstract = /<w:abstractNumId\s+w:val="([^"]+)"/.exec(num[2])?.[1];
    if (!abstract) continue;
    for (const [at, format] of formats) {
      if (at.split(":")[0] === abstract) numbering.set(`${num[1]}:${at.split(":")[1]}`, format);
    }
  }
  return numbering;
}

/** Whether the item of a list is written under a number: every format the document names but the bullet's, and none's. */
const numbered = (format: string | undefined): boolean => format !== undefined && format !== "bullet" && format !== "none";

/** The paragraphs of a Word document, in order. */
function docxParagraphs(xml: string, numbering: Map<string, string> = new Map()): Paragraph[] {
  const out: Paragraph[] = [];
  const block = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>|<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g;
  for (const match of xml.matchAll(block)) {
    if (match[2] !== undefined) {
      // A table row: a line, its cells apart.
      const cells = [...match[2].matchAll(/<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g)].map((cell) => runs(cell[1]).join("").trim());
      const text = cells.filter(Boolean).join(" · ");
      if (text) out.push({ text: unescapeXml(text), kind: "body", level: 0, bold: false });
      continue;
    }
    const body = match[1];
    const style = /<w:pStyle\s+w:val="([^"]+)"/.exec(body)?.[1] ?? "";
    const heading = /^(?:Heading|heading)([1-6])$|^(?:Title|Subtitle)$/.exec(style);
    const list = /<w:numPr\b/.test(body);
    // The list an item belongs to, and the level of it: what the document's numbering says the item is written under.
    const listNumber = list ? /<w:numPr\b[\s\S]*?<w:numId\s+w:val="([^"]+)"/.exec(body)?.[1] : undefined;
    const listLevel = list ? /<w:numPr\b[\s\S]*?<w:ilvl\s+w:val="([^"]+)"/.exec(body)?.[1] ?? "0" : "0";
    const text = runs(body).join("");
    if (!text.trim()) continue;
    const bold = /^(?:Title|Subtitle|Heading)$/.test(style) || /<w:rPr>(?:(?!<\/w:rPr>).)*<w:b\/>/.test(body);
    out.push({
      text: unescapeXml(text),
      kind: heading && /^(?:Title)$/.test(style) ? "title" : heading ? "heading" : list ? "list" : "body",
      level: heading ? Number(heading[1] ?? 1) : 0,
      bold,
      ...(listNumber !== undefined ? { numbering: numbering.get(`${listNumber}:${listLevel}`) ?? numbering.get(`${listNumber}:0`) ?? "bullet" } : {}),
    });
  }
  return out;
}

/** The text a paragraph's runs carry, with tabs and line breaks as spaces. */
function runs(body: string): string[] {
  const out: string[] = [];
  for (const match of body.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)) out.push(match[1] === undefined ? " " : match[1].replace(/[\t\r\n]/g, " "));
  return out;
}

/** A Word document as Markdown: its title, its headings, its lists as bullets. */
export function docxToMarkdown(bytes: Uint8Array): string {
  let entries: Map<string, Uint8Array>;
  try {
    entries = readZip(bytes);
  } catch (error) {
    throw error instanceof DataError ? error : new DataError("docx");
  }
  const entry = entries.get("word/document.xml");
  if (!entry) throw new DataError("docx", "no document.xml");
  const xml = new TextDecoder().decode(entry);
  const numbering = entries.get("word/numbering.xml");
  const paragraphs = docxParagraphs(xml, numbering ? docxNumbering(new TextDecoder().decode(numbering)) : new Map());
  if (paragraphs.length === 0) throw new DataError("corrupt", "empty document");
  const lines: string[] = [];
  let titled = false;
  // The largest type of the document is its name, when it is not a heading of its own.
  for (const paragraph of paragraphs) {
    if (paragraph.kind === "title" || (!titled && lines.length === 0 && paragraph.kind === "body" && !paragraph.bold)) {
      lines.push(`# ${paragraph.text.trim()}`);
      titled = true;
    } else if (paragraph.kind === "heading") lines.push(`${"#".repeat(Math.min(6, paragraph.level + 1))} ${paragraph.text.trim()}`);
    else if (paragraph.kind === "list") lines.push(`${numbered(paragraph.numbering) ? "1." : "-"} ${paragraph.text.trim()}`);
    else if (paragraph.bold && paragraph.text.trim().length <= 60 && lines.length > 0 && !lines[lines.length - 1].startsWith("### ")) lines.push(`### ${paragraph.text.trim()}`);
    else lines.push(paragraph.text.trim());
  }
  return `${lines.join("\n")}\n`;
}

/** The objects written inside a compressed object stream (`/Type /ObjStm`): how a PDF 1.5 or later packs most of them. */
function objectStreams(objects: Map<number, { dict: string; data: Uint8Array }>): void {
  for (const object of [...objects.values()]) {
    if (!/\/Type\s*\/ObjStm\b/.test(object.dict)) continue;
    const count = Number(/\/N\s+(\d+)/.exec(object.dict)?.[1] ?? 0);
    const first = Number(/\/First\s+(\d+)/.exec(object.dict)?.[1] ?? 0);
    if (!count || !first || object.data.length === 0) continue;
    const text = latin1(object.data);
    const header = text.slice(0, first).trim().split(/\s+/).map(Number);
    for (let at = 0; at < count; at++) {
      const number = header[at * 2];
      const offset = header[at * 2 + 1];
      if (!Number.isFinite(number) || !Number.isFinite(offset)) continue;
      const start = first + offset;
      const end = at + 1 < count ? first + header[(at + 1) * 2 + 1] : text.length;
      if (start >= end || objects.has(number)) continue;
      objects.set(number, { dict: dictionary(text.slice(start, end)), data: new Uint8Array() });
    }
  }
}

/** A PDF object's dictionary, as the text between `<<` and `>>`, and what it refers to by name. */
function dictionary(object: string): string {
  const at = object.indexOf("<<");
  return at < 0 ? "" : object.slice(at, object.lastIndexOf(">>") + 2);
}

/** The number of the object a dictionary's entry refers to: `/Key 12 0 R`. */
const reference = (dict: string, key: string): number | null => {
  const found = new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(dict);
  return found ? Number(found[1]) : null;
};

/** The object a reference names, where a list of them is written: `12 0 R` is the twelfth. */
const firstNumber = (text: string): number => Number(/\d+/.exec(text)?.[0] ?? NaN);

/** The dictionary a dictionary's `key` holds inside it: from `/Key <<` to the `>>` that closes that one, nested dictionaries and all. */
function dictionaryIn(dict: string, key: string): string {
  const open = new RegExp(`/${key}\\s*<<`).exec(dict);
  if (!open) return "";
  let depth = 1;
  let at = open.index + open[0].length;
  for (; at < dict.length - 1 && depth > 0; at++) {
    if (dict.startsWith("<<", at)) {
      depth += 1;
      at += 1;
    } else if (dict.startsWith(">>", at)) depth -= 1;
  }
  return depth === 0 ? dict.slice(open.index + open[0].length, at - 2) : "";
}

/** The objects of a PDF by the number of their object: its dictionary, and the bytes of its stream, inflated where it is compressed. */
function pdfObjects(bytes: Uint8Array): Map<number, { dict: string; data: Uint8Array }> {
  const text = latin1(bytes);
  if (!text.startsWith("%PDF-")) throw new DataError("corrupt", "not a PDF");
  const objects = new Map<number, { dict: string; data: Uint8Array }>();
  for (const match of text.matchAll(/(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g)) {
    const body = match[2];
    const bodyAt = match.index + match[0].length - body.length - "endobj".length;
    const stream = /\bstream\r?\n/.exec(body);
    if (!stream) {
      objects.set(Number(match[1]), { dict: dictionary(body), data: new Uint8Array() });
      continue;
    }
    const start = bodyAt + stream.index + stream[0].length;
    const dict = dictionary(body.slice(0, stream.index));
    const declared = /\/Length\s+(\d+)/.exec(dict);
    // The length the dictionary gives is the stream's; where it is wrong, the stream runs to its end mark.
    const end = body.lastIndexOf("endstream");
    const data = declared ? bytes.subarray(start, start + Number(declared[1])) : bytes.subarray(start, bodyAt + end);
    let content = data;
    // A picture stays as it was written until the portrait asks for it: a page's images are more bytes than its text, and most are never looked at.
    if (/\/FlateDecode/.test(dict) && !/\/Subtype\s*\/Image\b/.test(dict) && !/\/ASCII85Decode|\/LZWDecode|\/DCTDecode|\/JPXDecode|\/CCITTFaxDecode|\/JBIG2Decode/.test(dict)) {
      try {
        content = view(inflateSync(data, { maxOutputLength: OPENED_LIMIT }));
      } catch {
        // A stream a line break or two follows: what the length did not count.
        let trimmed = data;
        while (trimmed.length > 0 && (trimmed[trimmed.length - 1] === 10 || trimmed[trimmed.length - 1] === 13)) trimmed = trimmed.subarray(0, trimmed.length - 1);
        try {
          content = view(inflateSync(trimmed, { maxOutputLength: OPENED_LIMIT }));
        } catch {
          continue;
        }
      }
    }
    objects.set(Number(match[1]), { dict, data: content });
  }
  objectStreams(objects);
  return objects;
}

/** What a dictionary's `key` holds between its brackets, nested brackets and all: the widths of a font, the keys of an image. */
function bracketed(dict: string, key: string): string {
  const open = new RegExp(`/${key}\\s*\\[`).exec(dict);
  if (!open) return "";
  let depth = 1;
  let quoted = false;
  let at = open.index + open[0].length;
  for (; at < dict.length && depth > 0; at++) {
    const char = dict[at];
    // A bracket inside a string is none of the array's.
    if (quoted) {
      if (char === ")" && dict[at - 1] !== "\\") quoted = false;
    } else if (char === "(") quoted = true;
    else if (char === "[") depth += 1;
    else if (char === "]") depth -= 1;
  }
  return depth === 0 ? dict.slice(open.index + open[0].length, at - 1) : "";
}

/** A composite font's widths as its `/W` writes them — `code [w …]`, `code w` or `first last w` — by code, each a thousandth of an em. */
function cidWidths(text: string, into: Map<number, number>): void {
  const tokens = text.match(/\[|\]|[-+]?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  const number = (token: string | undefined) => (token !== undefined && /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(token) ? Number(token) : null);
  for (let at = 0; at < tokens.length; ) {
    const first = number(tokens[at]);
    if (first === null) {
      at += 1;
    } else if (tokens[at + 1] === "[") {
      at += 2;
      for (let code = first; at < tokens.length && tokens[at] !== "]"; at += 1) {
        const width = number(tokens[at]);
        if (width !== null && code - first < 65536) into.set(code, width);
        if (width !== null) code += 1;
      }
      at += 1;
    } else {
      const second = number(tokens[at + 1]);
      const width = number(tokens[at + 2]);
      if (second === null) at += 2;
      else if (width === null) {
        into.set(first, second);
        at += 2;
      } else {
        for (let code = first; code <= second && code - first < 65536; code += 1) into.set(code, width);
        at += 3;
      }
    }
  }
}

/**
 * How wide a character is where its font says nothing, in thousandths of an em: what its kind measures in most
 * faces. Only the end of a run is placed by it — every run starts where the stream puts it — so it has to be
 * close for one character, not right for a line.
 */
function usual(char: string): number {
  if (char === "") return 500;
  const code = char.charCodeAt(0);
  const ideograph = (code >= 0x2e80 && code <= 0x9fff) || (code >= 0xac00 && code <= 0xd7af) || (code >= 0xf900 && code <= 0xfaff) || (code >= 0xfe30 && code <= 0xfe4f) || (code >= 0xff00 && code <= 0xffef);
  if (ideograph || (code >= 0x1100 && code <= 0x30ff) || (code >= 0xd800 && code <= 0xdfff)) return 1000;
  if (/\s/.test(char)) return 280;
  if (/[iljtfI.,:;'"|!`(){}\/\\]/.test(char)) return 300;
  if (/[@%W]/.test(char)) return 880;
  if (/[mwM]/.test(char)) return 830;
  if (/[0-9]/.test(char)) return 560;
  if (/[A-Z]/.test(char)) return 680;
  if (/[a-z]/.test(char)) return 520;
  return code < 0x250 ? 550 : 600;
}

/**
 * The characters a simple font's bytes above 127 write, as Windows writes them: the way a PDF puts a bullet, a dash or
 * curly quotes into a font it does not embed. Two rows: the bytes 0x80 to 0x8F, then 0x90 to 0x9F.
 */
const WIN_ANSI =
  `\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f` +
  `\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178` +
  latin1(Uint8Array.from({ length: 96 }, (_, at) => 0xa0 + at));

/** A font's way from its codes to characters: a `ToUnicode` table, or a one-byte encoding. */
class Font {
  constructor(
    readonly map: Map<number, string>,
    /** How many bytes each code is: two for a composite font, one otherwise. */
    readonly wide: boolean,
    /** How wide each glyph is, where the font says: in thousandths of an em, by code. */
    readonly widths: Map<number, number> = new Map(),
    /** How wide a glyph is where its font gives no width, in thousandths of an em. */
    readonly missing = 1000,
    /** Whether its bytes above 127 are read the Windows way: every simple font but the Mac's own encoding and the two symbol fonts. */
    readonly ansi = false,
  ) {}

  static from(dict: string, objects: Map<number, { dict: string; data: Uint8Array }>): Font {
    const map = new Map<number, string>();
    const wide = /\/Subtype\s*\/Type0/.test(dict) || /\/Encoding\s*\/Identity-H/.test(dict);
    const toUnicode = reference(dict, "ToUnicode");
    if (toUnicode !== null && objects.get(toUnicode)?.data.length) {
      const cmap = latin1(objects.get(toUnicode)!.data);
      for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar|beginbfrange([\s\S]*?)endbfrange/g)) {
        if (block[1] !== undefined) {
          for (const pair of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map.set(parseInt(pair[1], 16), utf16(pair[2]));
        } else {
          for (const range of block[2].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
            const from = parseInt(range[1], 16);
            const to = parseInt(range[2], 16);
            if (range[3] !== undefined) {
              const base = parseInt(range[3].slice(0, 4), 16);
              for (let code = from; code <= to && code - from < 65536; code++) map.set(code, String.fromCharCode(base + (code - from)));
            } else {
              const list = [...range[4].matchAll(/<([0-9A-Fa-f]+)>/g)].map((item) => utf16(item[1]));
              list.forEach((char, at) => map.set(from + at, char));
            }
          }
        }
      }
    }
    // How wide each glyph is, where the font says: a composite font in its descendant's `/W`, a simple one in `/Widths`.
    const widths = new Map<number, number>();
    const ansi = !/\/Encoding\s*\/MacRomanEncoding/.test(dict) && !/\/BaseFont\s*\/(?:Symbol|ZapfDingbats)\b/.test(dict);
    const descendant = /\/DescendantFonts\s*\[\s*(\d+)\s+\d+\s+R/.exec(dict);
    if (descendant) {
      const font = objects.get(Number(descendant[1]))?.dict ?? "";
      cidWidths(bracketed(font, "W"), widths);
      return new Font(map, wide, widths, Number(/\/DW\s+(\d+)/.exec(font)?.[1] ?? 1000));
    }
    const first = Number(/\/FirstChar\s+(\d+)/.exec(dict)?.[1] ?? 0);
    (bracketed(dict, "Widths").match(/[-+]?(?:\d+\.?\d*|\.\d+)/g) ?? []).forEach((width, at) => widths.set(first + at, Number(width)));
    return new Font(map, wide, widths, 1000, ansi);
  }

  /** The character a code writes where the font's table has none: a simple font's byte as itself, or as Windows writes it above 127. */
  private char(code: number): string {
    if (this.wide || code < 32 || code === 127) return "";
    return code < 128 ? String.fromCharCode(code) : this.ansi ? (WIN_ANSI[code - 128] ?? "") : String.fromCharCode(code);
  }

  /** The characters a string of the content stream writes. */
  decode(bytes: number[]): string {
    if (this.wide) {
      let out = "";
      for (let at = 0; at + 1 < bytes.length; at += 2) out += this.map.get((bytes[at] << 8) | bytes[at + 1]) ?? "";
      return out;
    }
    // A simple font: the base 14 with a standard encoding write Latin text as itself.
    let out = "";
    for (const byte of bytes) out += this.map.get(byte) ?? this.char(byte);
    return out;
  }

  /** How far a string carries the pen, in em: each code by its width where the font has one, and by what its character usually measures where it has none. */
  advance(bytes: number[]): number {
    let em = 0;
    const step = this.wide ? 2 : 1;
    for (let at = 0; at + step <= bytes.length; at += step) {
      const code = step === 2 ? (bytes[at] << 8) | bytes[at + 1] : bytes[at];
      const char = this.map.get(code) ?? this.char(code);
      em += (this.widths.get(code) ?? (char ? usual(char) : this.missing)) / 1000;
    }
    return em;
  }
}

/** UTF-16BE as hex, as text. */
function utf16(hex: string): string {
  let out = "";
  for (let at = 0; at + 4 <= hex.length; at += 4) out += String.fromCharCode(parseInt(hex.slice(at, at + 4), 16));
  return out;
}

/** What a text-drawing operation of a content stream wrote, and how: its size, and where the line starts. */
interface Line {
  text: string;
  size: number;
  bold: boolean;
  /** Where the line begins and ends across the page, as the stream's transforms place it. */
  from: number;
  to: number;
}

/** The lines of one content stream, in the order they are drawn. */
function contentLines(stream: Uint8Array, fonts: Map<string, Font>, boldFaces: ReadonlyMap<string, boolean>): Line[] {
  const text = latin1(stream);
  const lines: Line[] = [];
  let current = "";
  let font = fonts.values().next().value as Font | undefined;
  let size = 10;
  let bold = false;
  // What a line is drawn in is said by its first run: the run that comes next may open another line, in another size or weight.
  let lineSize = size;
  let lineBold = bold;
  let lineFrom = 0;
  // Where the text sits on the page, with the stream's transforms applied: runs drawn at the same place are one
  // line, however many objects they came in, and however the page is scaled or flipped.
  let scale = 1;
  let base = 0;
  let down = 0;
  let scaleX = 1;
  let baseX = 0;
  const stack: { scale: number; base: number; scaleX: number; baseX: number }[] = [];
  let y = 0;
  let at = 0;
  // Where the pen is along the line, in the text's own units: where its last run began, and where that run's glyphs
  // have carried it since. Where the next run begins against it says whether anything divides the two.
  let x = 0;
  let pen = 0;
  // What carries the pen past each glyph's own width: the horizontal scale, the space after every glyph and after every word.
  let squeeze = 100;
  let tracking = 0;
  let wordSpace = 0;
  // How much a unit of text is along the line, where the text matrix stretches it.
  let unit = 1;
  const flush = () => {
    if (current.trim()) lines.push({ text: current.replace(/\s+/g, " ").trim(), size: lineSize, bold: lineBold, from: lineFrom, to: baseX + scaleX * pen });
    current = "";
  };
  const write = (codes: number[]) => {
    if (!font || codes.length === 0) return;
    if (!current.trim()) {
      lineSize = size;
      lineBold = bold;
      lineFrom = baseX + scaleX * x;
    }
    current += font.decode(codes);
    pen += ((font.advance(codes) * size * squeeze) / 100 + (tracking * codes.length) / (font.wide ? 2 : 1) + (font.wide ? 0 : codes.filter((code) => code === 32).length) * wordSpace) * unit;
  };
  const goTo = (next: number, start: number) => {
    if (current.trim()) {
      if (Math.abs(next - at) > Math.abs(size * scale) * 0.5) flush();
      // Two runs on one line: the room between where the last one ended and the next begins says what divides them —
      // nothing, a space, or the parts a resume writes apart (a company and when, a name and how to reach them).
      else {
        const room = (start - pen) / (Math.abs(size) || 10);
        current += room > 1 ? " · " : room > 0.2 ? " " : "";
      }
    }
    y = next;
    if (!current.trim()) at = next;
    x = start;
    pen = start;
  };
  const token = /\/(\w+)\s+([\d.]+)\s+Tf|\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*(Tj|'|")|<([0-9A-Fa-f\s]+)>\s*(Tj|'|")|(-?[\d.]+)\s+(-?[\d.]+)\s+T[dD]\b|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm\b|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+cm\b|(T\*|ET|BT)\b|(q|Q)\b|(-?[\d.]+)\s+(Tz|Tc|Tw)\b|(TJ|Tj)(?!\s)/g;
  for (const match of text.matchAll(token)) {
    if (match[1]) {
      font = fonts.get(match[1]);
      size = Number(match[2]);
      bold = boldFaces.get(match[1]) ?? false;
    } else if (match[3] !== undefined && font) {
      // An array: strings and the moves between them. A number moves the pen by a thousandth of the size, back as kerning does
      // or on where the string leaves a space out; a wide one is the space.
      for (const part of match[3].matchAll(/\(((?:[^()\\]|\\.)*)\)|<([0-9A-Fa-f\s]+)>|(-?[\d.]+)\s*(?=[-\d.\[(<]|$)/g)) {
        if (part[1] !== undefined) write(literal(part[1]));
        else if (part[2] !== undefined) write(hex(part[2]));
        else if (part[3] !== undefined) {
          const move = Number(part[3]);
          pen -= ((move / 1000) * size * squeeze * unit) / 100;
          if (move < -180) current += " ";
        }
      }
    } else if (match[4] !== undefined && font) {
      write(literal(match[4]));
      if (match[5] !== "Tj") flush();
    } else if (match[6] !== undefined && font) {
      write(hex(match[6]));
      if (match[7] !== "Tj") flush();
    } else if (match[8] !== undefined) {
      // A move down the page starts a line; a move along it does not — a font may place each glyph of a line this way.
      x += Number(match[8]);
      down += Number(match[9]);
      goTo(base + scale * down, x);
    } else if (match[10] !== undefined) {
      unit = Math.hypot(Number(match[10]), Number(match[11])) || 1;
      down = Number(match[15]);
      goTo(base + scale * down, Number(match[14]));
    } else if (match[16] !== undefined) {
      // A transform of the page: it scales and moves where the text lands.
      base = base + scale * Number(match[21]);
      scale = scale * Number(match[19]);
      baseX = baseX + scaleX * Number(match[20]);
      scaleX = scaleX * Number(match[16]);
    } else if (match[22] === "T*") {
      // The next line is a leading away, which the stream does not say here.
      flush();
      at = y;
    } else if (match[23] === "q") {
      stack.push({ scale, base, scaleX, baseX });
    } else if (match[23] === "Q") {
      const back = stack.pop();
      if (back) {
        scale = back.scale;
        base = back.base;
        scaleX = back.scaleX;
        baseX = back.baseX;
      }
    } else if (match[24] !== undefined) {
      // The horizontal scale, the space after each glyph and the space after each word: how far the pen goes past a glyph's width.
      if (match[25] === "Tz") squeeze = Number(match[24]);
      else if (match[25] === "Tc") tracking = Number(match[24]);
      else wordSpace = Number(match[24]);
    }
  }
  flush();
  return lines;
}

/** A literal string of a content stream, as the bytes it writes. */
function literal(text: string): number[] {
  const out: number[] = [];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char !== "\\") {
      out.push(char.charCodeAt(0) & 0xff);
      continue;
    }
    const next = text[++at];
    const escapes: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12, "(": 40, ")": 41, "\\": 92 };
    if (escapes[next] !== undefined) out.push(escapes[next]);
    else if (/[0-7]/.test(next)) out.push(parseInt(text.slice(at, at + 3), 8) & 0xff), (at += 2);
    else if (next === "\n") void 0;
  }
  return out;
}

/** A hexadecimal string of a content stream, as the bytes it writes. */
function hex(text: string): number[] {
  const digits = text.replace(/\s/g, "");
  const out: number[] = [];
  for (let at = 0; at < digits.length; at += 2) out.push(parseInt(digits.slice(at, at + 2).padEnd(2, "0"), 16));
  return out;
}

/**
 * The lines of a file as its paragraphs: a line a PDF wrapped runs to the right edge of its column, and the line under
 * it goes on where it left off. A heading, a record's line and a line that starts a point end a paragraph.
 */
function paragraphs(lines: Line[]): Line[] {
  // The right edge of the column a line is in: where the lines of some length that begin within its own width — at its
  // margin, a point's mark to the left, or the indent of its second lines — end, at the latest but for the few that run past it.
  const edgeAt = (line: Line) => {
    const ends = lines.filter((other) => other.text.length >= 20 && other.from >= line.from - line.size * 2 && other.from <= line.to + 1).map((other) => other.to).sort((a, b) => a - b);
    return ends.length >= 4 ? ends[Math.min(ends.length - 1, Math.floor(ends.length * 0.95))] : null;
  };
  const out: Line[] = [];
  for (const line of lines) {
    const previous = out[out.length - 1];
    const edge = previous ? edgeAt(previous) : null;
    // A column wide enough to wrap a sentence in; a line run to within a word's width — and a fifth of the column — of its
    // edge. The word's width is the body's eight: a long word ("regressions.") leaves more room than six would hold, as the
    // narrow main column of the asymmetric template wraps them.
    // In a narrow column, where a line of regular text is more often a list's own line, only a bold line is taken for a wrapped one.
    const wide = edge !== null && edge - previous.from >= previous.size * 24;
    const full = edge !== null && (wide || previous.bold) && edge - previous.to <= previous.size * 8 && edge - previous.to <= (edge - previous.from) * 0.2;
    // The line before: text in this one's size and weight, its time not written at its end, and either run to its column's edge
    // with its sentence not ended, or ended after a comma or an opening bracket, as no sentence or name ends. This one: no
    // point's first line, and begun where the other began or further in — a point's second line, or a hanging indent — never
    // back at the margin a point's mark sits at.
    const goesOn =
      previous !== undefined &&
      previous.bold === line.bold &&
      Math.abs(previous.size - line.size) < 0.05 &&
      !periodIn(previous.text.slice(-40)) &&
      !periodIn(line.text.slice(-40)) &&
      !/\s·\s/.test(previous.text) &&
      !/\s·\s/.test(line.text) &&
      !/^[-•▪◦●○■‣∙·–—*]\s/.test(line.text) &&
      line.from >= previous.from - 1 &&
      line.from - previous.from < previous.size * 6 &&
      !(/^[-•▪◦●○■‣∙·–—*]\s/.test(previous.text) && line.from < previous.from + previous.size * 0.5) &&
      ((/[,，([{-]$/.test(previous.text) && line.from <= previous.from + 1) || (full && !/[.。!！?？:：;；]$/.test(previous.text)));
    if (goesOn) {
      previous.text = `${previous.text}${/[\u3400-\u9fff]$/.test(previous.text) && /^[\u3400-\u9fff]/.test(line.text) ? "" : " "}${line.text}`;
      previous.to = line.to;
    } else out.push({ ...line });
  }
  return out;
}

/** The mark a PDF puts before each point of a list, as Markdown writes a point. */
const POINT = /^[•▪◦●○■‣∙·–—*-]\s+(?=\S)/;

/** A word a PDF sets a space between the letters of, as a heading in small capitals is spaced: "S u m m a r y" is "Summary". */
function unspaced(text: string): string {
  const words = text.split(" ");
  return words.length >= 4 && words.every((word) => word.length <= 2) && words.filter((word) => word.length === 1).length >= words.length * 0.9 ? text.replace(/ /g, "") : text;
}

/** A text PDF as Markdown: what its pages write, line by line, with its larger and bolder lines as headings. */
export function pdfToMarkdown(bytes: Uint8Array): string {
  let objects: Map<number, { dict: string; data: Uint8Array }>;
  try {
    objects = pdfObjects(bytes);
  } catch (error) {
    throw error instanceof DataError ? error : new DataError("corrupt", "not a PDF");
  }
  /** The fonts a resource dictionary names, by name, and which of them are drawn bold: told by the base-14's names and each font's own. */
  const fontsIn = (resources: string, into: Map<string, Font>, boldFaces: Map<string, boolean>, override: boolean) => {
    const fontDict = /\/Font\s*<<([\s\S]*?)>>/.exec(resources)?.[1] ?? (reference(resources, "Font") !== null ? objects.get(reference(resources, "Font") ?? 0)?.dict ?? "" : "");
    for (const named of fontDict.matchAll(/\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g)) {
      if (!override && into.has(named[1])) continue;
      const font = objects.get(Number(named[2]));
      if (!font) continue;
      const base = /\/BaseFont\s*\/([^\s/?>]+)/.exec(font.dict)?.[1]?.replace(/^[A-Z]{6}\+/, "") ?? "";
      boldFaces.set(named[1], /bold|black|heavy|semibold|demi/i.test(base));
      into.set(named[1], Font.from(font.dict, objects));
    }
  };
  /** A page's resources: the dictionary itself, or the one it names. */
  const resourcesOf = (dict: string) => {
    const resources = reference(dict, "Resources");
    return resources !== null ? objects.get(resources)?.dict ?? "" : dict;
  };
  /** The page a content stream belongs to, by the reference the page's dictionary makes to it. */
  const pageOf = (number: number) =>
    [...objects.values()].find((candidate) => reference(candidate.dict, "Contents") === number || new RegExp(`/Contents\\s*\\[[^\\]]*\\b${number}\\s+0\\s+R`).test(candidate.dict));
  // Every font the pages name, by name: a form XObject draws with the fonts of the page that uses it.
  const shared = new Map<string, Font>();
  const boldFaces = new Map<string, boolean>();
  for (const object of objects.values()) {
    if (!/\/Type\s*\/Page\b/.test(object.dict)) continue;
    fontsIn(resourcesOf(object.dict), shared, boldFaces, false);
  }
  const lines: Line[] = [];
  let unreadable = 0;
  for (const [number, object] of objects) {
    if (/\/Type\s*\/(?:ObjStm|XRef|Metadata)\b|\/Subtype\s*\/Image\b/.test(object.dict)) continue;
    if (object.data.length === 0 || !/(?:^|\s)BT(?=\s|$)/.test(latin1(object.data))) continue;
    // The fonts of the page this stream draws, and a form's own when it carries any.
    const fonts = new Map(shared);
    const page = pageOf(number);
    if (page) fontsIn(resourcesOf(page.dict), fonts, boldFaces, true);
    fontsIn(object.dict, fonts, boldFaces, true);
    const drawn = contentLines(object.data, fonts, boldFaces);
    for (const line of drawn) {
      // Text that came out as nothing, or as codes nobody can read, means the font has no way back to characters.
      if (!line.text) unreadable += 1;
    }
    lines.push(...drawn);
  }
  if (lines.length === 0) throw new DataError("scanned");
  const prose = paragraphs(lines);
  const body = mode(prose.map((line) => line.size)) ?? 10;
  // The name: the line in the largest type that is neither a section's name nor a way to reach the person, wherever it
  // stands — a sidebar may be written before it. Where no line is markedly larger, the first line that reaches no one.
  const reach = (text: string) => /@/.test(text) || isUrl(text) || /^\+?[\d\s().-]{7,}$/.test(text);
  const plain = (line: Line) => !reach(line.text) && sectionOfHeading(line.text) === null;
  const name =
    prose.filter((line) => line.size >= body * 1.3 && line.text.length <= 60 && plain(line)).sort((a, b) => b.size - a.size)[0] ?? prose.find(plain);
  const out: string[] = [];
  for (const line of prose) {
    // A point's mark, whatever the page draws it as, is a point's mark.
    const text = line.text.replace(POINT, "- ").replace(/\s+/g, " ").trim();
    if (!text) continue;
    // A section's name is a heading, whatever size or weight it was drawn in, and however its letters are spaced.
    const closed = unspaced(text);
    if (sectionOfHeading(closed) !== null && closed.length <= 30) {
      out.push(`## ${closed}`);
      continue;
    }
    if (line === name) out.push(`# ${text}`);
    else if (line.size >= body * 1.25 && text.length <= 60) out.push(`## ${text}`);
    else if (line.bold && text.length <= 80 && (out.length === 0 || !out[out.length - 1].startsWith("### "))) out.push(`### ${text}`);
    else out.push(text);
  }
  const written = out.join("\n");
  // Mostly unreadable: a font without a way back to characters, as a scan's OCR layer might have.
  const letters = lines.filter((line) => line.text.length > 0).length;
  if (letters < lines.length / 2) throw new DataError("scanned");
  return `${written}\n`;
}

/** The value that comes up most. */
function mode(values: number[]): number | null {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(Math.round(value * 2), (counts.get(Math.round(value * 2)) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] / 2 : null;
}

/** What the app's own PDF says beside its pages, so the file comes back the resume it left as. */
const ENVELOPE_FORMAT = "merit-resume-pdf";
const ENVELOPE_VERSION = 1;

/**
 * What a resume's pages cannot carry of itself, said beside them in the file: the template, the style, the sections'
 * order and hiding, and whether the photo is shown. The words stay the pages' alone, so what the envelope says and what
 * the pages say cannot fall apart; a file that loses the envelope on its way through another tool loses only these.
 */
export function pdfEnvelopeOf(resume: Resume): Record<string, unknown> {
  return {
    format: ENVELOPE_FORMAT,
    version: ENVELOPE_VERSION,
    template: resume.template,
    style: resume.style,
    sectionOrder: sectionOrderOf(resume),
    hidden: resume.hidden,
    showAvatar: resume.basics.showAvatar,
  };
}

/** The envelope the app's own PDF carries in its Info dictionary, as it was written. Nothing where the file has none, or one that is not the app's. */
export function meritInPdf(bytes: Uint8Array): Record<string, unknown> | null {
  let objects: Map<number, { dict: string; data: Uint8Array }>;
  try {
    objects = pdfObjects(bytes);
  } catch {
    return null;
  }
  for (const object of objects.values()) {
    const written = /\/Merit\s*<([0-9A-Fa-f\s]*)>/.exec(object.dict);
    if (!written) continue;
    const digits = written[1].replace(/\s/g, "");
    const json = new Uint8Array(Math.floor(digits.length / 2));
    for (let at = 0; at < json.length; at++) json[at] = parseInt(digits.slice(at * 2, at * 2 + 2), 16);
    let read: unknown;
    try {
      read = JSON.parse(new TextDecoder().decode(json));
    } catch {
      continue;
    }
    if (typeof read === "object" && read !== null && (read as Record<string, unknown>).format === ENVELOPE_FORMAT) return read as Record<string, unknown>;
  }
  return null;
}

/** A picture a file holds: as the bytes a decoder reads back — a JPEG or a PNG — or as its pixels, where a PDF writes it unencoded. */
export type Picture = { kind: "jpeg" | "png"; bytes: Uint8Array } | ({ kind: "pixels" } & Pixels);

type PdfObject = { dict: string; data: Uint8Array };
type PdfObjects = Map<number, PdfObject>;

/** An image a page draws, and where: its place in the page's points, from its lower corner. */
interface Placement {
  object: PdfObject;
  left: number;
  bottom: number;
  width: number;
  height: number;
}

/** The portrait a PDF shows, as a picture: the one its first page prints for the person. Null where there is none, or none that can be read. */
export function pictureInPdf(bytes: Uint8Array): Picture | null {
  let objects: PdfObjects;
  try {
    objects = pdfObjects(bytes);
  } catch {
    return null;
  }
  const page = firstPage(objects);
  if (!page) return null;
  const box = pageBox(page, objects);
  const images: Placement[] = [];
  try {
    imagesIn(contentOf(page, objects), resourcesOf(page.dict, objects), objects, images);
  } catch {
    return null;
  }
  // The size a portrait is printed in — an icon is smaller, a background or a band is wider — nearly square, and at the head of the page.
  const printed = images
    .filter((image) => {
      const ratio = image.width / image.height;
      return (
        Math.min(image.width, image.height) >= 40 &&
        image.width <= box.width * 0.4 &&
        image.height <= box.height * 0.5 &&
        ratio >= 0.5 &&
        ratio <= 1.6 &&
        box.y + box.height - (image.bottom + image.height) <= box.height * 0.45 &&
        image.left >= box.x - 1 &&
        image.left + image.width <= box.x + box.width + 1
      );
    })
    .sort((a, b) => b.width * b.height - a.width * a.height);
  for (const image of printed) {
    // A JPEG the file keeps whole is kept as it is: whatever shows the resume's page decodes it there.
    if (/\/Filter\s*\/DCTDecode\b/.test(image.object.dict)) return { kind: "jpeg", bytes: image.object.data };
    const pixels = pixelsOf(image.object, objects);
    // One colour or two make a code, a mark or a monogram, not a face; a portrait may be a flat drawing, so no more is asked of it.
    if (pixels && coloursIn(pixels) >= 3) return { kind: "pixels", ...pixels };
  }
  return null;
}

/** The first page of a PDF, as its pages tree orders them; the first page object by number where the tree cannot be walked. */
function firstPage(objects: PdfObjects): PdfObject | undefined {
  const seen = new Set<number>();
  const walk = (dict: string): PdfObject | undefined => {
    for (const kid of bracketed(dict, "Kids").match(/\d+\s+\d+\s+R/g) ?? []) {
      const number = firstNumber(kid);
      if (seen.has(number)) continue;
      seen.add(number);
      const object = objects.get(number);
      // `Page`, not `Pages`: the latter is a branch.
      if (!object) continue;
      if (/\/Type\s*\/Page\b/.test(object.dict)) return object;
      if (/\/Type\s*\/Pages\b/.test(object.dict)) {
        const found = walk(object.dict);
        if (found) return found;
      }
    }
    return undefined;
  };
  for (const root of objects.values()) {
    if (!/\/Type\s*\/Pages\b/.test(root.dict) || /\/Parent\b/.test(root.dict)) continue;
    const found = walk(root.dict);
    if (found) return found;
  }
  return [...objects.entries()].sort((a, b) => a[0] - b[0]).find(([, object]) => /\/Type\s*\/Page\b/.test(object.dict))?.[1];
}

/** A page's box: its width and height, and where its lower corner sits, as the page or its ancestors say. */
function pageBox(page: PdfObject, objects: PdfObjects): { x: number; y: number; width: number; height: number } {
  let dict = page.dict;
  for (let depth = 0; depth < 16; depth++) {
    const box = bracketed(dict, "MediaBox").match(/-?[\d.]+/g)?.map(Number);
    if (box && box.length === 4 && box.every(Number.isFinite)) return { x: box[0], y: box[1], width: Math.abs(box[2] - box[0]), height: Math.abs(box[3] - box[1]) };
    const parent = reference(dict, "Parent");
    const up = parent !== null ? objects.get(parent) : undefined;
    if (!up) break;
    dict = up.dict;
  }
  // An A4 page, where nothing says.
  return { x: 0, y: 0, width: 595.28, height: 841.89 };
}

/** A page's content streams as text, in the order the page draws them. */
function contentOf(page: PdfObject, objects: PdfObjects): string[] {
  const list = bracketed(page.dict, "Contents").match(/\d+\s+\d+\s+R/g) ?? [];
  const numbers = list.length > 0 ? list.map(firstNumber) : [reference(page.dict, "Contents") ?? -1];
  return numbers.map((number) => latin1(objects.get(number)?.data ?? new Uint8Array()));
}

/** The resources a page or a form draws with: the dictionary inside its own, or the one it names. */
function resourcesOf(dict: string, objects: PdfObjects): string {
  const inner = dictionaryIn(dict, "Resources");
  if (inner) return inner;
  const named = reference(dict, "Resources");
  return named !== null ? (objects.get(named)?.dict ?? "") : "";
}

/** The XObject a resource dictionary names as `name`, by the number of its object. */
function xobject(resources: string, name: string, objects: PdfObjects): [number, PdfObject] | undefined {
  const named = reference(resources, "XObject");
  const dict = dictionaryIn(resources, "XObject") || (named !== null ? (objects.get(named)?.dict ?? "") : "");
  const number = new RegExp(`/${name}\\s+(\\d+)\\s+\\d+\\s+R`).exec(dict)?.[1];
  const object = number !== undefined ? objects.get(Number(number)) : undefined;
  return object ? [Number(number), object] : undefined;
}

/** The words of a content stream: strings, names and numbers whole; operators as words; what only opens or closes. */
const CONTENT_TOKEN = /\((?:[^()\\]|\\.)*\)|<[\dA-Fa-f\s]*>|<<|>>|\/[^\s<>\[\]()\/]+|[-+]?(?:\d+\.?\d*|\.\d+)|[A-Za-z'"*][\w'"*]*|\[|\]|\{|\}/g;

/** Two matrices as one, the first applied before the second, as a form's matrix and the one in force at `Do` are. */
function composed(first: number[], second: number[]): number[] {
  const [a, b, c, d, e, f] = first;
  const [g, h, i, j, k, l] = second;
  return [a * g + b * i, a * h + b * j, c * g + d * i, c * h + d * j, e * g + f * i + k, e * h + f * j + l];
}

/** Where a matrix puts the unit square an image is drawn in: its lower corner and its sides, or nothing where the image is turned or sheared, as a portrait is not printed. */
function placed(matrix: number[]): Pick<Placement, "left" | "bottom" | "width" | "height"> | null {
  const [a, b, c, d, e, f] = matrix;
  // Upright: its sides run along the page's, forward or mirrored.
  const size = Math.max(1, Math.abs(a), Math.abs(d));
  if (Math.abs(b) > 1e-6 * size || Math.abs(c) > 1e-6 * size) return null;
  return { left: Math.min(e, a + e), bottom: Math.min(f, d + f), width: Math.abs(a), height: Math.abs(d) };
}

/** Every image a page's content draws — directly, or through the forms it draws — and where, following the stream's transforms. */
function imagesIn(streams: string[], resources: string, objects: PdfObjects, into: Placement[], matrix = [1, 0, 0, 1, 0, 0], depth = 0, seen = new Set<number>()): void {
  if (depth > 8) return;
  const stack: number[][] = [];
  let current = matrix;
  /** An XObject by name: an image is placed; a form is walked in its own matrix and with its own resources. */
  const drawn = (name: string) => {
    const found = xobject(resources, name, objects);
    if (!found || seen.has(found[0])) return;
    seen.add(found[0]);
    const [, object] = found;
    if (/\/Subtype\s*\/Image\b/.test(object.dict)) {
      const place = placed(current);
      if (place) into.push({ object, ...place });
    } else if (/\/Subtype\s*\/Form\b/.test(object.dict)) {
      const numbers = bracketed(object.dict, "Matrix").match(/-?[\d.]+/g)?.map(Number) ?? [];
      imagesIn([latin1(object.data)], resourcesOf(object.dict, objects) || resources, objects, into, composed(numbers.length === 6 ? numbers : [1, 0, 0, 1, 0, 0], current), depth + 1, seen);
    }
  };
  for (const stream of streams) {
    // An inline image carries whatever bytes: it is passed over whole.
    const operands: string[] = [];
    for (const token of stream.replace(/\bBI\b[\s\S]*?\bEI\b/g, " ").match(CONTENT_TOKEN) ?? []) {
      if (/^[A-Za-z'"*]/.test(token)) {
        if (token === "q") stack.push(current);
        else if (token === "Q") current = stack.pop() ?? current;
        else if (token === "cm" && operands.length >= 6) current = composed(operands.slice(-6).map(Number), current);
        else if (token === "Do" && operands[operands.length - 1]?.startsWith("/")) drawn(operands[operands.length - 1].slice(1));
        operands.length = 0;
      } else if (/^[-+.]?\d/.test(token) || token.startsWith("/")) operands.push(token);
      else operands.length = 0;
    }
  }
}

/** The pixels of an image XObject, four bytes each; null where it is written in a way that is not read here, or is too large to be a portrait. */
function pixelsOf(object: PdfObject, objects: PdfObjects): Pixels | null {
  const dict = object.dict;
  const width = Number(/\/Width\s+(\d+)/.exec(dict)?.[1] ?? 0);
  const height = Number(/\/Height\s+(\d+)/.exec(dict)?.[1] ?? 0);
  const bits = Number(/\/BitsPerComponent\s+(\d+)/.exec(dict)?.[1] ?? 8);
  if (!width || !height || width * height > 4_000_000 || ![1, 2, 4, 8, 16].includes(bits) || /\/ImageMask\s+true/.test(dict)) return null;
  const colour = colourOf(dict, objects);
  const data = decoded(object, objects);
  if (!colour || !data) return null;
  const components = colour.palette ? 1 : colour.components;
  const stride = Math.ceil((width * components * bits) / 8);
  if (data.length < stride * height) return null;
  const mask = 1 << bits;
  /** The `component`th sample of a pixel of a row, in its row's bits. */
  const sample = (row: Uint8Array, column: number, component: number): number => {
    if (bits === 8) return row[column * components + component];
    if (bits === 16) return row[(column * components + component) * 2];
    const offset = column * components * bits + component * bits;
    return (row[offset >> 3] >> (8 - bits - (offset & 7))) & (mask - 1);
  };
  // `/Decode` that runs each component from 1 to 0 turns every sample around.
  const decode = bracketed(dict, "Decode").match(/-?[\d.]+/g)?.map(Number) ?? [];
  const flipped = !colour.palette && decode.length === components * 2 && decode.every((value, at) => value === (at % 2 === 0 ? 1 : 0));
  const full = bits === 16 ? 255 : mask - 1;
  const toByte = (value: number) => (bits === 16 || bits === 8 ? value : Math.round((value * 255) / full));
  const rgba = new Uint8Array(width * height * 4);
  const values = new Array<number>(components);
  for (let line = 0; line < height; line++) {
    const row = data.subarray(line * stride, (line + 1) * stride);
    for (let column = 0; column < width; column++) {
      const at = (line * width + column) * 4;
      let red = 0;
      let green = 0;
      let blue = 0;
      if (colour.palette) {
        const index = Math.min(sample(row, column, 0), colour.palette.length / 3 - 1);
        red = colour.palette[index * 3];
        green = colour.palette[index * 3 + 1];
        blue = colour.palette[index * 3 + 2];
      } else {
        for (let component = 0; component < components; component++) {
          const value = sample(row, column, component);
          values[component] = toByte(flipped ? full - value : value);
        }
        if (components === 1) red = green = blue = values[0];
        else if (components === 3) {
          red = values[0];
          green = values[1];
          blue = values[2];
        } else {
          // Four inks, said the plain way: what they leave uncovered.
          red = 255 - Math.min(255, values[0] + values[3]);
          green = 255 - Math.min(255, values[1] + values[3]);
          blue = 255 - Math.min(255, values[2] + values[3]);
        }
      }
      rgba[at] = red;
      rgba[at + 1] = green;
      rgba[at + 2] = blue;
      rgba[at + 3] = 255;
    }
  }
  // Transparency: a gray image of its own, read beside this one and stretched or shrunk to it.
  const soft = reference(dict, "SMask");
  const shade = soft !== null ? objects.get(soft) : undefined;
  const cover = shade ? pixelsOf(shade, objects) : null;
  if (cover) {
    for (let line = 0; line < height; line++) {
      for (let column = 0; column < width; column++) {
        const over = (Math.min(cover.height - 1, Math.floor((line * cover.height) / height)) * cover.width + Math.min(cover.width - 1, Math.floor((column * cover.width) / width))) * 4;
        rgba[(line * width + column) * 4 + 3] = cover.rgba[over];
      }
    }
  }
  return { width, height, rgba };
}

/** A colour space as a picture's reader needs it: how many components a pixel has, and — where they are an index — the colours they stand for. */
function colourOf(dict: string, objects: PdfObjects): { components: number; palette: Uint8Array | null } | null {
  const inner = bracketed(dict, "ColorSpace");
  const tokens = (inner || /\/ColorSpace\s*(\/[\w+-]+)/.exec(dict)?.[1] || "").match(/\/[\w+.-]+|\[[^\]]*\]|\d+\s+\d+\s+R|-?\d+(?:\.\d+)?|<[^>]*>|\((?:[^()\\]|\\.)*\)/g) ?? [];
  /** How many components a colour space of a pixel has; null for one that is not read here. */
  const base = (space: string): number | null =>
    /^\/(?:DeviceRGB|CalRGB)$/.test(space) ? 3 : /^\/(?:DeviceGray|CalGray)$/.test(space) ? 1 : /^\/DeviceCMYK$/.test(space) ? 4 : null;
  if (tokens[0] === "/Indexed") {
    // An index into a table of colours: `hival` is the last one the table holds.
    const of = base(tokens[1] ?? "");
    const lookup = tokens[3];
    if (!of || !lookup) return null;
    const number = /^\d+\s+\d+\s+R$/.test(lookup) ? Number(lookup) : null;
    const stream = number !== null ? objects.get(number) : undefined;
    const table = lookup.startsWith("<") ? hex(lookup.slice(1, -1)) : lookup.startsWith("(") ? literal(lookup.slice(1, -1)) : stream ? Array.from(decoded(stream, objects) ?? new Uint8Array()) : [];
    const entries = Math.min(Number(tokens[2]), table.length / of - 1);
    if (!(entries >= 0)) return null;
    const palette = new Uint8Array((entries + 1) * 3);
    for (let at = 0; at <= entries; at++) {
      if (of === 1) palette.set([table[at * of], table[at * of], table[at * of]], at * 3);
      else if (of === 3) palette.set(table.slice(at * of, at * of + 3), at * 3);
      else palette.set([255 - Math.min(255, table[at * 4] + table[at * 4 + 3]), 255 - Math.min(255, table[at * 4 + 1] + table[at * 4 + 3]), 255 - Math.min(255, table[at * 4 + 2] + table[at * 4 + 3])], at * 3);
    }
    return { components: 1, palette };
  }
  if (tokens[0] === "/ICCBased" || /^\[\/ICCBased\s+\d+\s+\d+\s+R\]$/.test(tokens[0] ?? "")) {
    // A profile says only how many components it has, as far as a picture is read here.
    const profile = objects.get(reference(tokens[0] ?? "", "") ?? -1);
    const count = Number(/\/N\s+(\d+)/.exec(profile?.dict ?? "")?.[1] ?? 0);
    return count === 1 || count === 3 || count === 4 ? { components: count, palette: null } : null;
  }
  const count = base(tokens[0] ?? "");
  return count ? { components: count, palette: null } : null;
}

/** An image's stream with its filters taken off, each as the dictionary lists it; null for a filter that is not read here. */
function decoded(object: PdfObject, objects: PdfObjects): Uint8Array | null {
  const dict = object.dict;
  const list = bracketed(dict, "Filter");
  const one = /\/Filter\s*\/(\w+)/.exec(dict)?.[1];
  const names = list ? (list.match(/\/\w+/g) ?? []).map((name) => name.slice(1)) : one ? [one] : [];
  if (names.length === 0) return object.data;
  const array = bracketed(dict, "DecodeParms") || bracketed(dict, "DP");
  const single = dictionaryIn(dict, "DecodeParms") || dictionaryIn(dict, "DP");
  const params = array ? (array.match(/<<[^<>]*>>/g) ?? []) : single ? [`<<${single}>>`] : [];
  let data: Uint8Array | null = object.data;
  for (const [at, name] of names.entries()) if (data) data = unfilters(data, name, params[at] ?? "", objects);
  return data;
}

/** One filter taken off: a compressed stream opened, a code read back. The others keep a picture whole in a way only its own decoder opens. */
function unfilters(data: Uint8Array, name: string, params: string, objects: PdfObjects): Uint8Array | null {
  if (name === "FlateDecode") {
    let plain: Uint8Array;
    try {
      plain = view(inflateSync(data, { maxOutputLength: OPENED_LIMIT }));
    } catch {
      // A line break or two the length did not count.
      let trimmed = data;
      while (trimmed.length > 0 && (trimmed[trimmed.length - 1] === 10 || trimmed[trimmed.length - 1] === 13)) trimmed = trimmed.subarray(0, trimmed.length - 1);
      try {
        plain = view(inflateSync(trimmed, { maxOutputLength: OPENED_LIMIT }));
      } catch {
        return null;
      }
    }
    return unpredict(plain, params);
  }
  if (name === "ASCII85Decode") return ascii85(data);
  if (name === "RunLengthDecode") return runLength(data);
  // JPEG, JPEG 2000, a fax, JBIG2 — and LZW, which is not read here.
  return null;
}

/** A stream's rows as they were before its encoder predicted each byte from the ones before it: the PNG filters, or the simpler TIFF one. */
function unpredict(data: Uint8Array, params: string): Uint8Array | null {
  const predictor = Number(/\/Predictor\s+(\d+)/.exec(params)?.[1] ?? 1);
  if (predictor <= 1) return data;
  const colours = Number(/\/Colors\s+(\d+)/.exec(params)?.[1] ?? 1);
  const bits = Number(/\/BitsPerComponent\s+(\d+)/.exec(params)?.[1] ?? 8);
  const columns = Number(/\/Columns\s+(\d+)/.exec(params)?.[1] ?? 1);
  const stride = Math.ceil((columns * colours * bits) / 8);
  if (stride <= 0) return null;
  if (predictor >= 10) {
    // A PNG's rows, each behind its filter byte.
    const back = Math.max(1, (colours * bits) >> 3);
    const rows = Math.floor(data.length / (stride + 1));
    const out = new Uint8Array(rows * stride);
    let previous: Uint8Array<ArrayBufferLike> = new Uint8Array(stride);
    for (let row = 0; row < rows; row++) {
      const line = unfilter(data.subarray(row * (stride + 1) + 1, row * (stride + 1) + 1 + stride), data[row * (stride + 1)], previous, back);
      out.set(line, row * stride);
      previous = line;
    }
    return out;
  }
  // The TIFF way: each sample is the sum of the sample of its component before it in the row.
  const out = new Uint8Array(data.length);
  const slots = 8 / bits;
  const top = (1 << bits) - 1;
  for (let base = 0; base < data.length; base += stride) {
    const sums = new Array<number>(colours).fill(0);
    let written = 0;
    for (let at = 0; at < stride && written < columns * colours; at++) {
      let byte = data[base + at];
      for (let slot = 0; slot < slots && written < columns * colours; slot++) {
        const shift = 8 - bits * (slot + 1);
        sums[written % colours] = (sums[written % colours] + ((byte >> shift) & top)) & top;
        byte = (byte & ~(top << shift)) | (sums[written % colours] << shift);
        written += 1;
      }
      out[base + at] = byte;
    }
  }
  return out;
}

/** ASCII85 as bytes: five characters make four, `z` an empty four, from `<~` to `~>`. */
function ascii85(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  const take = (group: number[]) => {
    let value = 0;
    for (const digit of [...group, 84, 84, 84, 84].slice(0, 5)) value = value * 85 + digit;
    for (let at = 3; at >= 5 - group.length; at--) out.push(Math.floor(value / 2 ** (at * 8)) & 255);
  };
  let group: number[] = [];
  for (const char of data) {
    if (char === 126) break;
    if (char === 122 && group.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    if (char < 33 || char > 117) continue;
    group.push(char - 33);
    if (group.length === 5) {
      take(group);
      group = [];
    }
  }
  if (group.length > 1) take(group);
  return Uint8Array.from(out);
}

/** A stream of runs as bytes: a length, then as many bytes once or one byte again. */
function runLength(data: Uint8Array): Uint8Array | null {
  const out: number[] = [];
  for (let at = 0; at < data.length && out.length <= OPENED_LIMIT; ) {
    const length = data[at++];
    if (length === 128) break;
    if (length < 128) {
      out.push(...data.subarray(at, at + length + 1));
      at += length + 1;
    } else {
      const byte = data[at++];
      for (let time = 0; time < 257 - length; time++) out.push(byte);
    }
  }
  return out.length <= OPENED_LIMIT ? Uint8Array.from(out) : null;
}

/** How many colours a picture holds, counted roughly and capped: a code or a monogram has one or two, and most faces many more. */
function coloursIn(pixels: Pixels): number {
  const seen = new Set<number>();
  const step = Math.max(1, Math.round(Math.sqrt((pixels.width * pixels.height) / 4096)));
  for (let line = 0; line < pixels.height; line += step) {
    for (let column = 0; column < pixels.width; column += step) {
      const at = (line * pixels.width + column) * 4;
      seen.add(((pixels.rgba[at] & 0xe0) << 16) | ((pixels.rgba[at + 1] & 0xe0) << 8) | (pixels.rgba[at + 2] & 0xe0));
      if (seen.size >= 3) return seen.size;
    }
  }
  return seen.size;
}

/** Where a relationship of a Word document leads: the target of the one a picture names by its id. */
function relationship(links: string, id: string): string | null {
  for (const tag of links.match(/<Relationship\b[^>]*>/g) ?? []) {
    if (!new RegExp(`\\bId="${id}"`).test(tag)) continue;
    const target = unescapeXml(/\bTarget="([^"]*)"/.exec(tag)?.[1] ?? "");
    return target || null;
  }
  return null;
}

/** The portrait a Word file shows: the first picture in its document that is the size a portrait is printed in, as the file holds it. Null where there is none. */
export function pictureInDocx(bytes: Uint8Array): Picture | null {
  let entries: Map<string, Uint8Array>;
  try {
    entries = readZip(bytes);
  } catch {
    return null;
  }
  const document = entries.get("word/document.xml");
  const relations = entries.get("word/_rels/document.xml.rels");
  if (!document || !relations) return null;
  const links = new TextDecoder().decode(relations);
  for (const drawing of new TextDecoder().decode(document).match(/<w:drawing>[\s\S]*?<\/w:drawing>/g) ?? []) {
    // A picture's size comes in the document's units, 12,700 to a point.
    const extent = /<(?:\w+:)?extent\b[^>]*>/.exec(drawing)?.[0] ?? "";
    const across = Number(/\bcx="(\d+)"/.exec(extent)?.[1] ?? 0) / 12700;
    const down = Number(/\bcy="(\d+)"/.exec(extent)?.[1] ?? 0) / 12700;
    const ratio = across / down;
    const id = /\bembed="([^"]+)"/.exec(drawing)?.[1];
    const target = id ? relationship(links, id) : null;
    // A part is named from the document's own folder, or from the file's root with a slash, or a folder up.
    const part = target ? (target.startsWith("/") ? target.slice(1) : target.startsWith("../") ? target.slice(3) : `word/${target}`) : "";
    const kind = /^\.?jpe?g$/.test(part.slice(part.lastIndexOf("."))) ? "jpeg" : part.endsWith(".png") ? "png" : null;
    const held = kind ? entries.get(part) : undefined;
    if (!kind || !held || Math.min(across, down) < 40 || Math.max(across, down) > 400 || ratio < 0.5 || ratio > 1.6) continue;
    return { kind, bytes: held };
  }
  return null;
}
