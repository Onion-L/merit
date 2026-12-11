/* The Merit window: one frame in, the editor's own DOM out, the app's interface drawn in a 1440×900 design space
   (see window.css beside it). A part is drawn again only when what it shows has changed since the frame before, and
   what moves every frame (the pointer, a hover, a caret, the sheet's zoom) is set on the elements it touches.
   It runs in a page only. */
import type { Locale } from "../i18n";
import { DEFAULT_STYLE, densityOf, FONT_OPTIONS, PT_PER_MM } from "./layout";
import type { Density } from "./layout";
import { A4, blockKey } from "./types";
import { ACCENTS, TEMPLATE_IDS, TEMPLATE_NAMES } from "./templates";
import { ICONS } from "./icons";
import { controlOf, focusAfterRedraw } from "./focus";
import type { BlockRef, Entry, Item, ListModule, Page, PlacedBlock, Resume, ResumeStyle, RichBlock, TemplateId } from "./types";
import type { Frame } from "./engine";

/* How a text is set in a box of its own: the app's interface has no flow layout, every label a measured box. */
interface TextOptions {
  weight?: number;
  family?: string;
  ls?: number;
  /** The box's least width, and its width: the text's own when neither is given. */
  min?: number;
  w?: number;
  tabular?: boolean;
  /** Room kept free on the left and on the right of the box. */
  pl?: number;
  pr?: number;
  /** Where the text starts in the box; else as `align` says. */
  at?: number;
  align?: "c" | "r";
  cls?: string;
  id?: string;
  clip?: boolean;
  color?: string;
  pad?: string;
  radius?: string;
  bg?: string;
  style?: string;
  deco?: string;
}

/** A block lit on the page, and how far the light has come. */
export interface Tint extends PlacedBlock {
  p?: number;
}

type BasicsKey = "name" | "title" | "email" | "phone" | "location" | "website";
const FAMILY = "MeritInter,-apple-system,'system-ui','Segoe UI',Roboto,'Helvetica Neue',Arial,'PingFang SC','Noto Sans SC','Microsoft YaHei',sans-serif";
const FG = "var(--fg)", MUTED = "var(--muted)", FAINT = "var(--faint)", INFO = "var(--info)", OK = "var(--success)", WHITE = "#FFF";
const SECTION_ICON: Record<string, string> = { basics: "user", summary: "align-left", work: "briefcase", education: "graduation-cap", projects: "boxes", skills: "sparkles", certificates: "award", languages: "languages" };

const WIN_COPY: Record<Locale, {
  untitled: string;
  export: string;
  saving: string;
  dirty: string;
  saved: string;
  pageIndicator: (total: number) => string;
  sparseLastPage: string;
  fitOnePage: string;
  fitPage: string;
  template: string;
  style: string;
  font: string;
  density: string;
  densityLoose: string;
  densityStandard: string;
  densityCompact: string;
  fontSize: string;
  lineHeight: string;
  sectionGap: string;
  margins: string;
  reset: string;
  accent: string;
  preview: string;
  typeSample: string;
  inspectorHint: string;
  present: string;
  summaryPlaceholder: string;
  skillsPlaceholder: string;
  addEntry: (module: string) => string;
  addModule: string;
  optionalSuffix: string;
  optional: string;
  start: string;
  end: string;
  description: string;
  company: string;
  role: string;
  workLocation: string;
  photo: string;
  showAvatar: string;
  change: string;
  extrasAdd: string;
  extrasLabel: string;
  extrasValue: string;
  toastCreated: string;
  sections: Record<string, string>;
  entryTitleFallback: Record<string, string>;
  basicsRows: [BasicsKey, string][];
  proficiency: Record<string, string>;
}> = {
  zh: {
    untitled: "未命名",
    export: "导出",
    saving: "保存中…",
    dirty: "未保存",
    saved: "已保存",
    pageIndicator: (total) => `第 1 页，共 ${total} 页`,
    sparseLastPage: "第 2 页内容较少，可尝试收进一页",
    fitOnePage: "收进一页",
    fitPage: "适合页面",
    template: "模板",
    style: "样式",
    font: "字体",
    density: "排版密度",
    densityLoose: "宽松",
    densityStandard: "标准",
    densityCompact: "紧凑",
    fontSize: "正文字号",
    lineHeight: "行距",
    sectionGap: "模块间距",
    margins: "页边距",
    reset: "恢复默认",
    accent: "强调色",
    preview: "预览",
    typeSample: "为产品经理设计的第一份简历",
    inspectorHint: "改动即时反映在 A4 预览上。",
    present: "至今",
    summaryPlaceholder: "几句话介绍你的背景和优势",
    skillsPlaceholder: "分类与技能，一行一条",
    addEntry: (m) => `添加${({ work: "工作经历", education: "教育经历", projects: "项目经历", skills: "技能", certificates: "证书", languages: "语言" } as Record<string, string>)[m] ?? m}`,
    addModule: "添加模块",
    optionalSuffix: " · 可选",
    optional: "可选",
    start: "开始时间",
    end: "结束时间",
    description: "工作描述",
    company: "公司",
    role: "职位",
    workLocation: "工作地点",
    photo: "照片",
    showAvatar: "显示头像",
    change: "更换",
    extrasAdd: "添加补充信息",
    extrasLabel: "名称",
    extrasValue: "内容",
    toastCreated: "已创建“未命名”",
    sections: { basics: "基本信息", summary: "个人简介", work: "工作经历", education: "教育经历", projects: "项目经历", skills: "技能", certificates: "证书", languages: "语言能力" },
    entryTitleFallback: { work: "工作经历", education: "教育经历", projects: "项目经历", skills: "技能", certificates: "证书", languages: "语言" },
    basicsRows: [["name", "姓名"], ["title", "求职头衔"], ["email", "邮箱"], ["phone", "电话"], ["location", "所在城市"], ["website", "网站或社交链接"]],
    proficiency: { native: "母语", fluent: "流利", professional: "专业", conversational: "日常交流", basic: "基础" },
  },
  en: {
    untitled: "Untitled",
    export: "Export",
    saving: "Saving…",
    dirty: "Not saved",
    saved: "Saved",
    pageIndicator: (total) => `Page 1 of ${total}`,
    sparseLastPage: "Page 2 is mostly empty — try fitting on 1 page",
    fitOnePage: "Fit to 1 page",
    fitPage: "Fit page",
    template: "Template",
    style: "Style",
    font: "Font",
    density: "Density",
    densityLoose: "Loose",
    densityStandard: "Standard",
    densityCompact: "Compact",
    fontSize: "Body size",
    lineHeight: "Line spacing",
    sectionGap: "Section spacing",
    margins: "Margins",
    reset: "Reset to defaults",
    accent: "Accent",
    preview: "Preview",
    typeSample: "A product manager's first résumé",
    inspectorHint: "Changes show on the A4 preview as you make them.",
    present: "Present",
    summaryPlaceholder: "A few lines about your background and strengths",
    skillsPlaceholder: "Skills by category, one line each",
    addEntry: (m) => `Add ${({ work: "experience", education: "education", projects: "project", skills: "skill", certificates: "certificate", languages: "language" } as Record<string, string>)[m] ?? m}`,
    addModule: "Add module",
    optionalSuffix: " · Optional",
    optional: "Optional",
    start: "Start",
    end: "End",
    description: "Description",
    company: "Company",
    role: "Role",
    workLocation: "Location",
    photo: "Photo",
    showAvatar: "Show photo",
    change: "Change",
    extrasAdd: "Add extra info",
    extrasLabel: "Label",
    extrasValue: "Content",
    toastCreated: "Created “Untitled”",
    sections: { basics: "Basics", summary: "Summary", work: "Experience", education: "Education", projects: "Projects", skills: "Skills", certificates: "Certificates", languages: "Languages" },
    entryTitleFallback: { work: "experience", education: "education", projects: "project", skills: "skill", certificates: "certificate", languages: "language" },
    basicsRows: [["name", "Name"], ["title", "Headline"], ["email", "Email"], ["phone", "Phone"], ["location", "Location"], ["website", "Website or profile"]],
    proficiency: { native: "Native", fluent: "Fluent", professional: "Professional", conversational: "Conversational", basic: "Basic" },
  },
};

