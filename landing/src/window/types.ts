export interface RichRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: string;
  size?: number;
}

export type ListKind = "bullet" | "ordered";

export interface RichBlock {
  runs: RichRun[];
  list?: ListKind;
  level?: number;
  align?: "left" | "center" | "right" | "justify";
}

export type RichText = RichBlock[];

export type ListModule = "work" | "education" | "projects" | "certificates" | "languages";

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
  avatar: string | null;
  showAvatar: boolean;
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
  skills: RichText;
  certificates: Entry[];
  languages: Entry[];
  sectionOrder: string[];
  hidden: string[];
  sectionTitles: Record<string, string>;
}

export interface BlockRef {
  module: string;
  entryId?: string;
  field?: string;
}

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
  items: Item[];
}

export interface PlacedBlock extends Box {
  page: number;
}

export interface LaidOut {
  width: number;
  height: number;
  pages: Page[];
  blocks: PlacedBlock[];
}

export const A4 = { width: 595.276, height: 841.89 };

export const blockKey = (ref: BlockRef): string => `${ref.module}/${ref.entryId ?? ""}`;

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
