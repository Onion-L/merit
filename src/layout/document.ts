export interface BlockRef {
  module: string;
  entryId?: string;
  field?: string;
}

export const sameBlock = (a: BlockRef | null | undefined, b: BlockRef): boolean =>
  !!a && a.module === b.module && a.entryId === b.entryId && (a.field === undefined || a.field === b.field);

export interface Face {
  family: string;
  size: number;
  weight: number;
  italic?: boolean;
  tracking?: number;
}

export interface TextItem {
  kind: "text";
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  face: Face;
  color: string;
  ref: BlockRef;
  link?: string;
  underline?: boolean;
}

export interface RuleItem {
  kind: "rule";
  x: number;
  y: number;
  width: number;
  height: number;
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

export interface PlacedBlock {
  ref: BlockRef;
  title: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Page {
  index: number;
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

export const A4 = { width: 595.276, height: 841.89 } as const;

export const paper = {
  white: "#FFFFFF",
  ink: "#1A1A1A",
  muted: "#5E5E5E",
  faint: "#8A8A8A",
} as const;

const screenPaper = {
  white: "#242424",
  ink: "#F2F2F2",
  muted: "#A8A8A4",
  faint: "#7A7A76",
} as const;

export function luminance(red: number, green: number, blue: number): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

const SCREEN_BG = luminance(0x24, 0x24, 0x24);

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

export function itemOverflows(item: Item, page: { width: number; height: number }, margin: number): boolean {
  const right = item.x + item.width;
  const bottom = item.y + item.height;
  return item.x < -0.01 || item.y < -0.01 || right > page.width - margin + 0.5 || bottom > page.height - margin + 0.5;
}