const esc = (s: unknown): string => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** The switch the head's photo is drawn by, as the app's own toggle is. `dim` says there is nothing for it to draw. */
const toggleHTML = (on: boolean, dim: boolean, testId: string, label: string): string =>
  `<span class="tgl${on ? " on" : ""}${dim ? " dim" : ""}" role="switch" aria-checked="${on}"${dim ? ' aria-disabled="true"' : ""} aria-label="${esc(label)}" data-testid="${testId}"><span class="thb"></span></span>`;
const n = (v: number): string => String(+v.toFixed(4));
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const nr2 = (v: number): number => Math.round(v * 2 + 1e-7) / 2; // a horizontal edge: the nearest half point
const fl2 = (v: number): number => Math.floor(v * 2 + 1e-7) / 2; // a vertical edge: the half point below

/* ---- measuring: the same text engine the app asks ---- */
const uiCanvas = document.createElement("canvas").getContext("2d")!; // a page always has a 2D context
const widthCache = new Map<string, number>();
function textWidth(text: string, size: number, weight = 400, family = FAMILY, ls = 0): number {
  const key = `${weight}|${size}|${family}|${ls}|${text}`;
  let w = widthCache.get(key);
  if (w === undefined) {
    uiCanvas.font = `${weight} ${size}px ${family}`;
    w = uiCanvas.measureText(text).width + (ls ? ls * [...text].length : 0);
    widthCache.set(key, w);
  }
  return w;
}
const lineCache = new Map<string, number>();
/** A font's own line at `size`: what a browser sets a line of it in when nothing says otherwise. */
function lineN(size: number, family = FAMILY, weight = 400): number {
  const key = `${weight}|${size}|${family}`;
  let h = lineCache.get(key);
  if (h === undefined) {
    const box = document.createElement("div"), probe = document.createElement("span");
    box.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;line-height:normal";
    probe.style.cssText = `font:${weight} ${size}px ${family};line-height:normal;white-space:pre`;
    probe.textContent = "Hg";
    box.appendChild(probe);
    document.body.appendChild(box);
    h = probe.getBoundingClientRect().height;
    box.remove();
    lineCache.set(key, h);
  }
  return h;
}
/** The same with figures each as wide as the next, as a count or a measure is set. */
const tabularWidth = (text: string, size: number, weight = 400, family = FAMILY, ls = 0): number => {
  const key = `t|${weight}|${size}|${family}|${ls}|${text}`;
  let w = widthCache.get(key);
  if (w === undefined) {
    uiCanvas.font = `${weight} ${size}px ${family}`;
    uiCanvas.fontVariantCaps = "normal";
    uiCanvas.fontStretch = "normal";
    w = [...text].reduce((sum, ch) => sum + (/\d/.test(ch) ? Math.max(uiCanvas.measureText("0").width, uiCanvas.measureText(ch).width) : uiCanvas.measureText(ch).width), 0) + (ls ? ls * [...text].length : 0);
    widthCache.set(key, w);
  }
  return w;
};
const textWidthTabular = (text: string, size: number, weight = 400, family = FAMILY, ls = 0): number => tabularWidth(text, size, weight, family, ls);
const boxWidthTabular = (text: string, size: number, weight = 400, family = FAMILY, ls = 0): number => Math.ceil(tabularWidth(text, size, weight, family, ls) - 0.01);
/** The box a text takes: its width rounded up to the point, as the app's host lays it out. */
const boxWidth = (text: string, size: number, weight = 400, family = FAMILY, ls = 0): number => Math.ceil(textWidth(text, size, weight, family, ls) - 0.01);
/** `text` cut to `max` with an ellipsis, as a row's truncation shows it. */
function fitText(text: string, max: number, size: number, weight = 400, family = FAMILY): string {
  if (textWidth(text, size, weight, family) <= max) return text;
  const chars = [...text];
  let lo = 0, hi = chars.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (textWidth(chars.slice(0, mid).join("") + "…", size, weight, family) <= max) lo = mid;
    else hi = mid - 1;
  }
  return chars.slice(0, lo).join("") + "…";
}
/** A rich editor's text in its lines, wrapped at its words. */
function wrapRich(text: string, max: number, size = 12): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next, size) > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/* ---- small builders ---- */
function T(text: string, size: number, line: number, o: TextOptions = {}): string {
  const weight = o.weight ?? 400, family = o.family ?? FAMILY, ls = o.ls ?? 0;
  const half = (line - lineN(size, family, weight)) / 2;
  const top = half - Math.floor(half);
  const width = Math.max(o.min ?? 0, o.w ?? (o.tabular ? boxWidthTabular(text, size, weight, family, ls) : boxWidth(text, size, weight, family, ls)));
  const natural = o.tabular ? textWidthTabular(text, size, weight, family, ls) : textWidth(text, size, weight, family, ls), room = width - (o.pl ?? 0) - (o.pr ?? 0);
  const at = o.at ?? (o.align === "c" ? (o.pl ?? 0) + (room - natural) / 2 : o.align === "r" ? (o.pl ?? 0) + room - natural : (o.pl ?? 0));
  let span = `left:${n(at)}px;top:${n(top)}px;line-height:${n(line)}px;`;
  if (o.deco) span += `text-decoration-line:${o.deco};`;
  if (o.tabular) span += "font-variant-numeric:tabular-nums;";
  return `<div class="t${o.cls ? ` ${o.cls}` : ""}"${o.id ? ` data-testid="${o.id}"` : ""} style="width:${n(width)}px;height:${n(line)}px;${o.clip ? "overflow:hidden;" : ""}font-size:${n(size)}px;font-weight:${weight};font-family:${family};line-height:${n(line)}px;${ls ? `letter-spacing:${n(ls)}px;` : ""}${o.color ? `color:${o.color};` : ""}${o.pad ? `padding:${o.pad};` : ""}${o.radius ? `border-radius:${o.radius};` : ""}${o.bg ? `background:${o.bg};` : ""}${o.style ?? ""}"><span style="${span}">${esc(text)}</span></div>`;
}
const ic = (name: string, size: number, color: string = MUTED, extra = ""): string => `<svg width="${size}" height="${size}" viewBox="0 0 24 24"${color ? ` style="color:${color}"` : ""}${extra}>${ICONS[name]}</svg>`;
/* ---- what a control does under the pointer: the app's own feedback, painted over it each frame ---- */
const FB = { accent: "#ECECEA", secondary: "#E4E4E2", input: "#DADAD7", muted: "#7B7B78", fg: "#1B1B1A", bg: "#F7F7F5" };
const rgb = (hex: string): number[] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const alpha = (hex: string, a: number): string => `rgba(${rgb(hex).join(",")},${n(a)})`;
const blend = (a: string, b: string, p: number): string => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * clamp01(p))).join(",")})`;
/** A control the pointer can rest on or press: `key` is what the state calls it, `kind` is how it answers (see FEEDBACK). */
const fb = (key: string, kind?: string): string => `data-h="${key}"${kind ? ` data-f="${kind}"` : ""}`;
/** `hp`: how far a hover has come in (or out), `pp` a press, `fp` a field's focus ring; each over 100, 100 and 150ms. */
const FEEDBACK: Record<string, (c: CSSStyleDeclaration, hp: number, pp: number, fp: number) => void> = {
  icon: (c, hp) => { c.backgroundColor = alpha(FB.accent, hp); c.color = hp > 0 ? blend(FB.muted, FB.fg, hp) : ""; },
  newTab: (c, hp, pp) => { c.backgroundColor = blend(FB.secondary, FB.bg, Math.min(0.3, 0.2 * hp + 0.1 * pp)); },
  title: (c, hp) => { c.backgroundColor = alpha(FB.accent, hp); },
  toggle: (c, hp, pp) => { c.transform = pp > 0 ? `scale(${n(1 - 0.01 * pp)})` : ""; },
  add: (c, hp, pp) => {
    const a = hp * (1 - pp), b = pp;
    c.backgroundColor = a + b <= 0 ? "" : `rgba(${rgb(FB.secondary).map((v, i) => Math.round((v * a + rgb(FB.accent)[i] * b) / (a + b))).join(",")},${n(a + b)})`;
  },
  small: (c, hp, pp) => { c.backgroundColor = alpha(FB.secondary, hp); c.transform = pp > 0 ? `scale(${n(1 - 0.05 * pp)})` : ""; },
  reset: (c, hp, pp) => { c.backgroundColor = alpha(FB.accent, hp); c.transform = pp > 0 ? `scale(${n(1 - 0.05 * pp)})` : ""; },
  tool: (c, hp) => { c.backgroundColor = alpha(FB.accent, hp); c.color = hp > 0 ? blend(FB.muted, FB.fg, hp) : ""; },
  toolOn: (c, hp) => { c.backgroundColor = hp > 0 ? `rgba(27,27,26,${n(1 - 0.1 * hp)})` : ""; },
  swatch: (c, hp) => { c.borderColor = hp > 0 ? alpha(FB.muted, hp) : ""; },
  thumb: (c, hp) => { c.borderColor = hp > 0 ? alpha(FB.input, hp) : ""; },
  tools: (c, hp) => { c.opacity = n(hp); },
  count: (c, hp) => { c.opacity = n(1 - hp); },
  menu: (c, hp) => { c.opacity = n(0.6 + 0.4 * hp); },
  field: (c, hp, pp, fp) => { c.borderColor = fp > 0 ? blend(FB.input, FB.muted, fp) : ""; },
  /* the zoom control's buttons and its label: the accent under the pointer, a little dimmed and pressed down to 95% while held */
  pill: (c, hp, pp) => { c.backgroundColor = alpha(FB.accent, hp * (1 - 0.3 * pp)); c.transform = pp > 0 ? `scale(${n(1 - 0.05 * pp)})` : ""; },
};

/* ---- the header ---- */
const TAB_FIXED = 58; // a document tab's room around its name: its padding, icon, the gaps and the close
function headerHTML(S: Frame, locale: Locale): string {
  const w = WIN_COPY[locale];
  const title = S.tabTitle === "未命名" ? w.untitled : S.tabTitle;
  // the tab keeps to its content — icon, name, a dot when due, and its close — within 88 and 240 points
  const titleW = Math.min(240, Math.max(88, TAB_FIXED + (S.dirty ? 12 : 0) + boxWidth(title, 13, 500))) - TAB_FIXED - (S.dirty ? 12 : 0);
  return `<div class="lights"><i class="r"></i><i class="y"></i><i class="g"></i></div>
  <div class="tabs" data-testid="doc-tabs">
    <div class="lib" ${fb("tab-library", "icon")} data-testid="tab-library">${ic("layout-grid", 14)}</div>
    <div class="doc" data-testid="doc-tab">${ic("file-text", 14, FG)}${T(fitText(title, 240, 13, 500), 13, 16, { weight: 500, w: titleW })}${S.dirty ? '<span class="unsaved"></span>' : ""}<span class="cls" ${fb("doc-close", "icon")} data-testid="doc-tab-close">${ic("x", 12)}</span></div>
    <div class="new" ${fb("new-tab", "newTab")} data-testid="new-tab">${ic("plus", 16)}</div>
  </div>
  <div class="acts" data-testid="title-actions">
    <div class="pair"><span class="ib" ${fb("undo", "icon")} data-testid="undo">${ic("undo-2", 15)}</span><span class="ib" ${fb("redo", "icon")} data-testid="redo">${ic("redo-2", 15)}</span></div>
    <div class="btn" data-h="export" data-testid="export">${ic("download", 14, WHITE)}${T(w.export, 12, 15, { color: WHITE })}</div>
    <span class="ib" ${fb("settings", "icon")} data-testid="settings">${ic("settings-2", 15)}</span>
  </div>`;
}

/* ---- the status bar ---- */
function statusHTML(S: Frame, locale: Locale): string {
  const w = WIN_COPY[locale];
  const state = S.saving ? "saving" : S.dirty ? "dirty" : "saved";
  const text = state === "saving" ? w.saving : state === "dirty" ? w.dirty : w.saved;
  const icon = state === "saving" ? `<span style="width:12px;height:12px;transform:rotate(${n(S.t * 0.36)}deg)">${ic("loader-circle", 12)}</span>` : state === "dirty" ? '<span class="dot"></span>' : ic("circle-check", 12, OK);
  return `<div class="save" data-testid="save-state">${icon}${T(text, 11, 14, { color: MUTED, id: "save-text" })}</div>
  ${T(w.pageIndicator(S.totalPages), 11, 14, { color: MUTED, id: "page-indicator", tabular: true })}
