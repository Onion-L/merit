// How wide text is, asked of the platform's own text engine: the one that
// draws it, so a line laid out here is exactly the line the page shows.
import { OffscreenCanvas } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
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

/** Measures text, remembering each answer: laying a resume out asks for its words many times over. */
export class Measurer {
  private context: CanvasRenderingContext2D | null = null;
  private cache = new Map<string, TextMetrics>();

  constructor() {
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
      metrics = { width: measured.width, ascent: measured.fontBoundingBoxAscent, descent: measured.fontBoundingBoxDescent };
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
}
