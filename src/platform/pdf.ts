// A resume's pages as a PDF: what is sent to employers. The same items the
// preview shows, at the same places, with every text in a font written into
// the file with only its characters — so the pages read the same on every
// machine, and the text in them can be found, copied and read by the
// systems that sort applications.
import { OffscreenCanvas } from "nsh";
import { deflateSync } from "zlib";
import type { FillItem, ImageItem, Item, Page, RuleItem, TextItem } from "../layout/document";
import { baselineOf } from "../layout/measure";
import type { Measurer } from "../layout/measure";
import { roundedPath } from "../layout/paint";
import { coverIn } from "../layout/picture";
import { TypeSetter } from "./pdfFonts";
import type { Picture, Typeface } from "./pdfFonts";
import { decodePng } from "./png";
import type { Pixels } from "./png";

/** Pixels a point in the pictures: three times the page's points is sharp in print and on any screen. */
const PICTURE_SCALE = 3;
/** The most pixels a side of a portrait is written with: what was picked is smaller than this, as a rule. */
const IMAGE_LIMIT = 960;
/** A synthetic slant, for an italic the app has no font of: twelve degrees. */
const SLANT = 0.21;

/** The pages as a PDF file. Rejects when a font could not be read or a picture could not be drawn. `beside` is what the file says of itself beside its pages, as the app's envelope (D32). */
export async function exportPdf(pages: readonly Page[], measurer: Measurer, title: string, beside?: unknown): Promise<Uint8Array> {
  const setter = new TypeSetter(measurer);
  await setter.load(pages.flatMap((page) => page.items.filter((item): item is TextItem => item.kind === "text")));

  // Every page is placed first: the fonts and the pictures it names are written once all of them are known.
  const placed = pages.map((page) => page.items.map((item) => place(item, setter, measurer)));
  const pdf = new Pdf();
  const names = new Names(pdf, setter, measurer);
  await names.write(placed.flat());

  const pageNumbers = pages.map(() => pdf.reserve());
  pages.forEach((page, index) => {
    const out = placed[index].map((item) => draw(item, names, page.height));
    const contents = pdf.stream("/Filter /FlateDecode", deflateSync(new TextEncoder().encode(out.join("\n"))));
    const links = page.items.filter((item): item is TextItem => item.kind === "text" && !!item.link);
    pdf.set(
      pageNumbers[index],
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] /Resources ${names.resources} 0 R /Contents ${contents} 0 R${links.length ? ` /Annots [${links.map((item) => link(item, page.height)).join(" ")}]` : ""} >>`,
    );
  });
  pdf.set(3, `<< /Title ${textString(title)} /Producer (merit) /Creator (merit) /CreationDate (${today()})${meritOf(beside)} >>`);
  pdf.set(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageNumbers.map((n) => `${n} 0 R`).join(" ")}] >>`);
  pdf.set(1, `<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>`);
  return pdf.build();
}

/** A number as a PDF writes it: three places at most, no trailing zeros. */
function num(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** What the file says beside its pages, as one hex string the Info dictionary may hold: the JSON's bytes, two characters each, so no mark of it needs a way out of a string. Nothing when there is nothing to say. */
function meritOf(beside: unknown): string {
  if (typeof beside !== "object" || beside === null) return "";
  let hex = "";
  for (const byte of new TextEncoder().encode(JSON.stringify(beside))) hex += byte.toString(16).padStart(2, "0");
  return ` /Merit <${hex}>`;
}

/** A color as the pages write it — `#rgb`, `#rrggbb` or `#rrggbbaa` — as red, green, blue and how opaque it is, from 0 to 1. */
function colorOf(color: string): [number, number, number, number] {
  let text = color.trim().replace(/^#/, "");
  if (text.length === 3 || text.length === 4) text = [...text].map((char) => char + char).join("");
  const value = Number.parseInt(text, 16);
  if ((text.length !== 6 && text.length !== 8) || !Number.isFinite(value)) return [0, 0, 0, 1];
  const channel = (at: number) => ((value >> at) & 0xff) / 255;
  return text.length === 8 ? [channel(24), channel(16), channel(8), channel(0)] : [channel(16), channel(8), channel(0), 1];
}

/** A text as a PDF text string: UTF-16 with its mark, in hex. */
function textString(text: string): string {
  let out = "<FEFF";
  for (let n = 0; n < text.length; n++) out += text.charCodeAt(n).toString(16).padStart(4, "0");
  return `${out}>`;
}

/** A text between parentheses, as a PDF writes it: what means something there is escaped, and the rest of its bytes go as octal. */
function literal(text: string): string {
  let out = "(";
  for (const byte of new TextEncoder().encode(text)) {
    const char = String.fromCharCode(byte);
    out += byte < 32 || byte > 126 || char === "(" || char === ")" || char === "\\" ? `\\${byte.toString(8).padStart(3, "0")}` : char;
  }
  return `${out})`;
}

/** When the file was made, as a PDF writes it. */
function today(): string {
  const now = new Date();
  const pair = (n: number) => String(n).padStart(2, "0");
  // Without a zone, the time is the machine's own.
  return `D:${now.getFullYear()}${pair(now.getMonth() + 1)}${pair(now.getDate())}${pair(now.getHours())}${pair(now.getMinutes())}${pair(now.getSeconds())}`;
}

/** Glyphs in one font, set one after the other: where the first starts (from the text's left edge, before it is fitted) and how far each after it moves back. */
interface Run {
  kind: "run";
  face: Typeface;
  glyphs: number[];
  at: number;
  /** In thousandths of the size: the kerning of each pair, and the tracking. */
  shifts: number[];
  /** Set bolder than its font file: the outline is stroked as well as filled. */
  thickened: boolean;
}

/** A character drawn as a picture: which one, and where it starts. */
interface PlacedPicture {
  kind: "picture";
  id: string;
  at: number;
}

/** An item as the PDF draws it. */
type Placed =
  | { kind: "text"; item: TextItem; baseline: number; /** How wide the PDF's fonts are drawn for each point the preview's measured. */ fit: number; parts: (Run | PlacedPicture)[] }
  | { kind: "image"; item: ImageItem }
  | { kind: "shape"; item: RuleItem | FillItem };

/** Places an item: its text in glyphs of the app's fonts, in runs that add up to the width the preview measured for it. */
function place(item: Item, setter: TypeSetter, measurer: Measurer): Placed {
  if (item.kind === "image") return { kind: "image", item };
  if (item.kind !== "text") return { kind: "shape", item };
  const size = item.face.size;
  const tracking = item.face.tracking ?? 0;
  const parts: (Run | PlacedPicture)[] = [];
  let at = 0;
  let run: Run | null = null;
  let last = 0;
  for (const piece of setter.pieces(item.text, item.face)) {
    if (piece.kind === "picture") {
      const id = setter.pictureId(piece, item.face, item.color);
      parts.push({ kind: "picture", id, at });
      at += piece.width;
      run = null;
      continue;
    }
    // Two letters next to each other in one font are set as close as the font sets them.
    const kern = run === null ? 0 : run.face.kerning.get(last, piece.glyph);
    if (run === null || run.face !== piece.face) {
      run = { kind: "run", face: piece.face, glyphs: [], at, shifts: [], thickened: piece.thickened };
      parts.push(run);
    } else run.shifts.push(-((kern * 1000) / piece.face.font.unitsPerEm) - (tracking * 1000) / size);
    run.glyphs.push(piece.glyph);
    last = piece.glyph;
    at += piece.em * size + (kern * size) / piece.face.font.unitsPerEm + tracking;
  }
  // The preview measured the text in the machine's own fonts; the PDF's fonts are drawn to the width it found.
  const fit = at > 0 ? Math.min(1.5, Math.max(0.5, item.width / at)) : 1;
  return { kind: "text", item, baseline: baselineOf(measurer, item.face, item.y, item.height), fit, parts };
}

/** The operators that draw an item. Coordinates run from the page's bottom left; the preview's run from its top left. */
function draw(placed: Placed, names: Names, pageHeight: number): string {
  if (placed.kind === "image") {
    const { x, y, width, height } = placed.item;
    return `q\n${num(width)} 0 0 ${num(height)} ${num(x)} ${num(pageHeight - y - height)} cm /${names.image(placed.item)} Do\nQ`;
  }
  const { x, y, width, height, color } = placed.item;
  const [r, g, b, a] = colorOf(color);
  const out = ["q"];
  if (a < 1) out.push(`/${names.opacity(a)} gs`);
  out.push(`${num(r)} ${num(g)} ${num(b)} rg`);
  if (placed.kind === "shape") {
    out.push(rectangle(x, y, width, height, placed.item.radius, pageHeight));
  } else {
    const face = placed.item.face;
    const top = pageHeight - placed.baseline;
    let text = false;
    for (const part of placed.parts) {
      if (part.kind === "picture") {
        // A picture is not drawn inside a text object: the text ends, the picture is placed, and the text starts again.
        if (text) out.push("ET");
        text = false;
        const picture = names.picture(part.id);
        const left = x + (part.at + picture.dx) * placed.fit;
        out.push(`${num(picture.width * placed.fit)} 0 0 ${num(picture.height)} ${num(left)} ${num(top + picture.dy)} cm /${picture.name} Do`);
        continue;
      }
      if (!text) out.push("BT");
      text = true;
      if (part.thickened) out.push("2 Tr", `${num(face.size / 26)} w`, `${num(r)} ${num(g)} ${num(b)} RG`);
      out.push(`/${names.font(part.face)} ${num(face.size)} Tf`, `${num(placed.fit * 100)} Tz`, `1 0 ${face.italic ? num(SLANT) : 0} 1 ${num(x + part.at * placed.fit)} ${num(top)} Tm`, show(part, names));
      if (part.thickened) out.push("0 Tr");
    }
    if (text) out.push("ET");
    if (placed.item.underline) {
      const thickness = Math.max(0.5, face.size / 14);
      out.push(`${num(x)} ${num(top - 0.8 - thickness)} ${num(width)} ${num(thickness)} re f`);
    }
  }
  out.push("Q");
  return out.join("\n");
}

/** A run's glyphs as a PDF shows them: two bytes each, with the moves between them that set them as their font does. */
function show(run: Run, names: Names): string {
  const codes = run.glyphs.map((glyph) => names.code(run.face, glyph));
  if (run.shifts.every((shift) => shift === 0)) return `[<${codes.join("")}>] TJ`;
  const parts = [`<${codes[0]}>`];
  codes.slice(1).forEach((code, n) => parts.push(num(run.shifts[n]), `<${code}>`));
  return `[${parts.join(" ")}] TJ`;
}

/** A filled rectangle, with rounded corners where it has them. */
function rectangle(x: number, top: number, width: number, height: number, radius: number, pageHeight: number): string {
  const bottom = pageHeight - top - height;
  const upper = pageHeight - top;
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (r === 0) return `${num(x)} ${num(bottom)} ${num(width)} ${num(height)} re f`;
  // A corner is a curve with its controls a little along each side.
  const k = 0.4477 * r;
  const right = x + width;
  return [
    `${num(x + r)} ${num(bottom)} m`,
    `${num(right - r)} ${num(bottom)} l`,
    `${num(right - k)} ${num(bottom)} ${num(right)} ${num(bottom + k)} ${num(right)} ${num(bottom + r)} c`,
    `${num(right)} ${num(upper - r)} l`,
    `${num(right)} ${num(upper - k)} ${num(right - k)} ${num(upper)} ${num(right - r)} ${num(upper)} c`,
    `${num(x + r)} ${num(upper)} l`,
    `${num(x + k)} ${num(upper)} ${num(x)} ${num(upper - k)} ${num(x)} ${num(upper - r)} c`,
    `${num(x)} ${num(bottom + r)} l`,
    `${num(x)} ${num(bottom + k)} ${num(x + k)} ${num(bottom)} ${num(x + r)} ${num(bottom)} c`,
    "f",
  ].join(" ");
}

/** A link over a text, to where the text leads. */
function link(item: TextItem, pageHeight: number): string {
  return `<< /Type /Annot /Subtype /Link /Rect [${num(item.x)} ${num(pageHeight - item.y - item.height)} ${num(item.x + item.width)} ${num(pageHeight - item.y)}] /Border [0 0 0] /A << /S /URI /URI ${literal(item.link ?? "")} >> >>`;
}

/** A picture in the file: its name in the pages, the object that holds it, its size in points, and where it sits beside the place it is drawn for. */
interface Image {
  name: string;
  ref: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
}

/** What the pages name: the fonts, the pictures, the degrees of opacity. All are written after every page has asked for its own. */
class Names {
  resources = 0;
  private readonly fonts = new Map<Typeface, string>();
  private readonly numbers = new Map<Typeface, ReadonlyMap<number, number>>();
  private readonly images = new Map<string, Image>();
  private readonly opacities = new Map<string, string>();

  constructor(
    private readonly pdf: Pdf,
    private readonly setter: TypeSetter,
    private readonly measurer: Measurer,
  ) {}

  /** A font's name in the pages. */
  font(face: Typeface): string {
    let name = this.fonts.get(face);
    if (!name) {
      name = `F${this.fonts.size + 1}`;
      this.fonts.set(face, name);
    }
    return name;
  }

  /** A glyph's two bytes in the pages: its number in the font written to the file. */
  code(face: Typeface, glyph: number): string {
    return (this.numbers.get(face)?.get(glyph) ?? 0).toString(16).padStart(4, "0");
  }

  /** A portrait's name in the pages, by the item that draws it. */
  image(item: ImageItem): string {
    return this.entry(`item:${item.src}`).name;
  }

  /** The entry a picture is written under, made the first time it is asked for. */
  private entry(key: string): Image {
    let image = this.images.get(key);
    if (!image) {
      image = { name: `Im${this.images.size + 1}`, ref: 0, width: 0, height: 0, dx: 0, dy: 0 };
      this.images.set(key, image);
    }
    return image;
  }

  /** Where a picture sits beside the place it is drawn for. */
  picture(id: string): Image {
    return this.images.get(`picture:${id}`)!;
  }

  /** The graphics state that draws at this opacity. */
  opacity(alpha: number): string {
    const key = num(alpha);
    let name = this.opacities.get(key);
    if (!name) {
      name = `GS${this.opacities.size + 1}`;
      this.opacities.set(key, name);
    }
    return name;
  }

  /** Draws the pictures and the portraits, writes the fonts, and the resources that name them all. */
  async write(placed: readonly Placed[]): Promise<void> {
    const drawn: Promise<void>[] = [];
    for (const [id, picture] of this.setter.pictureList()) drawn.push(this.drawPicture(id, picture));
    for (const item of placed) {
      if (item.kind === "image") drawn.push(this.drawPortrait(item.item));
    }
    await Promise.all(drawn);
    // What is drawn see-through is named before the pages are drawn, as the page that names it is written first.
    for (const item of placed) {
      if (item.kind !== "image" && colorOf(item.item.color)[3] < 1) this.opacity(colorOf(item.item.color)[3]);
    }
    const fonts = this.setter.used().map((face, index) => {
      const written = writeFont(this.pdf, face, index);
      this.numbers.set(face, written.numbers);
      return { name: this.font(face), ref: written.ref };
    });
    const images = [...this.images.values()].map((image) => `/${image.name} ${image.ref} 0 R`);
    const states = [...this.opacities].map(([alpha, name]) => `/${name} ${this.pdf.add(`<< /Type /ExtGState /ca ${alpha} >>`)} 0 R`);
    this.resources = this.pdf.add(`<< /Font << ${fonts.map((font) => `/${font.name} ${font.ref} 0 R`).join(" ")} >> /XObject << ${images.join(" ")} >> /ExtGState << ${states.join(" ")} >> >>`);
  }

  /** A character no font of the app has, drawn as the preview draws it. */
  private async drawPicture(id: string, picture: Picture): Promise<void> {
    const char = String.fromCodePoint(picture.code);
    const face = { family: picture.family, size: picture.size, weight: picture.weight, italic: picture.italic, tracking: 0 };
    const metrics = this.measurer.metrics(char, face);
    // Room around the character for what overhangs its box: the tail of a `j`, the mark of a `´`.
    const margin = Math.ceil(face.size * 0.35);
    const width = Math.ceil(metrics.width + margin * 2);
    const height = Math.ceil(metrics.ascent + metrics.descent + margin * 2);
    const canvas = new OffscreenCanvas(width, height);
    const cx = canvas.getContext("2d");
    cx.fillStyle = picture.color;
    cx.font = this.measurer.font(face);
    cx.textBaseline = "alphabetic";
    cx.fillText(char, margin, margin + metrics.ascent);
    this.set(`picture:${id}`, await rendered(canvas, PICTURE_SCALE), width, height, -margin, -metrics.descent - margin);
  }

  /** A portrait, clipped to its rounded corners as the preview clips it. */
  private async drawPortrait(item: ImageItem): Promise<void> {
    const canvas = new OffscreenCanvas(item.width, item.height);
    const cx = canvas.getContext("2d");
    if (item.radius > 0) {
      roundedPath(cx, 0, 0, item.width, item.height, item.radius);
      cx.clip();
    }
    // The centered piece, where the picture's own size can be read, else the whole of it as it was drawn.
    const piece = coverIn(item.src, item.width, item.height);
    if (piece) cx.drawImage(item.src, piece.x, piece.y, piece.width, piece.height, 0, 0, item.width, item.height);
    else cx.drawImage(item.src, 0, 0, item.width, item.height);
    const pixels = await rendered(canvas, Math.min(PICTURE_SCALE, IMAGE_LIMIT / Math.max(item.width, item.height)));
    this.image(item);
    this.set(`item:${item.src}`, pixels, item.width, item.height, 0, 0);
  }

  private set(key: string, pixels: Pixels, width: number, height: number, dx: number, dy: number): void {
    const image = this.entry(key);
    image.ref = writeImage(this.pdf, pixels);
    image.width = width;
    image.height = height;
    image.dx = dx;
    image.dy = dy;
  }
}

/** What a canvas drew, as pixels. */
async function rendered(canvas: OffscreenCanvas, scale: number): Promise<Pixels> {
  const blob = await canvas.convertToBlob({ type: "image/png", scale });
  return decodePng(new Uint8Array(await blob.arrayBuffer()));
}

/** The names the app's fonts go by in a PDF. */
const FONT_NAMES: Record<string, string> = {
  "inter-400": "Inter-Regular",
  "inter-500": "Inter-Medium",
  "inter-600": "Inter-SemiBold",
  "inter-700": "Inter-Bold",
  "gelasio-400": "Gelasio-Regular",
  "gelasio-700": "Gelasio-Bold",
  "tinos-400": "Tinos-Regular",
  "tinos-700": "Tinos-Bold",
  han: "NotoSansSC-Regular",
};

/**
 * Writes a font as the PDF holds it: its file with only the glyphs the pages
 * use, and the way from each back to its character. Gives the object's
 * number, and each glyph's number in the file: a composite's parts have
 * numbers too, so the glyphs of a page are named by these and not by their
 * order of first use.
 */
function writeFont(pdf: Pdf, face: Typeface, index: number): { ref: number; numbers: ReadonlyMap<number, number> } {
  const units = face.font.unitsPerEm;
  /** Font units as thousandths of an em, the measure a PDF keeps a font's in. */
  const em = (unitsValue: number) => Math.round((unitsValue * 1000) / units);
  // A font written with some of its glyphs is a new font, named with a tag that says so.
  const name = `MERIT${String.fromCharCode(65 + (index % 26))}+${FONT_NAMES[face.key] ?? "Font"}`;
  const written = face.font.subset(face.order(), face.codes());
  const file = pdf.stream(`/Length1 ${written.file.length} /Filter /FlateDecode`, deflateSync(written.file));
  const descriptor = pdf.add(
    `<< /Type /FontDescriptor /FontName /${name} /Flags ${4 | (face.font.italic ? 16 : 0)} /FontBBox [${face.font.bounds.map(em).join(" ")}] /ItalicAngle ${num(face.font.italicAngle)} /Ascent ${em(face.font.ascent)} /Descent ${em(face.font.descent)} /CapHeight ${em(face.font.capHeight)} /StemV ${Math.round(20 + face.weight / 5)} /FontFile2 ${file} 0 R >>`,
  );
  // From glyph 1: glyph 0, the one for what is missing, takes the default width above.
  const widths = [...written.numbers.keys()].slice(1).map((glyph) => em(face.font.advance(glyph)));
  const descendant = pdf.add(
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW 500 /W [1 [${widths.join(" ")}]] /CIDToGIDMap /Identity >>`,
  );
  const table = pdf.stream("", new TextEncoder().encode(charactersOf(face, written.numbers)));
  const ref = pdf.add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${descendant} 0 R] /ToUnicode ${table} 0 R >>`);
  return { ref, numbers: written.numbers };
}

/** The table from each glyph of a written font back to its character, so the text of the pages can be found and copied. */
function charactersOf(face: Typeface, numbers: ReadonlyMap<number, number>): string {
  const lines = [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
  ];
  const used = face.order();
  for (let at = 0; at < used.length; at += 100) {
    const block = used.slice(at, at + 100);
    lines.push(`${block.length} beginbfchar`);
    block.forEach((glyph, n) => lines.push(`<${numbers.get(glyph)!.toString(16).padStart(4, "0")}> <${face.character(at + n).toString(16).padStart(4, "0")}>`));
    lines.push("endbfchar");
  }
  lines.push("endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end");
  return `${lines.join("\n")}\n`;
}

/** Writes an image: its colors, and apart from them its transparency, where it has any. */
function writeImage(pdf: Pdf, pixels: Pixels): number {
  const count = pixels.width * pixels.height;
  const colors = new Uint8Array(count * 3);
  const alpha = new Uint8Array(count);
  let clear = false;
  for (let n = 0; n < count; n++) {
    colors[n * 3] = pixels.rgba[n * 4];
    colors[n * 3 + 1] = pixels.rgba[n * 4 + 1];
    colors[n * 3 + 2] = pixels.rgba[n * 4 + 2];
    alpha[n] = pixels.rgba[n * 4 + 3];
    if (alpha[n] !== 255) clear = true;
  }
  const mask = clear ? pdf.stream(`/Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode`, deflateSync(alpha)) : 0;
  return pdf.stream(
    `/Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${mask ? ` /SMask ${mask} 0 R` : ""} /Filter /FlateDecode`,
    deflateSync(colors),
  );
}

const HEADER = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);

/** A PDF file being written: its objects, by number. The first is the catalog, the second its pages, the third what it says of itself. */
class Pdf {
  private readonly bodies: (string | Uint8Array)[][] = [];

  constructor() {
    this.reserve();
    this.reserve();
    this.reserve();
  }

  /** Writes an object, and gives its number. */
  add(...body: (string | Uint8Array)[]): number {
    this.bodies.push(body);
    return this.bodies.length;
  }

  /** Takes a number for an object to be written later, once what it refers to is known. */
  reserve(): number {
    return this.add("");
  }

  /** Writes the object that took a number. */
  set(number: number, ...body: (string | Uint8Array)[]): void {
    this.bodies[number - 1] = body;
  }

  /** An object that holds a stream, as a PDF calls a block of bytes: `attributes` before its length. */
  stream(attributes: string, data: Uint8Array): number {
    return this.add(`<< ${attributes} /Length ${data.length} >>\nstream\n`, data, "\nendstream");
  }

  /** The file. */
  build(): Uint8Array {
    const encoder = new TextEncoder();
    const pieces: Uint8Array[] = [];
    const starts: number[] = [];
    let length = 0;
    const push = (part: string | Uint8Array): void => {
      const bytes = typeof part === "string" ? encoder.encode(part) : part;
      pieces.push(bytes);
      length += bytes.length;
    };
    push(HEADER);
    this.bodies.forEach((body, n) => {
      starts[n] = length;
      push(`${n + 1} 0 obj\n`);
      body.forEach(push);
      push("\nendobj\n");
    });
    // The table of where each object starts, from the end of the file.
    const table = length;
    let xref = `xref\n0 ${this.bodies.length + 1}\n0000000000 65535 f \n`;
    for (const start of starts) xref += `${String(start).padStart(10, "0")} 00000 n \n`;
    push(xref);
    push(`trailer\n<< /Size ${this.bodies.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
    const file = new Uint8Array(length);
    let at = 0;
    for (const piece of pieces) {
      file.set(piece, at);
      at += piece.length;
    }
    return file;
  }
}