`;
}

/* ---- the page: what the app lays out, at the zoom of the moment ---- */
const nrh = (v: number): number => Math.round(v * 2 + 1e-7) / 2; // a page's edge: the half point nearest, as the app's host sets it on a Retina screen
/** The sheet's size at a zoom: the page's points by it. */
const sheetSize = (scale: number): string => `width:${n(nrh(A4.width * scale))}px;height:${n(nrh(A4.height * scale))}px;`;
const THUMB_SCALE = 62 / A4.width;
const ff = (family: string): string => `${family},-apple-system,'system-ui','Segoe UI',Roboto,'Helvetica Neue',Arial,'PingFang SC','Noto Sans SC','Microsoft YaHei',sans-serif`;
const ce2 = (v: number): number => Math.ceil(v * 2 - 1e-6) / 2; // a vertical edge, in a thumbnail: the half point above
/**
 * `thumb`: an item as the inspector's small pages set it (their vertical edges are set upward), else as the page does
 * at its zoom: a vertical edge of the writing goes to the half point below while a whole page is in view, and to the
 * nearest half point once the page is zoomed in past its own size. Both as the app's host sets them, read off the app
 * at each (the whole page, 110% and 125%); a rule's edges stay at the half point below. The script keeps the page whole
 * (`engine.ts`): the second is for a frame that says otherwise.
 */
function pageItemHTML(item: Item, thumb = false, zoomed = false): string {
  const writing = item.kind === "text" && zoomed;
  const vx = thumb ? ce2 : writing ? nr2 : fl2;
  const left = vx(item.x + (thumb || writing ? 0 : 0.033)), top = nr2(item.y), right = vx(item.x + item.width + (item.kind === "text" ? 2 : 0)), bottom = nr2(item.y + item.height);
  const box = `left:${n(left)}px;top:${n(top)}px;width:${n(right - left)}px;height:${n(bottom - top)}px;`;
  if (item.kind === "text") {
    const face = item.face, line = item.height;
    const half = (line - lineN(face.size, face.family, face.weight)) / 2;
    const up = half - Math.floor(half);
    return `<div class="it"${item.link ? ' role="link"' : ""} style="${box}color:${item.color};font-family:${ff(face.family)};font-size:${n(face.size)}px;font-weight:${face.weight};font-style:${face.italic ? "italic" : "normal"};line-height:${n(line)}px;letter-spacing:${n(face.tracking ?? 0)}px;"><span style="top:${n(up)}px;line-height:${n(line)}px;${item.underline ? "text-decoration-line:underline;" : ""}">${esc(item.text.trimEnd())}</span></div>`;
  }
  if (item.kind === "image") return `<img class="it" src="${item.src}" style="${box}border-radius:${item.radius}px;object-fit:cover;">`;
  return `<div class="it" style="${box}background:${item.color};border-radius:${item.radius}px;"></div>`;
}
/** Whether an item is a link: drawn last, over the rest, as the app draws it. */
const linked = (item: Item): boolean => item.kind === "text" && !!item.link;

/** What a page holds, as the app draws it: its writing and rules, the links over them. A whole page in view, as the site shows one (`pages.ts`). */
export function pageMarkup(page: Page): string {
  const links: Item[] = [], paper: Item[] = [];
  for (const item of page.items) (linked(item) ? links : paper).push(item);
  let out = "";
  for (const item of paper) out += pageItemHTML(item);
  for (const item of links) out += pageItemHTML(item);
  return out;
}
/** The page's items as the app draws them: the paper, the lit parts' tints over it, the links over them; the sheet at `scale`. */
function pageHTML(page: Page, tints: Tint[] | undefined, scale: number, blocks: PlacedBlock[]): string {
  const links: Item[] = [], paper: Item[] = [];
  for (const item of page.items) (linked(item) ? links : paper).push(item);
  const zoomed = scale > 1; // shown larger than its own points
  let out = "";
  for (const item of paper) out += pageItemHTML(item, false, zoomed);
  for (const tint of tints ?? []) {
    const left = fl2(tint.x - 6), top = nr2(tint.y - 4), right = fl2(tint.x + tint.width + 6), bottom = nr2(tint.y + tint.height + 4);
    const p = tint.p ?? 0;
    out += `<div class="block${p >= 1 ? " lit" : ""}" style="left:${n(left)}px;top:${n(top)}px;width:${n(right - left)}px;height:${n(bottom - top)}px;${p > 0 && p < 1 ? `background:rgba(27,27,26,${n(0.1 * p)});outline-color:rgba(37,99,235,${n(p)});` : ""}"></div>`;
  }
  for (const item of links) out += pageItemHTML(item, false, zoomed);
  for (const block of blocks) {
    if (block.page !== 0) continue;
    const left = fl2(block.x - 6), top = nr2(block.y - 4), right = fl2(block.x + block.width + 6), bottom = nr2(block.y + block.height + 4);
    out += `<div class="bhit" role="button" tabindex="-1" data-block-module="${esc(block.ref.module)}"${block.ref.entryId ? ` data-block-entry="${esc(block.ref.entryId)}"` : ""} style="left:${n(left)}px;top:${n(top)}px;width:${n(right - left)}px;height:${n(bottom - top)}px;"></div>`;
  }
  return `<div class="sheet" data-testid="sheet-0" style="${sheetSize(scale)}"><div class="paper" style="width:595px;height:842px;transform:scale(${scale});">${out}</div></div>`;
}
/* ---- the zoom control: the page's zoom, and, once it has left a whole page in view, the way back ---- */
/** What the control holds at a zoom: a button out, the zoom said in its label (the same room whether it is a word or a share), a button in, and then the way back. */
function zoomPillInner(S: Pick<Frame, "zoom">, locale: Locale): string {
  const fit = S.zoom === "fit";
  const said = fit ? WIN_COPY[locale].fitPage : `${Math.round((S.zoom as number) * 100)}%`;
  return `<span class="bord"></span><span class="zb" role="button" tabindex="0" data-zoom="out" ${fb("zoom-out", "pill")} data-testid="zoom-out">${ic("zoom-out", 14)}</span><span class="zl" ${fit ? "" : 'role="button" tabindex="0" data-zoom="fit" '} ${fb("zoom-label", "pill")} data-testid="zoom-label">${T(said, 11, 14, { weight: 500, tabular: true, w: 76, at: (76 - boxWidthTabular(said, 11, 500)) / 2 })}</span><span class="zb" role="button" tabindex="0" data-zoom="in" ${fb("zoom-in", "pill")} data-testid="zoom-in">${ic("zoom-in", 14)}</span>${fit ? "" : `<span class="zb" role="button" tabindex="0" data-zoom="fit" ${fb("zoom-fit", "pill")} data-testid="zoom-fit">${ic("move-horizontal", 14)}</span>`}`;
}
/** A template as the inspector shows it: the sample résumé on a small page. The grid is three columns of 86⅓ with 8 between, each box then set on half pixels, as the app's host sets them on a Retina screen; the name is centred in the column's unscaled width. */
const THUMB_COL_WIDTH = (275 - 16) / 3;
const THUMB_COLS = [{ left: 0, width: 86.5, inset: 12 }, { left: 94.5, width: 86, inset: 12 }, { left: 188.5, width: 86.5, inset: 12.5 }];
const floor64 = (v: number): number => Math.floor(v * 64) / 64;
function thumbHTML(page: Page, id: TemplateId, S: { resume: Pick<Resume, "template"> }, locale: Locale): string {
  const on = S.resume.template === id;
  const index = TEMPLATE_IDS.indexOf(id), col = THUMB_COLS[index % 3];
  // Three rows of three since the asymmetric template arrived: the first row keeps the half pixel the app's host set it, the rows under it are whole.
  const row = Math.floor(index / 3), top = row === 0 ? 0 : 123.5 * row, tall = row === 0 ? 111.5 : 112;
  let inner = "";
  for (const item of page.items) if (!linked(item)) inner += pageItemHTML(item, true);
  for (const item of page.items) if (linked(item)) inner += pageItemHTML(item, true);
  const name = TEMPLATE_NAMES[locale][id], weight = on ? 500 : 400;
  return `<div class="topt" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(name)}" data-template="${id}" data-h="template-option-${id}" data-testid="template-option-${id}" style="left:${n(col.left)}px;top:${n(top)}px;width:${n(col.width)}px;height:${n(tall)}px;">
  <div class="thumb" style="height:${row === 0 ? 87.5 : 88}px;"><div class="mini" style="left:${n(col.inset)}px;"><div class="paper" style="width:595px;height:842px;transform:scale(${THUMB_SCALE});">${inner}</div></div><div class="ring${on ? " on" : ""}"${on ? "" : ` data-h="template-option-${id}" data-f="thumb"`}></div></div>
  ${T(name, 13, 16, { weight, color: on ? FG : MUTED, w: col.width, at: floor64((THUMB_COL_WIDTH - textWidth(name, 13, weight)) / 2), style: `position:absolute;left:0;top:${row === 0 ? 95.5 : 96}px;` })}
