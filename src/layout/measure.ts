// How wide text is, asked of the platform's own text engine: the one that
// draws it, so a line laid out here is exactly the line the page shows.
import { OffscreenCanvas, signal } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
import { fonts } from "../domain/resume";
import type { Face } from "./document";

export interface TextMetrics {
  width: number;
  /** The font's extent above its baseline. */
  ascent: number;
  /** The font's extent below its baseline. */
  descent: number;
}

const LIMIT = 20_000;

/** A width for when no text engine answers: close enough to lay out, never used for anything that is shown as final. */
function estimate(text: string, face: Face): TextMetrics {
  let units = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (char === " ") units += 0.28;
    else if (/[iIl1.,:;'`|]/.test(char)) units += 0.3;
    else if (/[A-Z]/.test(char)) units += 0.66;
    else if (code < 0x250) units += 0.55;
    else units += 1;
  }
  return { width: units * face.size, ascent: face.size * 0.8, descent: face.size * 0.2 };
}

/** Where a line's baseline sits: the font's extent centered in the line's box, as a browser sets it. */
export function baselineOf(measurer: Measurer, face: Face, top: number, lineHeight: number): number {
  const { ascent, descent } = measurer.metrics("国Mg", face);
  return top + (lineHeight - (ascent + descent)) / 2 + ascent;
}

/** Measures text, remembering each answer: laying a resume out asks for its words many times over. */
export class Measurer {
  private context: CanvasRenderingContext2D | null = null;
  private cache = new Map<string, TextMetrics>();

  constructor() {
    this.renew();
  }

  /** A context of its own. */
  private renew(): void {
    try {
      this.context = new OffscreenCanvas(8, 8).getContext("2d");
    } catch {
      this.context = null;
    }
  }

  /** Whether the platform's text engine answers here. */
  get exact(): boolean {
    return this.context !== null;
  }

  font(face: Face): string {
    return `${face.italic ? "italic " : ""}${face.weight} ${face.size}px ${face.family}`;
  }

  metrics(text: string, face: Face): TextMetrics {
    const key = `${face.italic ? "i" : ""}${face.weight}|${face.size}|${face.family}|${face.tracking ?? 0}|${text}`;
    const known = this.cache.get(key);
    if (known) return known;
    let metrics: TextMetrics;
    if (this.context) {
      this.context.font = this.font(face);
      const measured = this.context.measureText(text);
      // Not every text engine says how far the font reaches (none does on the web): the font's own measure stands in.
      const known = fonts.find((font) => font.family === face.family);
      const ascent = Number.isFinite(measured.fontBoundingBoxAscent) ? (measured.fontBoundingBoxAscent as number) : (known?.ascent ?? 0.8) * face.size;
      const descent = Number.isFinite(measured.fontBoundingBoxDescent) ? (measured.fontBoundingBoxDescent as number) : (known?.descent ?? 0.2) * face.size;
      metrics = { width: measured.width, ascent, descent };
    } else {
      metrics = estimate(text, face);
    }
    if (face.tracking) metrics = { ...metrics, width: metrics.width + face.tracking * [...text].length };
    if (this.cache.size < LIMIT) this.cache.set(key, metrics);
    return metrics;
  }

  width(text: string, face: Face): number {
    return text === "" ? 0 : this.metrics(text, face).width;
  }

  /**
   * Forgets every width it measured, and starts over with a new context: for
   * once the app's fonts are all loaded. A context that asked for a font
   * before it was registered keeps measuring in the font that stood in for it.
   */
  forget(): void {
    this.cache.clear();
    this.renew();
  }
}

/** The one measure the app asks of the text engine; it remembers each answer. */
export const measurer = new Measurer();

/** Changes when the fonts the app ships with are ready to be measured, so that what was laid out is laid out again. */
export const fontVersion = signal(0);

/** A throwaway context, so that asking for a font too early never marks the measurer's own context. */
function probeContext(): CanvasRenderingContext2D | null {
  try {
    return new OffscreenCanvas(8, 8).getContext("2d");
  } catch {
    return null;
  }
}

const PROBE_TEXT = "Il1 Wwm 1089 AW Mail";
/** What Inter, the app's own font, gives for it at 40 points in bold: the same from every text engine that has the font. */
const PROBE_WIDTH = 436.113;

/** Whether the app's own font can be measured here. */
function appFontMeasures(): boolean {
  const context = probeContext();
  if (!context) return false;
  context.font = "700 40px Inter";
  return Math.abs(context.measureText(PROBE_TEXT).width - PROBE_WIDTH) < 0.5;
}

/** Whether a text engine measures here at all: one tells a narrow letter from a wide one; a stand-in that counts characters does not. */
function textEngineMeasures(): boolean {
  const context = probeContext();
  if (!context) return false;
  context.font = "400 40px sans-serif";
  return context.measureText("i".repeat(16)).width !== context.measureText("W".repeat(16)).width;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Waits until the app's own font is loaded, as a browser loads it a moment
 * after the app starts, and then has the measurer start over: what it measured
 * before is measured again. Where no text engine measures, or the font never
 * comes, it stops waiting at `timeout`, and the app lays its pages out with
 * whatever font stands in, which is what it draws with too. Resolves with
 * whether the app's own font can be measured.
 */
export async function settleFonts(options: { timeout?: number; interval?: number } = {}): Promise<boolean> {
  const timeout = options.timeout ?? 4000;
  const interval = options.interval ?? 50;
  const started = Date.now();
  // The first look waits a moment: asking for a font before the app has registered it is only noise.
  await wait(interval);
  let ready = appFontMeasures();
  while (!ready && textEngineMeasures() && Date.now() - started < timeout) {
    await wait(interval);
    ready = appFontMeasures();
  }
  measurer.forget();
  fontVersion.set(fontVersion() + 1);
  return ready;
}
