// How full a resume's pages sit, when the second page holds little enough
// to suggest pulling back onto one, and how far style settings can tighten
// within readable limits to fit onto one A4 page.
import { PT_PER_MM, readabilityLimits, styleLimits } from "../domain/resume";
import type { DensityStyle, Resume, ResumeStyle } from "../domain/resume";
import { layoutResume } from "./compose";
import type { Document, Page } from "./document";
import type { Measurer } from "./measure";

/** Share of the last page below which a two-page resume shows a fit-to-one-page hint. */
export const SPARSE_LAST_PAGE_THRESHOLD = 0.3;

export type OnePageAxis = "margin" | "sectionGap" | "lineHeight" | "fontSize";

export interface PageAnalysis {
  totalPages: number;
  lastPageFill: number;
  sparseLastPage: boolean;
}

export interface OnePageResult {
  fit: boolean;
  applied: boolean;
  style: ResumeStyle;
  changed: OnePageAxis[];
  overflowLines: number;
}

/** Content height used on `page` below `margin`, ignoring full-page background tints such as `twocolumn`'s sidebar band. */
function contentHeight(page: Page, margin: number): number {
  let bottom = 0;
  let hasContent = false;
  for (const item of page.items) {
    if (item.kind === "fill" && item.height > page.height - 1) continue;
    hasContent = true;
    bottom = Math.max(bottom, item.y + item.height);
  }
  return hasContent ? Math.max(0, bottom - margin) : 0;
}

/** Measures page count, last-page fill share, and whether a two-page resume has a sparse second page. */
export function analyzePages(document: Document, margin: number): PageAnalysis {
  const totalPages = document.pages.length;
  const last = document.pages[totalPages - 1];
  const room = Math.max(1, document.height - margin * 2);
  const used = last ? contentHeight(last, margin) : 0;
  const lastPageFill = Math.min(1, Math.max(0, used / room));
  return {
    totalPages,
    lastPageFill,
    sparseLastPage: totalPages === 2 && lastPageFill < SPARSE_LAST_PAGE_THRESHOLD,
  };
}

/** Candidate margins stepping down by 1mm from `fromPt` to `toPt`, landing on exact `toPt`. */
function marginSteps(fromPt: number, toPt: number): number[] {
  if (fromPt <= toPt + 0.01) return [];
  const fromMm = fromPt / PT_PER_MM;
  const toMm = toPt / PT_PER_MM;
  const steps: number[] = [];
  let mm = fromMm - Math.floor(fromMm) > 0.35 ? Math.floor(fromMm) : Math.floor(fromMm) - 1;
  while (mm > toMm + 0.05) {
    steps.push(Number((mm * PT_PER_MM).toFixed(2)));
    mm -= 1;
  }
  const final = Number(toPt.toFixed(2));
  if (steps.length === 0 || Math.abs(steps[steps.length - 1] - final) > 0.01) steps.push(final);
  return steps;
}

/** Candidate values stepping down by `step` from `from` to `to`, landing on exact `to`. */
function linearSteps(from: number, to: number, step: number): number[] {
  if (from <= to + 1e-6) return [];
  const round = (v: number) => Number(v.toFixed(2));
  const target = round(to);
  const steps: number[] = [];
  let value = round(from - step);
  while (value > target + 1e-6) {
    steps.push(value);
    value = round(value - step);
  }
  if (steps.length === 0 || steps[steps.length - 1] !== target) steps.push(target);
  return steps;
}

/**
 * Tightens style settings along margin -> sectionGap -> lineHeight -> fontSize until the resume
 * fits on one page, stopping at the first passing step. When one page cannot be reached within `limits`,
 * applies those readable bounds if doing so measurably reduces spillover rather than discarding all progress.
 */