</div>`;
}

const FONT_LABEL: Record<string, string> = {
  inter: "Inter",
  system: "system-ui",
  helvetica: "Helvetica Neue",
  avenir: "Avenir Next",
  georgia: "Georgia",
  times: "Times New Roman",
};

/* ---- the inspector ---- */
function inspectorHTML(S: { resume: { template: TemplateId; style: ResumeStyle; basics: { avatar: string | null; showAvatar: boolean } } }, thumbs: Record<TemplateId, Page>, locale: Locale, fontMenuOpen = false): string {
  const w = WIN_COPY[locale];
  const st = S.resume.style;
  const fontId = st.font;
  const fontLabel = FONT_LABEL[fontId] ?? "Inter";
  const fontFamily = FONT_OPTIONS.find((f) => f.id === fontId)?.family ?? FONT_OPTIONS[0]!.family;
  const row = (rowId: string, setId: string, label: string, value: string, unit: string): string => {
    const setW = 251 - boxWidth(label, 13) - (unit ? 24 + boxWidth(unit, 13) : 12);
    return `<div class="srow" data-testid="${rowId}">${T(label, 13, 16)}<span class="set" data-testid="${setId}" style="width:${setW}px;">${T(value, 13, 16, { color: MUTED, align: "r", w: setW })}</span>${unit ? T(unit, 13, 16, { color: MUTED }) : ""}</div>`;
  };
  // The sample starts in standard density, so that segment is the one lit (D25). The row sits above the font, and the font menu opens under the font row.
  const activeDensity = densityOf(st);
  // The photo's switch, above the density: dimmed where the head keeps no photo, as the app's is.
  const avatarRow = `<div class="srow" data-testid="row-avatar">${T(w.showAvatar, 13, 16)}<span class="sp"></span>${toggleHTML(S.resume.basics.showAvatar, S.resume.basics.avatar === null, "setting-avatar", w.showAvatar)}</div>`;
  const densities = [["loose", w.densityLoose], ["standard", w.densityStandard], ["compact", w.densityCompact]] as const;
  const segW = (251 - boxWidth(w.density, 13) - 12 - 8) / 3;
  const densityRow = `<div class="srow" data-testid="row-density">${T(w.density, 13, 16)}<div class="dseg" role="tablist" aria-label="${esc(w.density)}" data-testid="setting-density">${densities.map(([id, label]) => {
    const on = id === activeDensity;
    return `<div class="dopt${on ? " on" : ""}" role="tab" tabindex="${on || (activeDensity === null && id === "loose") ? 0 : -1}" aria-selected="${on}" data-density="${id}" data-testid="setting-density-${id}">${T(label, 11, 16, { weight: on ? 500 : 400, w: segW, align: "c" })}</div>`;
  }).join("")}</div></div>`;
  const accent = st.accent.toUpperCase();
  const marginsMm = (st.margin / PT_PER_MM).toFixed(1);
  const fontMenu = fontMenuOpen
    ? `<div class="fmenu" role="listbox" aria-label="${esc(w.font)}" data-testid="font-menu">${FONT_OPTIONS.map((f) => {
        const label = FONT_LABEL[f.id] ?? f.id;
        const on = f.id === fontId;
        return `<div class="fopt${on ? " on" : ""}" role="option" tabindex="0" aria-selected="${on}" data-font="${f.id}" style="font-family:${f.family}"><span class="fchk">${on ? ic("check", 12, FG) : ""}</span><span>${esc(label)}</span></div>`;
      }).join("")}</div>`
    : "";
  return `<div class="group" data-testid="group-template">
    <div class="gtitle" ${fb("group-template", "title")} data-testid="group-template-toggle">${ic("chevron-down", 12)}${T(w.template, 13, 16, { weight: 500 })}</div>
    <div class="gcontent flush" data-testid="template-picker"><div class="tgrid">${TEMPLATE_IDS.map((id) => thumbHTML(thumbs[id]!, id, S, locale)).join("")}</div></div>
  </div>
  <div class="group" data-testid="group-style">
    <div class="gtitle" ${fb("group-style", "title")} data-testid="group-style-toggle">${ic("chevron-down", 12)}${T(w.style, 13, 16, { weight: 500 })}</div>
    <div class="gcontent" data-testid="style-settings" style="position:relative">
      <div class="scard">
        ${avatarRow}
        ${densityRow}
        <div class="srow frow" role="button" tabindex="0" aria-haspopup="listbox" aria-expanded="${fontMenuOpen}" data-font-trigger="1" data-testid="row-font" style="gap:0">${T(w.font, 13, 16)}<span class="set" data-testid="setting-font" style="width:${251 - boxWidth(w.font, 13)}px;">${T(fontLabel, 13, 16, { color: MUTED, align: "r", w: 251 - boxWidth(w.font, 13) })}</span></div>
        ${row("row-setting-size", "setting-size", w.fontSize, String(st.fontSize), "pt")}
        ${row("row-setting-leading", "setting-leading", w.lineHeight, String(st.lineHeight), "")}
        ${row("row-setting-gap", "setting-gap", w.sectionGap, String(st.sectionGap), "pt")}
        ${row("row-setting-margins", "setting-margins", w.margins, marginsMm, "mm")}
      </div>
      ${fontMenu}
      <div class="reset" role="button" tabindex="0" aria-label="${esc(w.reset)}" ${fb("style-reset", "reset")} data-testid="style-reset">${ic("undo-2", 14, INFO)}${T(w.reset, 13, 16, { color: INFO })}</div>
      <div class="acard" data-testid="accent-card">
        <div class="arow">${T(w.accent, 13, 16)}<span class="sp"></span><span class="adot" style="background:${st.accent}"></span><span class="ahex" data-testid="setting-accent-hex">${T(accent, 13, 16, { color: MUTED, align: "r", w: 88 })}</span></div>
        <div class="swatches" data-testid="setting-accent">${ACCENTS.map(([id, hex]) => {
          const on = st.accent.toUpperCase() === hex;
          return `<span class="swb${on ? " on" : ""}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${hex}" data-accent="${hex}" ${fb(`setting-accent-${id}`, on ? "" : "swatch")} data-testid="setting-accent-${id}" style="${on ? "border-color:var(--fg);" : ""}"><span class="d" style="background:${hex};${on ? "width:16px;height:16px;box-shadow:0 0 0 2px var(--sidebar);" : ""}"></span></span>`;
        }).join("")}</div>
      </div>
      <div class="acard" data-testid="preview-card" style="margin-top:12px">
        <div class="prow">${T(w.preview, 13, 16, { color: FG })}<span class="sp"></span>${T(`${fontLabel.toUpperCase()} ${st.fontSize} / ${st.lineHeight}`, 11, 14, { color: FAINT, ls: 0.275, tabular: true })}</div>
        <div class="psample"${st.fontSize > 10.5 ? ` style="height:${Math.round(12 + st.fontSize * st.lineHeight + 8)}px;"` : ""}>${T(w.typeSample, st.fontSize, st.lineHeight, { color: FG, family: fontFamily, id: "type-sample" })}</div>
      </div>
      <div class="hint" style="margin-top:12px">${T(w.inspectorHint, 11, 16, { color: MUTED })}</div>
    </div>
  </div>`;
}

/* ---- the left panel ---- */
const pill = (count: number): string => T(String(count), 10.5, 16, { weight: 500, color: MUTED, align: "c", w: Math.max(16, Math.ceil(textWidth(String(count), 10.5, 500) + 12 - 0.01)), pl: 6, pr: 6, pad: "0 6px", radius: "9999px", bg: "var(--well)" });
function sectionTitleHTML(S: Frame, module: string, tools: boolean, count: number, locale: Locale): string {
  return `<div class="sectitle" ${fb(`section-${module}`, "title")} data-testid="section-${module}">
  <div class="toggle" ${fb(`section-${module}-toggle`, "toggle")} data-testid="section-${module}-toggle">${ic("chevron-down", 12)}${ic(SECTION_ICON[module], 14)}${T(WIN_COPY[locale].sections[module], 13, 16, { weight: 500 })}</div>
  ${tools ? `<span class="tools" data-h="section-${module}" data-f="tools"><span class="tb" ${fb(`section-${module}-eye`, "tool")} data-testid="section-${module}-eye">${ic("eye", 14)}</span><span class="tb" ${fb(`section-${module}-rename`, "tool")} data-testid="section-${module}-rename">${ic("pen", 14)}</span><span class="tb" ${fb(`section-${module}-grip`, "tool")} data-testid="section-${module}-grip">${ic("grip-vertical", 14)}</span></span>` : ""}
  ${count ? `<span class="count" data-h="section-${module}" data-f="count" data-testid="section-${module}-count">${pill(count)}</span>` : ""}
