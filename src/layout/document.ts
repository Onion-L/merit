// What the layout makes of a resume: the pages, and on each the lines, rules,
// fills and pictures at their exact places. The preview draws a page from
// this, and so does the PNG export, which is what keeps the two the same.

/** A block of the resume: a section, or one record of a section, or one field of one. What the editor links to. */
export interface BlockRef {
  module: string;
  entryId?: string;
  field?: string;
}

/** Whether two blocks name the same record, a section not being its records: `a` is `b`, or the field of it that `a` names. */
export const sameBlock = (a: BlockRef | null | undefined, b: BlockRef): boolean =>
  !!a && a.module === b.module && a.entryId === b.entryId && (a.field === undefined || a.field === b.field);

/** Type as it is set on the page. */
export interface Face {
  family: string;
  size: number;
  weight: number;
  italic?: boolean;
  /** Extra space between characters, in points. */
  tracking?: number;
}

export interface TextItem {
  kind: "text";
  x: number;
  /** The top of the line's box; the text's line is `height` tall. */
  y: number;
  width: number;
  height: number;
  text: string;
  face: Face;
  color: string;
  ref: BlockRef;
  /** A link the text opens. */
  link?: string;
  underline?: boolean;
}

export interface RuleItem {
  kind: "rule";
  x: number;
  y: number;
  width: number;
  height: number;
  /** The ends' roundness in points; square by default. */
  radius: number;
  color: string;
  ref: BlockRef;
}

export interface FillItem {
  kind: "fill";
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  color: string;
  ref: BlockRef;
}

export interface ImageItem {
  kind: "image";
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  src: string;
  ref: BlockRef;
}

export type Item = TextItem | RuleItem | FillItem | ImageItem;

/** A part of the resume as it sits on the pages: what the editor lights up while it is edited, and what a press on it brings into the fields. */
export interface PlacedBlock {
  ref: BlockRef;
  /** What a press on it is called to assistive technology: a record by its company, school or name, a section by its title. */
  title: string;
  /** Its box on `page`, in that page's points. A block that runs over a page break has a box per page. */
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Page {
  index: number;
  /** The page's size in points. */
  width: number;
  height: number;
  items: Item[];
}

export interface Document {
  width: number;
  height: number;
  pages: Page[];
  blocks: PlacedBlock[];
}

/** A4, in points. */
export const A4 = { width: 595.276, height: 841.89 } as const;

/** The colors of the paper. Export paints these. The preview may show a dark page instead; that remap never reaches the file. */
export const paper = {
  white: "#FFFFFF",
  ink: "#1A1A1A",
  muted: "#5E5E5E",
  faint: "#8A8A8A",
} as const;

/** The preview's page while the app is dark: the same roles, read on a dark sheet. */
const screenPaper = {
  white: "#242424",
  ink: "#F2F2F2",
  muted: "#A8A8A4",
  faint: "#7A7A76",
} as const;

/** How light a color is to the eye, from 0 (black) to 1 (white). */
export function luminance(red: number, green: number, blue: number): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

const SCREEN_BG = luminance(0x24, 0x24, 0x24);

/**
 * A print color as the dark preview draws it. Paper colors swap for their dark-page pair.
 * An accent that was darkened to read on white is lifted until it reads on the dark page.
 * An alpha stays, so a tinted band stays a tint.
 */
export function screenColor(color: string): string {
  const key = color.toLowerCase();
  if (key === paper.white.toLowerCase()) return screenPaper.white;
  if (key === paper.ink.toLowerCase()) return screenPaper.ink;
  if (key === paper.muted.toLowerCase()) return screenPaper.muted;
  if (key === paper.faint.toLowerCase()) return screenPaper.faint;
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!match) return color;
  let red = parseInt(match[1].slice(0, 2), 16);
  let green = parseInt(match[1].slice(2, 4), 16);
  let blue = parseInt(match[1].slice(4, 6), 16);
  const alpha = match[2];
  // A near-black accent is standing in for ink.
  if (!alpha && luminance(red, green, blue) < 0.03) return screenPaper.ink;
  let steps = 0;
  while (steps < 16 && (luminance(red, green, blue) + 0.05) / (SCREEN_BG + 0.05) < 4.5) {
    red = Math.round(red + (255 - red) * 0.22);
    green = Math.round(green + (255 - green) * 0.22);
    blue = Math.round(blue + (255 - blue) * 0.22);
    steps++;
  }
  const body = [red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("");
  return `#${body}${alpha ?? ""}`;
}

/** Whether an item is on the page: inside its margins, with text that fits its line. */
export function itemOverflows(item: Item, page: { width: number; height: number }, margin: number): boolean {
  const right = item.x + item.width;
  const bottom = item.y + item.height;
  return item.x < -0.01 || item.y < -0.01 || right > page.width - margin + 0.5 || bottom > page.height - margin + 0.5;
}
