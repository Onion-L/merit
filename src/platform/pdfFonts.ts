// The fonts a PDF is written in. A PDF carries its fonts with it, so its
// pages read the same on every machine: these are the app's own font files,
// read when a resume is exported and cut down to the characters it uses. A
// character the chosen font has no glyph for — Chinese in Inter, say — is
// set in the next font that has one, and one no font of the app has is
// drawn as a picture of what the preview shows.
import { inflateSync } from "zlib";
import type { Face, TextItem } from "../layout/document";
import type { Measurer } from "../layout/measure";
import { kerningOf } from "./kerning";
import type { Kerning } from "./kerning";
import { TrueTypeFont } from "./truetype";
import interRegular from "../../assets/fonts/pdf/Inter-Regular.ttf.z?url";
import interMedium from "../../assets/fonts/pdf/Inter-Medium.ttf.z?url";
import interSemiBold from "../../assets/fonts/pdf/Inter-SemiBold.ttf.z?url";
import interBold from "../../assets/fonts/pdf/Inter-Bold.ttf.z?url";
import gelasioRegular from "../../assets/fonts/pdf/Gelasio-Regular.ttf.z?url";
import gelasioBold from "../../assets/fonts/pdf/Gelasio-Bold.ttf.z?url";
import tinosRegular from "../../assets/fonts/pdf/Tinos-Regular.ttf.z?url";
import tinosBold from "../../assets/fonts/pdf/Tinos-Bold.ttf.z?url";
import notoSans from "../../assets/fonts/pdf/NotoSansSC.ttf.z?url";

/** The weights the app's Latin fonts come in. */
export type Weight = 400 | 500 | 600 | 700;

/** The weight of the app's fonts closest to a text's. */
export function weightOf(weight: number): Weight {
  return weight < 450 ? 400 : weight < 550 ? 500 : weight < 650 ? 600 : 700;
}

/** One of the app's font files. */
interface Source {
  key: string;
  url: string;
  /** The weight the file holds: text set bolder than it is thickened. */
  weight: Weight;
}

const inter: Record<Weight, string> = { 400: interRegular, 500: interMedium, 600: interSemiBold, 700: interBold };

/**
 * The app's font that answers to a text's family. Georgia and Times have
 * fonts drawn to their measures (Gelasio, Tinos); the system fonts of each
 * machine — the Mac's own, for `system-ui`, Helvetica, Avenir — are not the
 * app's to give away, so Inter stands in for them, as the closest.
 */
function sourceOf(family: string, weight: number): Source {
  const bucket = weightOf(weight);
  if (/georgia/i.test(family)) return serif("gelasio", bucket < 600 ? 400 : 700, gelasioRegular, gelasioBold);
  if (/times/i.test(family)) return serif("tinos", bucket < 600 ? 400 : 700, tinosRegular, tinosBold);
  return { key: `inter-${bucket}`, url: inter[bucket], weight: bucket };
}

function serif(name: string, weight: Weight, regular: string, bold: string): Source {
  return { key: `${name}-${weight}`, url: weight === 700 ? bold : regular, weight };
}

/** The font that holds the Chinese characters, the kana and the full-width forms. */
const hanSource: Source = { key: "han", url: notoSans, weight: 400 };

const files = new Map<string, Promise<TrueTypeFont>>();

/** A font file of the app, read once. It ships compressed, and is cut down when written. */
function read(url: string): Promise<TrueTypeFont> {
  let file = files.get(url);
  if (!file) {
    file = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`The font file could not be read (${response.status}).`);
        return response.arrayBuffer();
      })
      .then((buffer) => new TrueTypeFont(inflateSync(new Uint8Array(buffer))));
    files.set(url, file);
    // A file that could not be read is not remembered: the next export tries again.
    void file.catch(() => files.delete(url));
  }
  return file;
}

/** One font as a PDF uses it: its glyphs, and the characters each was chosen for. */
export class Typeface {
  readonly kerning: Kerning;
  private readonly glyphs: number[] = [];
  private readonly characters: number[] = [];

  constructor(
    readonly font: TrueTypeFont,
    readonly key: string,
    /** The weight the file holds: text set bolder than it is thickened. */
    readonly weight: Weight,
  ) {
    this.kerning = kerningOf(font);
  }

  /** The glyph of a character, 0 when the font has none. A glyph found is kept, for the font written to the PDF. */
  use(code: number): number {
    const glyph = this.font.glyph(code);
    if (glyph && !this.glyphs.includes(glyph)) {
      this.glyphs.push(glyph);
      this.characters.push(code);
    }
    return glyph;
  }

  /** A glyph's advance, in ems. */
  em(glyph: number): number {
    return this.font.advance(glyph) / this.font.unitsPerEm;
  }

  /** The glyphs to write, in the order the PDF numbers them. */
  order(): readonly number[] {
    return this.glyphs;
  }

  /** The character a glyph of the PDF's font writes. */
  character(index: number): number {
    return this.characters[index];
  }