</div>`;
}
/** The line a record shows under its name: what it was, and when. */
function subtitleOf(module: string, entry: Entry, locale: Locale): string {
  const w = WIN_COPY[locale];
  const value = (key: string): string => String(entry[key as keyof Entry] ?? "").trim();
  const what = module === "education" ? value("degree") || value("field") : module === "certificates" ? value("issuer") : module === "languages" ? w.proficiency[value("proficiency")] ?? value("proficiency") : value("role");
  const month = (text: string): string => (/^\d{4}-\d{2}$/.test(text) ? `${text.slice(0, 4)}.${Number(text.slice(5))}` : "");
  const when = module === "work" || module === "education" ? [month(value("start")), entry.current ? w.present : month(value("end"))].filter(Boolean).join(" – ") : "";
  return [what, when].filter(Boolean).join(" · ");
}
const richLine = (text: string, color = FG): string => T(text, 12, 16, { color });
function richCaret(x: number, y: number): string {
  return `<span class="rcaret" data-testid="rich-editor-caret" style="left:${n(x)}px;top:${n(y + 2)}px;"></span>`;
}
/** The summary, written as a rich editor shows it. */
function richCardHTML(S: Frame, locale: Locale, module: "summary" | "skills", placeholder: string): string {
  const text = (module === "summary" ? S.resume.summary : S.resume.skills).map((para) => para.runs.map((run) => run.text).join("")).join("\n");
  const focused = S.focus?.kind === "rich" && S.focus.module === module;
  const lines = wrapRich(text, 236);
  const height = Math.max(96, 20 + lines.length * 16);
  let body = "";
  if (text === "") body = wrapRich(placeholder, 236).map((line) => `<div class="ln">${richLine(line, MUTED)}</div>`).join("");
  else body = lines.map((line) => `<div class="ln">${richLine(line)}</div>`).join("");
  let caret = "";
  if (focused && S.caret) caret = richCaret(12 + textWidth(lines.at(-1)!, 12), 10 + (lines.length - 1) * 16);
  const tool = (name: string, id: string): string => `<span class="tb" ${fb(`input-${module}-${id}`, "tool")} data-testid="input-${module}-${id}">${ic(name, 14)}</span>`;
  const litCard = S.lit?.module === module && !S.lit.entryId;
  return `<div class="sec" data-testid="section-wrap-${module}">
  ${sectionTitleHTML(S, module, true, 0, locale)}
  <div class="card${litCard ? " lit" : ""}">
    <div class="toolbar" data-testid="input-${module}-toolbar">${tool("bold", "bold")}${tool("italic", "italic")}${tool("underline", "underline")}${tool("link", "link")}${tool("remove-formatting", "clear")}<span class="sp"></span>${tool("undo-2", "undo")}${tool("redo-2", "redo")}</div>
    <div class="rich" data-h="input-${module}" data-testid="input-${module}" style="height:${height}px;">${body}${caret}</div>
  </div>
