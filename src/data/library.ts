// What the Home screen lists, and the tabs the window can show.
import type { IconName } from "../ui/icon";

/** The head of a resume as a thumbnail shows it: a name, a role and the color the role is set in. */
export interface ResumeSample {
  name: string;
  role: string;
  accent: string;
}

export interface Document {
  id: string;
  title: string;
  /** When it was last edited, as the list says it ("2 小时前"). */
  edited: string;
  pages: number;
  sample: ResumeSample;
}

export interface Template {
  id: string;
  name: string;
  sample: ResumeSample;
}

/** A tab of the window: `home` is the app's Home screen, the others are documents. */
export type TabId = "home" | "sam-taylor" | "backend";

export interface Tab {
  id: TabId;
  title: string;
  icon?: IconName;
  /** A document's tab can be closed; the Home screen's cannot. */
  closable?: boolean;
}

export const homeTab: Tab = { id: "home", title: "主页", icon: "house" };

/** The documents the app has; which of them are open is the app's state. */
export const documents: readonly Tab[] = [
  { id: "sam-taylor", title: "Sam Taylor — Resume", icon: "file-text", closable: true },
  { id: "backend", title: "Backend Intern CV", icon: "file-text", closable: true },
];

export const filters = [
  { id: "files", label: "文件" },
  { id: "recent", label: "最近使用" },
  { id: "drafts", label: "草稿" },
  { id: "templates", label: "模板库" },
] as const;

const samTaylor: ResumeSample = { name: "Sam Taylor", role: "Product Engineer", accent: "#5B8DEF" };

export const recentGroups: readonly { label: string; items: readonly Document[] }[] = [
  {
    label: "今天",
    items: [
      { id: "sam-taylor", title: "Sam Taylor — Resume", edited: "2 小时前", pages: 1, sample: samTaylor },
      {
        id: "backend",
        title: "Backend Intern CV",
        edited: "昨天",
        pages: 1,
        sample: { name: "Sam Taylor", role: "Backend Intern", accent: "#5BB98B" },
      },
      {
        id: "english",
        title: "English Version — EN",
        edited: "3 天前",
        pages: 1,
        sample: { name: "Sam Taylor", role: "Full-stack Engineer", accent: "#E8A05B" },
      },
    ],
  },
  {
    label: "更早",
    items: [
      { id: "referral", title: "Referral Short CV", edited: "4 天前", pages: 1, sample: samTaylor },
      { id: "portfolio", title: "Portfolio Resume", edited: "上周", pages: 2, sample: samTaylor },
    ],
  },
];

export const files: readonly Document[] = recentGroups[0].items;

export const templates: readonly Template[] = [
  { id: "classic", name: "Classic Professional", sample: { name: "Alex Morgan", role: "Product Designer", accent: "#5B8DEF" } },
  { id: "serif", name: "Minimal Serif", sample: { name: "Jordan Lee", role: "Data Analyst", accent: "#2F5D50" } },
  { id: "two-column", name: "Two-Column Modern", sample: { name: "Sam Chen", role: "Frontend Dev", accent: "#A57BE8" } },
];