export function optimizeToOnePage(resume: Resume, measurer: Measurer, limits: DensityStyle = readabilityLimits): OnePageResult {
  const current = resume.style;
  const initial = layoutResume(resume, measurer).document;
  if (initial.pages.length <= 1) return { fit: true, applied: false, style: { ...current }, changed: [], overflowLines: 0 };

  // Never loosen an axis the user already set tighter than the readable floor, nor go below inspector bounds.
  const floor: DensityStyle = {
    margin: Math.max(styleLimits.margin.min, Math.min(current.margin, limits.margin)),
    sectionGap: Math.max(styleLimits.sectionGap.min, Math.min(current.sectionGap, limits.sectionGap)),
    lineHeight: Math.max(styleLimits.lineHeight.min, Math.min(current.lineHeight, limits.lineHeight)),
    fontSize: Math.max(styleLimits.fontSize.min, Math.min(current.fontSize, limits.fontSize)),
  };

  const floorStyle: ResumeStyle = { ...current, ...floor };
  const floorDoc = layoutResume({ ...resume, style: floorStyle }, measurer).document;
  if (floorDoc.pages.length > 1) {
    const initialExtra = initial.pages.slice(1).reduce((sum, page) => sum + contentHeight(page, current.margin), 0);
    const floorExtra = floorDoc.pages.slice(1).reduce((sum, page) => sum + contentHeight(page, floor.margin), 0);
    const overflowLines = overflowLinesOf(floorDoc, floorStyle);
    const axes: readonly OnePageAxis[] = ["margin", "sectionGap", "lineHeight", "fontSize"];
    const floorChanged = axes.filter((axis) => floor[axis] < current[axis] - 0.01);
    const improves = floorChanged.length > 0 && (floorDoc.pages.length < initial.pages.length || floorExtra < initialExtra - 0.5);
    if (improves) {
      return { fit: false, applied: true, style: floorStyle, changed: floorChanged, overflowLines };
    }
    return { fit: false, applied: false, style: { ...current }, changed: [], overflowLines };
  }

  const candidate: ResumeStyle = { ...current };
  const changed: OnePageAxis[] = [];
  const schedule: [OnePageAxis, number[]][] = [
    ["margin", marginSteps(current.margin, floor.margin)],
    ["sectionGap", linearSteps(current.sectionGap, floor.sectionGap, styleLimits.sectionGap.step)],
    ["lineHeight", linearSteps(current.lineHeight, floor.lineHeight, styleLimits.lineHeight.step)],
    ["fontSize", linearSteps(current.fontSize, floor.fontSize, styleLimits.fontSize.step)],
  ];

  for (const [axis, steps] of schedule) {
    if (steps.length === 0) continue;
    changed.push(axis);
    for (const value of steps) {
      candidate[axis] = value;
      if (layoutResume({ ...resume, style: candidate }, measurer).document.pages.length <= 1) {
        return { fit: true, applied: true, style: candidate, changed, overflowLines: 0 };
      }
    }
  }

  return { fit: true, applied: true, style: floorStyle, changed, overflowLines: 0 };
}

/** Whether any style axis sits looser than `limits`, meaning one-page fitting still has room to tighten. */
export function hasTightenHeadroom(style: ResumeStyle, limits: DensityStyle = readabilityLimits): boolean {
  return (
    style.margin > Math.max(styleLimits.margin.min, limits.margin) + 0.01
    || style.sectionGap > Math.max(styleLimits.sectionGap.min, limits.sectionGap) + 0.01
    || style.lineHeight > Math.max(styleLimits.lineHeight.min, limits.lineHeight) + 0.005
    || style.fontSize > Math.max(styleLimits.fontSize.min, limits.fontSize) + 0.01
  );
}

/** Rough count of body lines remaining beyond Page 1 on a laid-out multi-page document. */
export function overflowLinesOf(document: Document, style: Pick<ResumeStyle, "margin" | "fontSize" | "lineHeight">): number {
  if (document.pages.length <= 1) return 0;
  const room = Math.max(1, document.height - style.margin * 2);
  const firstUsed = contentHeight(document.pages[0], style.margin);
  const firstRemaining = Math.max(0, room - firstUsed);
  const extraHeight = document.pages.slice(1).reduce((sum, page) => sum + contentHeight(page, style.margin), 0);
  const bodyLine = Math.max(1, style.fontSize * style.lineHeight);
  return Math.max(1, Math.ceil(Math.max(1, extraHeight - firstRemaining) / bodyLine));
}

/** Canonical string of everything in a resume that affects its laid-out pages. */
export function layoutFingerprint(resume: Resume): string {
  return JSON.stringify({
    template: resume.template,
    style: resume.style,
    basics: resume.basics,
    summary: resume.summary,
    work: resume.work,
    education: resume.education,
    projects: resume.projects,
    skills: resume.skills,
    certificates: resume.certificates,
    languages: resume.languages,
    sectionOrder: resume.sectionOrder,
    hidden: resume.hidden,
    sectionTitles: resume.sectionTitles,
  });
}
