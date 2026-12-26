import { OffscreenCanvas, signal } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
import { fonts } from "../domain/resume";
import type { Face } from "./document";

export interface TextMetrics {
  width: number;
  ascent: number;
  descent: number;
}

const LIMIT = 20_000;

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

export function baselineOf(measurer: Measurer, face: Face, top: number, lineHeight: number): number {
  const { ascent, descent } = measurer.metrics("国Mg", face);
  return top + (lineHeight - (ascent + descent)) / 2 + ascent;
}

export class Measurer {
  private context: CanvasRenderingContext2D | null = null;
  private cache = new Map<string, TextMetrics>();

  constructor() {
    this.renew();
  }

  private renew(): void {
    try {
      this.context = new OffscreenCanvas(8, 8).getContext("2d");
    } catch {
      this.context = null;
    }
  }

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

  forget(): void {
    this.cache.clear();
    this.renew();
  }
}

export const measurer = new Measurer();

export const fontVersion = signal(0);

function probeContext(): CanvasRenderingContext2D | null {
  try {
    return new OffscreenCanvas(8, 8).getContext("2d");
  } catch {
    return null;
  }
}

const PROBE_TEXT = "Il1 Wwm 1089 AW Mail";
const PROBE_WIDTH = 436.113;

function appFontMeasures(): boolean {
  const context = probeContext();
  if (!context) return false;
  context.font = "700 40px Inter";
  return Math.abs(context.measureText(PROBE_TEXT).width - PROBE_WIDTH) < 0.5;
}

function textEngineMeasures(): boolean {
  const context = probeContext();
  if (!context) return false;
  context.font = "400 40px sans-serif";
  return context.measureText("i".repeat(16)).width !== context.measureText("W".repeat(16)).width;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function settleFonts(options: { timeout?: number; interval?: number } = {}): Promise<boolean> {
  const timeout = options.timeout ?? 4000;
  const interval = options.interval ?? 50;
  const started = Date.now();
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