</div>`;
}
const addRow = (S: Frame, module: string, locale: Locale): string => {
  return `<div class="add" ${fb(`add-${module}`, "add")} data-testid="add-${module}">${ic("plus", 14)}${T(WIN_COPY[locale].addEntry(module), 13, 16, { color: MUTED })}</div>`;
};
/** A form's text box: what the user wrote, or what it asks for. */
function controlHTML(S: Frame, key: string, text: string, o: { month?: boolean; boxW?: number; placeholder?: string } = {}): string {
  const focused = S.focus?.key === key;
  let shown = text;
  if (o.month) {
    const digits = text.replace(/[^\d]/g, "").slice(0, 6);
    shown = digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
  }
  // A value wider than its box is scrolled to its end while it is written, and shows its start once it is left.
  const room = (o.boxW ?? 236) - 14, natural = textWidth(shown, 12), over = natural > room + 0.01;
  const out = T(shown || o.placeholder || "", 12, 16, { color: shown ? FG : MUTED, clip: over, at: over && focused ? room - natural : 0 });
  const caret = focused && S.caret ? `<span class="icare" style="left:${n(over ? room - 1 : natural)}px;top:0;height:15px;background:var(--fg);"></span>` : "";
  return `<span class="fc${focused ? " focus" : ""}" ${fb(`fc-${key}`, "field")} data-testid="control-${key}" style="width:${n(o.boxW ?? 236)}px;"><span class="in">${out}${caret}</span></span>`;
}
function fieldHTML(id: string, label: string, optional: boolean, control: string, locale: Locale): string {
  return `<div class="field" data-testid="${id}">
  <div class="flabel">${T(label, 11, 14, { weight: 500, color: MUTED })}${optional ? T(WIN_COPY[locale].optionalSuffix, 11, 14, { color: FAINT }) : ""}</div>
  ${control}
</div>`;
}
/** Two colors, one into the other. */
function mix(a: string, b: string, p: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number): number => Math.round(((pa >> sh) & 255) * (1 - p) + ((pb >> sh) & 255) * p);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
const TITLE_KEY: Record<string, string> = { work: "company", education: "school", projects: "name", skills: "name", certificates: "name", languages: "name" };
const titleOf = (module: string, entry: Entry): string => String(entry[TITLE_KEY[module] as keyof Entry] ?? "").trim();
export const paraText = (para: RichBlock): string => para.runs.map((run) => run.text).join("");

/** A work record's form, as it stands open under its row. */
function workFormHTML(S: Frame, entry: Entry, locale: Locale, closing = false): { html: string; height: number } {
  const w = WIN_COPY[locale];
  const id = entry.id,
    key = (k: string): string => `${id}.${k}`;
  const p = entry._presentP ?? (entry.current ? 1 : 0);
  const dateBox = entry.current ? 168 : 80;
  const period = `<div class="period" data-testid="period-${id}">
  <div class="date">${fieldHTML(`field-${id}-start`, w.start, false, controlHTML(S, key("start"), entry.start, { month: true, boxW: dateBox }), locale)}</div>
  ${entry.current ? "" : `<div class="date">${fieldHTML(`field-${id}-end`, w.end, true, controlHTML(S, key("end"), entry.end, { month: true, boxW: dateBox }), locale)}</div>`}
  <div class="present" data-testid="period-${id}-present"><span class="sw${p >= 1 ? " on" : ""}" data-h="period-${id}-current" data-testid="period-${id}-current" style="${p >= 1 ? "" : `background:${mix("#E4E4E2", "#1B1B1A", p)};`}" role="switch" aria-label="${w.present}"><i style="${p >= 1 ? "" : `transform:translateX(${n(16 * p)}px);background:${mix("#7B7B78", "#FFFFFF", p)};`}"></i></span>${T(w.present, 11, 14, { color: MUTED })}</div>
</div>`;
  const paras = entry.description.length ? entry.description : [{ runs: [] }];
  let lines = 0, body = "", last = "";
  for (const para of paras) {
    const text = paraText(para);
    const wrapped = text === "" ? [""] : wrapRich(text, 200);
    for (const line of wrapped) {
      body += `<div class="ln"><span class="pmark">${T("•", 12, 16, { align: "r", w: 26 })}</span>${richLine(line)}</div>`;
      last = line;
      lines++;
    }
  }
  const descH = Math.max(96, 20 + lines * 16);
  if (closing) return { html: "", height: 292 + descH }; // folded away: the app drops what was in the form at once, and the room closes
  if (S.focus?.key === key("description") && S.caret) body += richCaret(12 + textWidth(last, 12), 10 + (lines - 1) * 16);
  const tool = (name: string, tool: string, on?: boolean): string => `<span class="tb${on ? " on" : ""}" ${fb(`points-${id}-description-${tool}`, on ? "toolOn" : "tool")} data-testid="points-${id}-description-${tool}">${ic(name, 14, on ? WHITE : undefined)}</span>`;
  const description = `<div class="field" data-testid="field-${id}-description">
  <div class="flabel">${T(w.description, 11, 14, { weight: 500, color: MUTED })}</div>
  <div style="display:flex;flex-direction:column">
    <div class="toolbar" data-testid="points-${id}-description-toolbar">${tool("bold", "bold")}${tool("italic", "italic")}${tool("underline", "underline")}${tool("link", "link")}${tool("list", "list", true)}${tool("indent-increase", "indent")}${tool("indent-decrease", "outdent")}${tool("remove-formatting", "clear")}<span class="sp"></span>${tool("undo-2", "undo")}${tool("redo-2", "redo")}</div>
    <div class="rich plist" data-h="points-${id}-description" data-testid="points-${id}-description" style="height:${descH}px;">${body}</div>
  </div>
</div>`;
  return { html: `<div class="eform" style="height:${292 + descH}px">
  ${fieldHTML(`field-${id}-company`, w.company, false, controlHTML(S, key("company"), entry.company), locale)}
  ${fieldHTML(`field-${id}-role`, w.role, true, controlHTML(S, key("role"), entry.role), locale)}
  ${fieldHTML(`field-${id}-location`, w.workLocation, true, controlHTML(S, key("location"), entry.location), locale)}
  ${period}
  ${description}
</div>`, height: 292 + descH };
}

function entryHTML(S: Frame, module: string, entry: Entry, locale: Locale): string {
  const id = entry.id;
  const title = titleOf(module, entry) || WIN_COPY[locale].entryTitleFallback[module];
  const sub = subtitleOf(module, entry, locale);
  const lit = S.lit?.module === module && S.lit?.entryId === id;
  const rowH = sub ? 54 : 48;
  const open = S.open?.id === id && module === "work" ? S.open : null;
  const built = open ? workFormHTML(S, entry, locale, open.closing) : null;
  const reveal = entry._reveal ?? 1, revealL = entry._revealL ?? 1;
  const form = built && open ? `<div class="fold" style="height:${n(built.height * (open.p ?? 0))}px;">${built.html}</div>` : "";
  // an entry just added takes its room under the layout spring (a little past it, then settled), its ink fading in
  const style = revealL < 1 ? `height:${n((rowH + 1 + (built ? built.height : 0)) * revealL)}px;overflow:hidden;${reveal < 1 ? `opacity:${n(reveal)};` : ""}` : "";
  return `<div class="entry" data-testid="entry-${id}"${style ? ` style="${style}"` : ""}>
  <div class="erow" style="height:${rowH}px;">
    <span class="dot${lit ? " lit" : ""}"></span>
    <div class="etoggle" ${fb(`entry-${id}-toggle`, "")} data-testid="entry-${id}-toggle" role="button" aria-label="${esc(title)}">${T(fitText(title, 186, 13, 500), 13, 17, { weight: 500, id: "entry-title", w: textWidth(title, 13, 500) > 186 ? 186 : undefined })}${sub ? T(fitText(sub, 186, 11), 11, 15, { color: MUTED, w: textWidth(sub, 11) > 186 ? 186 : undefined }) : ""}</div>
    <span class="menu" ${fb(`entry-${id}-menu`, "menu")} data-testid="entry-${id}-menu">${ic("grip-vertical", 16)}</span>
  </div>
  ${form}