  /** The characters of the glyphs, in their order. */
  codes(): readonly number[] {
    return this.characters;
  }
}

/** How one character of a text is set: a glyph of a font, or a picture of what the preview shows. */
export type Piece =
  | { kind: "glyph"; face: Typeface; glyph: number; /** The glyph's advance, in ems. */ em: number; /** Set bolder than the file: the outline is stroked as well as filled. */ thickened: boolean }
  | { kind: "picture"; code: number; /** The character's advance, in points. */ width: number };

/** What a picture of a character is drawn with: the character, and the text it is in. */
export interface Picture {
  code: number;
  family: string;
  size: number;
  weight: number;
  italic: boolean;
  /** The text's color, as a `#rrggbb` or `#rrggbbaa` string. */
  color: string;
}

/** Places a document's text in the app's fonts. */
export class TypeSetter {
  private readonly faces = new Map<string, Promise<Typeface>>();
  private readonly chains = new Map<string, Typeface[]>();
  private readonly solved = new Map<string, Piece | null>();
  private readonly pictures = new Map<string, Picture>();
  private han: Promise<Typeface> | null = null;

  constructor(private readonly measurer: Measurer) {}

  /** Reads the fonts a document's text needs, before any of it is placed: those it is set in, and the one for the characters they lack. */
  async load(items: readonly TextItem[]): Promise<void> {
    let lacking = false;
    for (const item of items) {
      const chain = await this.chain(item.face);
      for (const char of characters(item.text)) {
        if (!chain.some((face) => face.font.glyph(char.codePointAt(0)!))) lacking = true;
      }
    }
    if (!lacking) return;
    // Characters outside the Latin fonts: read the font that holds the Chinese ones too, and add it to what is tried.
    this.han = this.face(hanSource);
    await this.han;
    for (const chain of this.chains.values()) chain.push(await this.han);
  }

  /** How a text is set, character by character. */
  pieces(value: string, face: Face): Piece[] {
    const chain = this.chains.get(keyOf(face)) ?? [];
    const out: Piece[] = [];
    for (const char of characters(value)) {
      const code = char.codePointAt(0)!;
      const id = `${keyOf(face)}:${code}`;
      let piece = this.solved.get(id);
      if (piece === undefined) {
        piece = this.find(chain, code, face);
        this.solved.set(id, piece);
      }
      if (piece) out.push(piece);
      else out.push({ kind: "picture", code, width: this.measurer.width(char, { ...face, tracking: 0 }) });
    }
    return out;
  }

  /** Names the picture a piece of text needs, and keeps what it is drawn with. */
  pictureId(piece: Extract<Piece, { kind: "picture" }>, face: Face, color: string): string {
    const id = `${keyOf(face)}:${piece.code}:${face.size}:${color}`;
    this.pictures.set(id, { code: piece.code, family: face.family, size: face.size, weight: face.weight, italic: face.italic === true, color });
    return id;
  }

  /** The pictures to draw, by name. */
  pictureList(): [string, Picture][] {
    return [...this.pictures.entries()];
  }

  /** Every font used, for the PDF to write. */
  used(): Typeface[] {
    const out: Typeface[] = [];
    for (const chain of this.chains.values()) {
      for (const face of chain) if (face.order().length > 0 && !out.includes(face)) out.push(face);
    }
    return out;
  }

  private find(chain: Typeface[], code: number, face: Face): Piece | null {
    for (const candidate of chain) {
      const glyph = candidate.use(code);
      if (!glyph) continue;
      return { kind: "glyph", face: candidate, glyph, em: candidate.em(glyph), thickened: weightOf(face.weight) >= 600 && candidate.weight < 600 };
    }
    return null;
  }

  /** The fonts that may hold a text's characters, in the order they are tried. */
  private async chain(face: Face): Promise<Typeface[]> {
    const found = this.chains.get(keyOf(face));
    if (found) return found;
    const source = sourceOf(face.family, face.weight);
    const chain = [await this.face(source)];
    if (!source.key.startsWith("inter-")) chain.push(await this.face({ key: `inter-${weightOf(face.weight)}`, url: inter[weightOf(face.weight)], weight: weightOf(face.weight) }));
    if (this.han) chain.push(await this.han);
    this.chains.set(keyOf(face), chain);
    return chain;
  }

  private face(source: Source): Promise<Typeface> {
    let face = this.faces.get(source.key);
    if (!face) {
      face = read(source.url).then((font) => new Typeface(font, source.key, source.weight));
      this.faces.set(source.key, face);
    }
    return face;
  }
}

function keyOf(face: Face): string {
  return `${face.family}|${weightOf(face.weight)}|${face.italic ? "i" : ""}`;
}

/** The characters of a text, each in one form: a letter and the accent after it become the letter with it, as fonts hold them. */
export function characters(value: string): string[] {
  return Array.from(typeof value.normalize === "function" ? value.normalize("NFC") : value);
}
