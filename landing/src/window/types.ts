/* What the window shows and how it is laid out: the shapes the layout, the animation and the drawing share.
   Written from the app's own (`src/domain/resume.ts`, `src/layout/document.ts`), keeping what the landing reads.
   The landing carries its own copy, and not the app's modules: the app's import `nsh` at run time, and a site that
   breaks its build whenever the app refactors is the dearer of the two. The window's look is kept true to the app by
   comparing it with the app itself (AGENTS.md). */

/** A résumé's text as the app holds it: blocks of runs, a block an item of a list or a line of a paragraph. */
export interface RichRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: string;
  /** How large the words are, in points: one of the app's sizes, or none for the text's own. */
  size?: number;
}

/** The two lists a rich text holds: points under a mark, or items a list numbers. */
export type ListKind = "bullet" | "ordered";

export interface RichBlock {
  runs: RichRun[];
  list?: ListKind;
  level?: number;
  /** Where the block's lines stand, where the user has said. */
  align?: "left" | "center" | "right" | "justify";
}

export type RichText = RichBlock[];

/** The modules that hold any number of records. */
export type ListModule = "work" | "education" | "projects" | "certificates" | "languages";

/** One record of a list module: its id, every field one of the modules reads (those its own does not read stay empty), and what the animation keeps on it. */
export interface Entry {
  id: string;
  company: string;
  role: string;
  location: string;
  start: string;
  end: string;
  current: boolean;
  link: string;
  name: string;
  school: string;
  degree: string;
  field: string;
  issuer: string;
  date: string;
  level: string;
  proficiency: string;
  description: RichText;
  notes: RichText;
  /** When the animation added the record, or turned its "Present" on, and how far each has come. */
  _revealAt?: number;
  _presentAt?: number;
  _reveal?: number;
  _revealL?: number;
  _presentP?: number;
}

export type TemplateId = "classic" | "serif" | "twocolumn" | "swiss" | "minimal" | "timeline" | "compact-career" | "modern-header" | "asymmetric-sidebar";

export interface ResumeStyle {
  font: string;
  fontSize: number;
  accent: string;
  lineHeight: number;
  sectionGap: number;
  margin: number;
}

/** One extra line of the head that the user named: a label and what it says, as the app's `Extra` is. */
export interface Extra {
  id: string;
  label: string;
  value: string;
}

export interface Basics {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  /** A photo, as the page can show it: an address or a data URL; or none. */
  avatar: string | null;
  /** Whether the head draws the photo it keeps. Hiding it changes no page but this one: the photo's data stays. */
  showAvatar: boolean;
  /** What the user adds to the head beside its fields; a pair with both its sides in is said on the page. */
  extras: Extra[];
}

export interface Resume {
  name: string;
  template: TemplateId;
  style: ResumeStyle;
  basics: Basics;
  summary: RichText;
  work: Entry[];
  education: Entry[];
  projects: Entry[];
  /** What the person knows: one text, as the summary is. */
  skills: RichText;
  certificates: Entry[];
  languages: Entry[];
  /** The sections after the head, in the order the résumé shows them. */
  sectionOrder: string[];
  hidden: string[];
  sectionTitles: Record<string, string>;
}

/** A block of the résumé: a section, one record of a section, or one field of one. What the editor links to. */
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
  tracking?: number;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  ref: BlockRef;
}

export interface TextItem extends Box {
  kind: "text";
  text: string;
  face: Face;
  color: string;
  link?: string;
  underline?: boolean;
}

export interface RuleItem extends Box {
  kind: "rule";
  radius: number;
  color: string;
}

export interface FillItem extends Box {
  kind: "fill";
  radius: number;
  color: string;
}

export interface ImageItem extends Box {
  kind: "image";
  radius: number;
  src: string;
}

export type Item = TextItem | RuleItem | FillItem | ImageItem;

export interface Page {
  index: number;
  width: number;
  height: number;
  /** The page's items, in page points, from the page's top left corner. */
  items: Item[];
}

/** The box one block takes on one page. */
export interface PlacedBlock extends Box {
  page: number;
}

/** A résumé on its A4 pages: the items of each page in page points, and the box of each block on it. */
export interface LaidOut {
  width: number;
  height: number;
  pages: Page[];
  blocks: PlacedBlock[];
}

/** The page's points: A4, as the app lays it out. */
export const A4 = { width: 595.276, height: 841.89 };

/** The key a block is known by, in a page's boxes: its module, and its record. */
export const blockKey = (ref: BlockRef): string => `${ref.module}/${ref.entryId ?? ""}`;

/** A record with every field empty, for the fields given. */
export function entry(fields: Partial<Entry> = {}): Entry {
  return {
    id: "",
    company: "",
    role: "",
    location: "",
    start: "",
    end: "",
    current: false,
    link: "",
    name: "",
    school: "",
    degree: "",
    field: "",
    issuer: "",
    date: "",
    level: "",
    proficiency: "",
    description: [],
    notes: [],
    ...fields,
  };
}