</div>`;
}

/** The left panel: the head, the summary, and a section for each kind of record. */
function leftHTML(S: Frame, locale: Locale): string {
  const copy = WIN_COPY[locale];
  const R = S.resume, b = R.basics;
  let out = `<div class="sec" data-testid="section-wrap-basics">${sectionTitleHTML(S, "basics", false, 0, locale)}<div class="card${S.lit?.module === "basics" ? " lit" : ""}">
  <div class="brow arow" data-testid="field-basics-avatar">
    <span class="avatar" ${fb("change-avatar", "icon")} data-testid="change-avatar">${b.avatar ? `<img src="${b.avatar}" alt="">` : ic("image-plus", 16)}</span>
    ${T(copy.photo, 13, 16, { style: "flex:1;min-width:0" })}
    <span class="acts-r">${b.avatar ? `<span class="small ic-only" ${fb("remove-avatar", "icon")} data-testid="remove-avatar">${ic("trash-2", 13)}</span>` : ""}<span class="small" ${fb("change-avatar-text", "small")} data-testid="change-avatar-text">${T(copy.change, 13, 16, { color: MUTED })}</span></span>
  </div>`;
  for (const [key, label] of copy.basicsRows) {
    const value = b[key] ?? "";
    const w = 236 - boxWidth(label, 13) - 12;
    const focused = S.focus?.key === `basics.${key}`;
    const off = key === "website" ? 0.5 : 0;
    const shown = value || (key === "name" ? "" : copy.optional), natural = textWidth(shown, 13), over = natural > w + 0.01;
    // A value wider than its box is scrolled to its end while it is written, and shows its start once it is left.
    const end = w - natural;
    out += `<div class="brow${key === copy.basicsRows[copy.basicsRows.length - 1][0] && b.extras.length === 0 ? " last" : ""}" data-h="field-basics-${key}" data-testid="field-basics-${key}">${T(label, 13, 16, { style: `top:${off}px;` })}<div class="val" data-testid="input-basics-${key}" style="top:${off}px;">${T(shown, 13, 16, { color: MUTED, align: "r", w, clip: over, at: over && !focused ? 0 : undefined, style: "top:1px;" })}${focused && S.caret ? `<span class="icare" style="left:${n(over ? w - 1 : end)}px;top:1.5px;height:16px;background:var(--muted);"></span>` : ""}</div></div>`;
  }
  // What the user added to the head beside its fields, and the quiet row that adds one — drawn still, where the animation never goes (the window's script adds none).
  for (const extra of b.extras) {
    out += `<div class="brow" data-testid="extra-${esc(extra.id)}">${T(extra.label || copy.extrasLabel, 13, 16, { color: MUTED })}<div class="val">${T(extra.value || copy.extrasValue, 13, 16, { color: MUTED, align: "r" })}</div></div>`;
  }
  out += `<div class="add" data-testid="add-basics-extra">${ic("plus", 14)}${T(copy.extrasAdd, 13, 16, { color: MUTED })}</div>`;
  out += `</div></div>`;
  out += fieldsPanelHTML(S, locale);
  return out;
}

/** The sections after the head, and at their foot the quiet row that makes a module of the user's own — a picture of the app's panel, in the window's own words. */
export function fieldsPanelHTML(S: Frame, locale: Locale): string {
  const R = S.resume;
  let out = "";
  for (const m of R.sectionOrder) {
    if (m === "summary") out += richCardHTML(S, locale, "summary", WIN_COPY[locale].summaryPlaceholder);
    else if (m === "skills") out += richCardHTML(S, locale, "skills", WIN_COPY[locale].skillsPlaceholder);
    else out += `<div class="sec" data-testid="section-wrap-${m}">${sectionTitleHTML(S, m, true, R[m as ListModule].length, locale)}<div class="card">${R[m as ListModule].map((e) => entryHTML(S, m, e, locale)).join("")}${addRow(S, m, locale)}</div></div>`;
  }
  out += `<div class="add" data-testid="add-module">${ic("plus", 14)}${T(WIN_COPY[locale].addModule, 13, 16, { color: MUTED })}</div>`;
  return out;
}

/** One window: mounted into its host, drawn again from each frame it is given. `k` is the scale the design space is shown at. */
export interface Window {
  host: HTMLElement;
  mw: HTMLDivElement;
  k: number;
  hit: (x: number, y: number) => string[];
  render: (S: Frame) => void;
  paint: (S: Frame) => void;
  setLocale: (locale: Locale) => void;
  revealBlock: (ref: BlockRef) => void;
}

export interface WindowHandlers {
  onTemplate?: (id: TemplateId) => void;
  onDensity?: (density: Density) => void;
  onAccent?: (hex: string) => void;
  onFont?: (font: string) => void;
  onReset?: () => void;
  onFitOnePage?: () => void;
  onZoom?: (action: "in" | "out" | "fit") => void;
  onBlock?: (ref: BlockRef) => void;
}

export function createWindow(host: HTMLElement, thumbs: Record<TemplateId, Page>, initialLocale: Locale = "zh", handlers: WindowHandlers = {}): Window {
  let locale: Locale = initialLocale;
  let fontMenuOpen = false;
  let sparseDismissed = false;
  let lastSparse = false;
  let lastInspectorResume: { template: TemplateId; style: ResumeStyle; basics: { avatar: string | null; showAvatar: boolean } } = { template: "classic", style: { ...DEFAULT_STYLE }, basics: { avatar: null, showAvatar: true } };
  const mw = document.createElement("div");
  mw.className = "mw";
  mw.innerHTML = `<div class="hdr" data-testid="app-header"></div>
  <div class="body" data-testid="editor">
    <div class="cols" data-testid="editor-body">
      <div class="lcol" data-testid="left-column"><div class="fscroll" data-testid="fields-scroll"><div class="fbody"></div></div><div class="handle"></div></div>
      <div class="pcol" data-testid="preview-column"><div class="sban" data-testid="sparse-page-banner" style="display:none"></div><div class="pscroll" data-testid="preview-scroll"><div class="pages" data-testid="preview-pages"></div></div>
        <div class="zoom" data-testid="zoom-pill"></div>
        <div class="toast" data-testid="toast-1" style="display:none">${ic("circle-check", 15, OK)}<span class="tt">${T(WIN_COPY[locale].toastCreated, 12, 16, { weight: 500 })}</span><span class="tclose" data-testid="toast-close-1">${ic("x", 13, MUTED)}</span></div>
      </div>
      <div class="rcol" data-testid="inspector"><div class="ibody" data-testid="inspector-scroll"></div></div>
    </div>
    <div class="status" data-testid="status-bar"></div>
  </div>
  <div class="ptr" style="opacity:0"><svg width="13" height="19" viewBox="0 0 13 19"><path d="M1 1 L1 15.4 L4.6 12.2 L7 17.2 L9.3 16.1 L6.9 11.3 L11.7 11.3 Z" fill="#000" stroke="#FFF" stroke-width="1" stroke-linejoin="round"/></svg></div>`;
  host.appendChild(mw);
  const el = {
    hdr: mw.querySelector<HTMLElement>(".hdr")!, status: mw.querySelector<HTMLElement>(".status")!, fbody: mw.querySelector<HTMLElement>(".fbody")!, fscroll: mw.querySelector<HTMLElement>(".fscroll")!,
    banner: mw.querySelector<HTMLElement>(".sban")!, pages: mw.querySelector<HTMLElement>(".pages")!, pscroll: mw.querySelector<HTMLElement>(".pscroll")!, insp: mw.querySelector<HTMLElement>(".ibody")!, ptr: mw.querySelector<HTMLElement>(".ptr")!, toast: mw.querySelector<HTMLElement>(".toast")!, toastText: mw.querySelector<HTMLElement>(".toast .tt")!, zoom: mw.querySelector<HTMLElement>(".zoom")!,
  };
  const drawBanner = () => {
    const w = WIN_COPY[locale];
    el.banner.innerHTML = `${ic("info", 14, INFO)}<span class="smsg">${T(w.sparseLastPage, 12, 16)}</span><span class="sbtn" role="button" tabindex="0" data-testid="sparse-page-fit">${ic("minimize-2", 14, FG)}${T(w.fitOnePage, 12, 16)}</span><span class="sx" role="button" tabindex="0" aria-label="${esc(w.fitOnePage)}" data-testid="sparse-page-dismiss">${ic("x", 13, MUTED)}</span>`;
  };
  drawBanner();
  el.zoom.innerHTML = zoomPillInner({ zoom: "fit" }, locale);
  el.insp.innerHTML = inspectorHTML({ resume: lastInspectorResume }, thumbs, locale, fontMenuOpen);
  const redrawInspector = () => {
    // The inspector is set whole, so the control under the keyboard focus is a new element after it: the focus keeps its place by the rule in `focus.ts`.
    const active = document.activeElement;
    const was = active instanceof Element && el.insp.contains(active) ? controlOf(active) : null;
    el.insp.innerHTML = inspectorHTML({ resume: lastInspectorResume }, thumbs, locale, fontMenuOpen);
    const back = focusAfterRedraw(was, fontMenuOpen);
    if (back !== null) el.insp.querySelector<HTMLElement>(back)?.focus({ preventScroll: true });
  };
  const triggerInspector = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return;
    const fontOpt = target.closest<HTMLElement>("[data-font]");
    if (fontOpt) {
      fontMenuOpen = false;
      redrawInspector();
      handlers.onFont?.(fontOpt.dataset.font!);
      return;
    }
    if (target.closest("[data-font-trigger]")) {
      fontMenuOpen = !fontMenuOpen;
      redrawInspector();
      return;
    }
    if (fontMenuOpen) {
      fontMenuOpen = false;
      redrawInspector();
    }
    const tpl = target.closest<HTMLElement>("[data-template]");
    if (tpl) {
      handlers.onTemplate?.(tpl.dataset.template as TemplateId);
      return;
    }
    const dens = target.closest<HTMLElement>("[data-density]");
    if (dens) {
      handlers.onDensity?.(dens.dataset.density as Density);
      return;
    }
    const sw = target.closest<HTMLElement>("[data-accent]");
    if (sw) {
      handlers.onAccent?.(sw.dataset.accent!);
      return;
    }
    if (target.closest('[data-testid="style-reset"]')) {
      handlers.onReset?.();
    }
  };
  el.insp.addEventListener("click", (e) => triggerInspector(e.target));
  el.banner.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('[data-testid="sparse-page-fit"]')) handlers.onFitOnePage?.();
    else if (e.target.closest('[data-testid="sparse-page-dismiss"]')) {
      sparseDismissed = true;
      el.banner.style.display = "none";
    }
  });
  el.insp.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && fontMenuOpen) {
      fontMenuOpen = false;
      redrawInspector();
      return;
    }
    const seg = (e.target as Element | null)?.closest<HTMLElement>("[data-density]");
    if (seg && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const order: Density[] = ["loose", "standard", "compact"];
      const at = order.indexOf(seg.dataset.density as Density);
      const next = order[(at + (e.key === "ArrowRight" ? 1 : 2)) % order.length]!;
      el.insp.querySelector<HTMLElement>(`[data-density="${next}"]`)?.focus({ preventScroll: true });
      handlers.onDensity?.(next);
      return;
    }
    if (e.key !== "Enter" && e.key !== " ") return;
    if ((e.target as Element | null)?.closest("[data-template],[data-density],[data-accent],[data-testid='style-reset'],[data-font-trigger],[data-font]")) {
      e.preventDefault();
      triggerInspector(e.target);
    }
  });
  mw.addEventListener("click", (e) => {
    if (!fontMenuOpen) return;
    if (!(e.target instanceof Element) || !e.target.closest('[data-testid="row-font"],[data-testid="font-menu"]')) {
      fontMenuOpen = false;
      redrawInspector();
    }
  });
  const triggerZoom = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return;
    const btn = target.closest<HTMLElement>("[data-zoom]");
    if (!btn) return;
    const action = btn.dataset.zoom as "in" | "out" | "fit";
    handlers.onZoom?.(action);
  };
  el.zoom.addEventListener("click", (e) => triggerZoom(e.target));
  el.zoom.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if ((e.target as Element | null)?.closest("[data-zoom]")) {
      e.preventDefault();
      triggerZoom(e.target);
    }
  });
  el.pages.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    const hit = e.target.closest<HTMLElement>("[data-block-module]");
    if (!hit) return;
    const module = hit.dataset.blockModule!;
    const entryId = hit.dataset.blockEntry || undefined;
    handlers.onBlock?.(entryId ? { module, entryId } : { module });
  });
  const win: Window = {
    host, mw, k: 1,
    /** The key of the control under a point of the design space, as a pointer resting there would find it. */
    hit(x: number, y: number): string[] {
      const base = mw.getBoundingClientRect(), k = this.k;
      const clip = el.fscroll.getBoundingClientRect();
      const inField = x * k >= clip.left - base.left && y * k >= clip.top - base.top && y * k <= clip.bottom - base.top;
      const keys: string[] = [];
      for (const h of mw.querySelectorAll("[data-h]")) {
        if (h.closest(".fscroll") && !inField) continue;
        const r = h.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const l = (r.left - base.left) / k, t = (r.top - base.top) / k;
        if (x < l || x > l + r.width / k || y < t || y > t + r.height / k) continue;
        const key = h.getAttribute("data-h");
        if (key && !keys.includes(key)) keys.push(key);
      }
      return keys; // a section's title and the tool under the pointer are hovered together, as the app's groups are
    },
    render(S: Frame) {
      const C = S.changed!;
      if (C.head) el.hdr.innerHTML = headerHTML(S, locale);
      if (C.status) {
        el.status.innerHTML = statusHTML(S, locale);
        if (!S.sparseLastPage) sparseDismissed = false;
        lastSparse = S.sparseLastPage;
        el.banner.style.display = S.sparseLastPage && !sparseDismissed ? "flex" : "none";
      }
      if (C.left) {
        const prevScroll = el.fscroll.scrollTop;
        el.fbody.innerHTML = leftHTML(S, locale);
        if (!C.scroll) el.fscroll.scrollTop = prevScroll;
      }
      if (C.insp) {
        lastInspectorResume = { template: S.resume.template, style: { ...S.resume.style }, basics: { avatar: S.resume.basics.avatar, showAvatar: S.resume.basics.showAvatar } };
        redrawInspector();
      }
      if (C.page || C.scale) {
        // the page laid out again, or only brought closer: the sheet's size and the paper's scale, without drawing the page again
        const sheet = el.pages.firstElementChild as HTMLElement | null;
        if (C.page || !sheet) el.pages.innerHTML = pageHTML(S.page!, tintsOf(S), S.scale, S.blocks); // laid out by the first frame, before anything is drawn
        else {
          sheet.style.cssText = sheetSize(S.scale);
          (sheet.firstElementChild as HTMLElement).style.transform = `scale(${S.scale})`;
        }
      }
      if (C.pill) {
        el.zoom.innerHTML = zoomPillInner(S, locale);
        el.zoom.classList.toggle("stepped", S.zoom !== "fit");
      }
      if (C.scroll) el.fscroll.scrollTop = S.scroll;
      if (C.toast) {
        el.toast.style.display = S.toast < 0 ? "none" : "";
        if (S.toast >= 0) {
          el.toast.style.opacity = n(S.toast);
          el.toast.style.transform = `translateY(${n(24 * (1 - S.toast))}px)`;
        }
      }
      const ptr = S.pointer;
      if (ptr) {
        el.ptr.style.transform = `translate(${n(ptr.x)}px,${n(ptr.y)}px)`;
        el.ptr.style.opacity = n(ptr.o);
      }
      this.paint(S);
    },
    /** The feedback the moment has: for each control with a hover, a press or a focus ring under way. */
    paint(S: Frame) {
      for (const [key, p] of Object.entries(S.paint)) {
        const hp = p.hp ?? 0, pp = p.pp ?? 0, fp = p.fp ?? 0;
        for (const node of mw.querySelectorAll<HTMLElement>('[data-h="' + key + '"]')) {
          const kind = node.getAttribute("data-f");
          if (kind && FEEDBACK[kind]) FEEDBACK[kind]!(node.style, hp, pp, fp);
        }
      }
    },
    setLocale(next: Locale) {
      if (locale === next) return;
      locale = next;
      el.toastText.innerHTML = T(WIN_COPY[locale].toastCreated, 12, 16, { weight: 500 });
      drawBanner();
      el.banner.style.display = lastSparse && !sparseDismissed ? "flex" : "none";
      redrawInspector();
    },
    revealBlock(ref: BlockRef) {
      const target = (ref.entryId
        ? el.fbody.querySelector<HTMLElement>(`[data-testid="entry-${ref.entryId}"]`)
        : null) ?? el.fbody.querySelector<HTMLElement>(`[data-testid="section-wrap-${ref.module}"]`);
      if (!target) return;
      const top = Math.max(0, Math.min(el.fscroll.scrollHeight - el.fscroll.clientHeight, target.offsetTop - 16));
      el.fscroll.scrollTo({ top, behavior: "smooth" });
    },
  };
  return win;
}
/** What is lit on the page: the part being edited, and the one before it while the tint moves. */
function tintsOf(S: Frame): Tint[] {
  const out: Tint[] = [];
  const add = (ref: BlockRef | null, p: number) => {
    if (!ref || p <= 0) return;
    const box = S.blocks.find((b) => b.page === 0 && blockKey(b.ref) === blockKey(ref));
    if (box) out.push({ ...box, p });
  };
  add(S.lit, S.litP);
  if (S.litP < 1) add(S.litPrev, 1 - S.litP);
  return out;
}
