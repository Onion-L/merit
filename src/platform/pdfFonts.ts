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

export type Weight = 400 | 500 | 600 | 700;

export function weightOf(weight: number): Weight {
  return weight < 450 ? 400 : weight < 550 ? 500 : weight < 650 ? 600 : 700;
}

interface Source {
  key: string;
  url: string;
  weight: Weight;
}

const inter: Record<Weight, string> = { 400: interRegular, 500: interMedium, 600: interSemiBold, 700: interBold };

function sourceOf(family: string, weight: number): Source {
  const bucket = weightOf(weight);
  if (/georgia/i.test(family)) return serif("gelasio", bucket < 600 ? 400 : 700, gelasioRegular, gelasioBold);
  if (/times/i.test(family)) return serif("tinos", bucket < 600 ? 400 : 700, tinosRegular, tinosBold);
  return { key: `inter-${bucket}`, url: inter[bucket], weight: bucket };
}

function serif(name: string, weight: Weight, regular: string, bold: string): Source {
  return { key: `${name}-${weight}`, url: weight === 700 ? bold : regular, weight };
}

const hanSource: Source = { key: "han", url: notoSans, weight: 400 };

const files = new Map<string, Promise<TrueTypeFont>>();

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
    void file.catch(() => files.delete(url));
  }
  return file;
}

export class Typeface {
  readonly kerning: Kerning;
  private readonly glyphs: number[] = [];
  private readonly characters: number[] = [];

  constructor(
    readonly font: TrueTypeFont,
    readonly key: string,
    readonly weight: Weight,
  ) {
    this.kerning = kerningOf(font);
  }

  use(code: number): number {
    const glyph = this.font.glyph(code);
    if (glyph && !this.glyphs.includes(glyph)) {
      this.glyphs.push(glyph);
      this.characters.push(code);
    }
    return glyph;
  }

  em(glyph: number): number {
    return this.font.advance(glyph) / this.font.unitsPerEm;
  }

  order(): readonly number[] {
    return this.glyphs;
  }

  character(index: number): number {
    return this.characters[index];
  }

  codes(): readonly number[] {
    return this.characters;
  }
}

export type Piece =
  | { kind: "glyph"; face: Typeface; glyph: number; em: number; thickened: boolean }
  | { kind: "picture"; code: number; width: number };

export interface Picture {
  code: number;
  family: string;
  size: number;
  weight: number;
  italic: boolean;
  color: string;
}

export class TypeSetter {
  private readonly faces = new Map<string, Promise<Typeface>>();
  private readonly chains = new Map<string, Typeface[]>();
  private readonly solved = new Map<string, Piece | null>();
  private readonly pictures = new Map<string, Picture>();
  private han: Promise<Typeface> | null = null;

  constructor(private readonly measurer: Measurer) {}

  async load(items: readonly TextItem[]): Promise<void> {
    let lacking = false;
    for (const item of items) {
      const chain = await this.chain(item.face);
      for (const char of characters(item.text)) {
        if (!chain.some((face) => face.font.glyph(char.codePointAt(0)!))) lacking = true;
      }
    }
    if (!lacking) return;
    this.han = this.face(hanSource);
    await this.han;
    for (const chain of this.chains.values()) chain.push(await this.han);
  }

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

  pictureId(piece: Extract<Piece, { kind: "picture" }>, face: Face, color: string): string {
    const id = `${keyOf(face)}:${piece.code}:${face.size}:${color}`;
    this.pictures.set(id, { code: piece.code, family: face.family, size: face.size, weight: face.weight, italic: face.italic === true, color });
    return id;
  }

  pictureList(): [string, Picture][] {
    return [...this.pictures.entries()];
  }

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

export function characters(value: string): string[] {
  return Array.from(typeof value.normalize === "function" ? value.normalize("NFC") : value);
}
