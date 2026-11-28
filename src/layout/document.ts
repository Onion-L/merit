// What the layout makes of a resume: the pages, and on each the lines, rules,
// fills and pictures at their exact places. The preview draws a page from
// this, and so does the PNG export, which is what keeps the two the same.

/** A block of the resume: a section, or one record of a section, or one field of one. What the editor links to. */
export interface BlockRef {
  module: string;
  entryId?: string;
  field?: string;
}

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

/** A part of the resume as it sits on the pages: where the editor scrolls to and lights up. */
export interface PlacedBlock {
  ref: BlockRef;
  /** What the outline calls it. */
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

/** The colors of the paper. The page is what gets printed, so it does not follow the app's appearance. */
export const paper = {
  white: "#FFFFFF",
  ink: "#1A1A1A",
  muted: "#5E5E5E",
  faint: "#8A8A8A",
} as const;

/** Whether an item is on the page: inside its margins, with text that fits its line. */
export function itemOverflows(item: Item, page: { width: number; height: number }, margin: number): boolean {
  const right = item.x + item.width;
  const bottom = item.y + item.height;
  return item.x < -0.01 || item.y < -0.01 || right > page.width - margin + 0.5 || bottom > page.height - margin + 0.5;
}
