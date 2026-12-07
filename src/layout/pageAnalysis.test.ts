import { expect, test } from "nsh/test";
import { PT_PER_MM, densityPresets, readabilityLimits, styleLimits } from "../domain/resume";
import { createSampleResume } from "../domain/sample";
import { bulletRich, plainRich } from "../domain/rich";
import type { Resume } from "../domain/resume";
import { installTranslations } from "../i18n";
import { layoutResume } from "./compose";
import { Measurer } from "./measure";
import { SPARSE_LAST_PAGE_THRESHOLD, analyzePages, hasTightenHeadroom, layoutFingerprint, optimizeToOnePage, overflowLinesOf } from "./pageAnalysis";

const measurer = new Measurer();

installTranslations();

/** Builds a sample-based resume with `jobCount` extra work entries, set in standard density by default. */
function extendedSample(options: { template?: Resume["template"]; extraJobs?: number; bulletsPerJob?: number; summaryRepeat?: number; density?: keyof typeof densityPresets } = {}): Resume {
  const sample = createSampleResume();
  const preset = densityPresets[options.density ?? "standard"];
  const jobs = Array.from({ length: options.extraJobs ?? 0 }, (_, index) => ({
    id: `extra-${index}`,
    company: `Extension Studio ${index + 1}`,
    role: "Senior Product Engineer",
    location: "Remote",
    start: "2019-01",
    end: "2021-01",
    current: false,
    description: bulletRich(
      Array.from({ length: options.bulletsPerJob ?? 3 }, (__, line) => `Shipped milestone ${line + 1} with measurable improvements in latency and layout clarity.`),
    ),
  }));
  const summary =
    options.summaryRepeat && options.summaryRepeat > 1
      ? plainRich("Product engineer focused on typography, layout clarity, and fast native interfaces. ".repeat(options.summaryRepeat))
      : sample.summary;
  return {
    ...sample,
    template: options.template ?? "classic",
    style: { ...sample.style, ...preset },
    summary,
    work: [...sample.work, ...jobs],
  };
}

test("page analysis reports single page without flagging sparse last page", () => {
  const resume = extendedSample();
  const { document } = layoutResume(resume, measurer);
  const analysis = analyzePages(document, resume.style.margin);
  expect(analysis.totalPages).toBe(1);
  expect(analysis.lastPageFill).toBeGreaterThan(0.5);
  expect(analysis.sparseLastPage).toBe(false);
});

test("page analysis flags two pages below 30% fill across classic and twocolumn, and ignores pages at or above 30% or 3+ pages", () => {
  // Sparse two-page classic resume (< 30% on page 2).
  let sparseClassic: Resume | null = null;
  for (let repeat = 2; repeat <= 16; repeat++) {
    const candidate = extendedSample({ extraJobs: 1, bulletsPerJob: 2, summaryRepeat: repeat });
    const { document } = layoutResume(candidate, measurer);
    const analysis = analyzePages(document, candidate.style.margin);
    if (analysis.totalPages === 2 && analysis.lastPageFill > 0.03 && analysis.lastPageFill < SPARSE_LAST_PAGE_THRESHOLD) {
      sparseClassic = candidate;
      expect(analysis.sparseLastPage).toBe(true);
      break;
    }
  }
  expect(sparseClassic).not.toBeNull();

  // Sparse two-page twocolumn resume must ignore the full-page sidebar tint fill when measuring fill.
  let sparseTwoCol: Resume | null = null;
  for (let extra = 1; extra <= 4; extra++) {
    for (let repeat = 1; repeat <= 16; repeat++) {
      const candidate = extendedSample({ template: "twocolumn", extraJobs: extra, bulletsPerJob: 2, summaryRepeat: repeat });
      const { document } = layoutResume(candidate, measurer);
      const analysis = analyzePages(document, candidate.style.margin);
      if (analysis.totalPages === 2 && analysis.lastPageFill > 0.02 && analysis.lastPageFill < SPARSE_LAST_PAGE_THRESHOLD) {
        sparseTwoCol = candidate;
        expect(analysis.sparseLastPage).toBe(true);
        break;
      }
    }
    if (sparseTwoCol) break;
  }
  expect(sparseTwoCol).not.toBeNull();

  // Dense two-page resume (>= 30% fill on page 2) is NOT flagged as sparse.
  const denseTwoPage = extendedSample({ extraJobs: 3, bulletsPerJob: 4 });
  const denseAnalysis = analyzePages(layoutResume(denseTwoPage, measurer).document, denseTwoPage.style.margin);
  expect(denseAnalysis.totalPages).toBe(2);
  expect(denseAnalysis.lastPageFill).toBeGreaterThanOrEqual(SPARSE_LAST_PAGE_THRESHOLD);
  expect(denseAnalysis.sparseLastPage).toBe(false);

  // 3+ pages is NOT flagged as sparse even if page 3 is tiny.
  const threePage = extendedSample({ extraJobs: 7, bulletsPerJob: 5 });
  const threeAnalysis = analyzePages(layoutResume(threePage, measurer).document, threePage.style.margin);
  expect(threeAnalysis.totalPages).toBeGreaterThanOrEqual(3);
  expect(threeAnalysis.sparseLastPage).toBe(false);
});

test("one-page optimization is a no-op when already 1 page", () => {
  const resume = extendedSample();
  const result = optimizeToOnePage(resume, measurer);
  expect(result.fit).toBe(true);
  expect(result.applied).toBe(false);
  expect(result.changed).toEqual([]);
  expect(result.overflowLines).toBe(0);
  expect(result.style).toEqual(resume.style);
});

test("one-page optimization follows strict priority order margin -> sectionGap -> lineHeight -> fontSize", () => {
  // Stage 1: Margin reduction alone fits a barely overflowing resume -> stops cleanly before touching sectionGap/lineHeight/fontSize.
  let stage1: Resume | null = null;
  for (let repeat = 2; repeat <= 18; repeat++) {
    const candidate = extendedSample({ extraJobs: 1, bulletsPerJob: 1, summaryRepeat: repeat });
    if (layoutResume(candidate, measurer).document.pages.length !== 2) continue;
    const res = optimizeToOnePage(candidate, measurer);
    if (res.fit && res.changed.length === 1 && res.changed[0] === "margin") {
      stage1 = candidate;
      expect(res.style.margin).toBeLessThan(candidate.style.margin);
      expect(res.style.margin).toBeGreaterThanOrEqual(readabilityLimits.margin);
      expect(res.style.sectionGap).toBe(candidate.style.sectionGap);
      expect(res.style.lineHeight).toBe(candidate.style.lineHeight);
      expect(res.style.fontSize).toBe(candidate.style.fontSize);
      expect(layoutResume({ ...candidate, style: res.style }, measurer).document.pages.length).toBe(1);
      break;
    }
  }
  expect(stage1).not.toBeNull();

  // Stage 2: Tighter overflow reaches sectionGap after margin hits its floor, leaving lineHeight and fontSize untouched.
  let stage2: Resume | null = null;
  for (let bullets = 2; bullets <= 4; bullets++) {
    for (let repeat = 1; repeat <= 16; repeat++) {
      const candidate = extendedSample({ extraJobs: 1, bulletsPerJob: bullets, summaryRepeat: repeat });
      if (layoutResume(candidate, measurer).document.pages.length !== 2) continue;
      const res = optimizeToOnePage(candidate, measurer);
      if (res.fit && res.changed.includes("sectionGap") && !res.changed.includes("lineHeight") && !res.changed.includes("fontSize")) {
        stage2 = candidate;
        expect(res.style.margin).toBe(readabilityLimits.margin);
        expect(res.style.sectionGap).toBeLessThan(candidate.style.sectionGap);
        expect(res.style.lineHeight).toBe(candidate.style.lineHeight);
        expect(res.style.fontSize).toBe(candidate.style.fontSize);
        expect(layoutResume({ ...candidate, style: res.style }, measurer).document.pages.length).toBe(1);
        break;
      }
    }
    if (stage2) break;
  }
  expect(stage2).not.toBeNull();

  // Stage 3: Tighter overflow reaches lineHeight after margin and sectionGap hit their floors, leaving fontSize untouched.
  let stage3: Resume | null = null;
  for (let extra = 1; extra <= 2; extra++) {
    for (let bullets = 2; bullets <= 4; bullets++) {
      for (let repeat = 1; repeat <= 16; repeat++) {
        const candidate = extendedSample({ extraJobs: extra, bulletsPerJob: bullets, summaryRepeat: repeat });
        if (layoutResume(candidate, measurer).document.pages.length !== 2) continue;
        const res = optimizeToOnePage(candidate, measurer);
        if (res.fit && res.changed.includes("lineHeight") && !res.changed.includes("fontSize")) {
          stage3 = candidate;
          expect(res.changed).toEqual(["margin", "sectionGap", "lineHeight"]);
          expect(res.style.margin).toBe(readabilityLimits.margin);
          expect(res.style.sectionGap).toBe(readabilityLimits.sectionGap);
          expect(res.style.lineHeight).toBeLessThan(candidate.style.lineHeight);
          expect(res.style.lineHeight).toBeGreaterThanOrEqual(readabilityLimits.lineHeight);
          expect(res.style.fontSize).toBe(candidate.style.fontSize);
          expect(layoutResume({ ...candidate, style: res.style }, measurer).document.pages.length).toBe(1);
          break;
        }
      }
      if (stage3) break;
    }
    if (stage3) break;
  }
  expect(stage3).not.toBeNull();

  // Stage 4: Deeper 2-page overflow reaches fontSize only after margin, sectionGap, and lineHeight hit their floors.
  let stageFont: Resume | null = null;
  for (let extra = 2; extra <= 3; extra++) {
    for (let bullets = 2; bullets <= 5; bullets++) {
      for (let repeat = 1; repeat <= 10; repeat++) {
        const candidate = extendedSample({ extraJobs: extra, bulletsPerJob: bullets, summaryRepeat: repeat });
        if (layoutResume(candidate, measurer).document.pages.length !== 2) continue;
        const res = optimizeToOnePage(candidate, measurer);
        if (res.fit && res.changed.includes("fontSize")) {
          stageFont = candidate;
          expect(res.changed).toEqual(["margin", "sectionGap", "lineHeight", "fontSize"]);
          expect(res.style.margin).toBe(readabilityLimits.margin);
          expect(res.style.sectionGap).toBe(readabilityLimits.sectionGap);
          expect(res.style.lineHeight).toBe(readabilityLimits.lineHeight);
          expect(res.style.fontSize).toBeGreaterThanOrEqual(readabilityLimits.fontSize);
          expect(res.style.fontSize).toBeLessThan(candidate.style.fontSize);
          expect(layoutResume({ ...candidate, style: res.style }, measurer).document.pages.length).toBe(1);
          break;
        }
      }
      if (stageFont) break;
    }
    if (stageFont) break;
  }
  expect(stageFont).not.toBeNull();
});

test("one-page optimization tightens to readable limits when looser settings still leave lines over, and makes no change once already at readable limits", () => {
  const heavy = extendedSample({ extraJobs: 6, bulletsPerJob: 5 });
  const before = { ...heavy.style };
  const tightened = optimizeToOnePage(heavy, measurer);
  expect(tightened.fit).toBe(false);
  expect(tightened.applied).toBe(true);
  expect(tightened.style).toEqual({ ...before, ...readabilityLimits });
  expect(tightened.changed).toEqual(["margin", "sectionGap", "lineHeight", "fontSize"]);
  expect(tightened.overflowLines).toBeGreaterThan(5);
  expect(hasTightenHeadroom(before)).toBe(true);
  expect(hasTightenHeadroom(tightened.style)).toBe(false);

  // Repeating once already at the readable floor keeps style untouched with the exact overflow line count.
  const atFloor: Resume = { ...heavy, style: tightened.style };
  const repeat = optimizeToOnePage(atFloor, measurer);
  expect(repeat.fit).toBe(false);
  expect(repeat.applied).toBe(false);
  expect(repeat.changed).toEqual([]);
  expect(repeat.style).toEqual(tightened.style);
  expect(repeat.overflowLines).toBe(overflowLinesOf(layoutResume(atFloor, measurer).document, atFloor.style));

  // Even when a user previously set a tighter margin below the floor, optimization never loosens it back up.
  const tightUser: Resume = { ...heavy, style: { ...heavy.style, margin: styleLimits.margin.min } };
  const customRes = optimizeToOnePage(tightUser, measurer);
  expect(customRes.fit).toBe(false);
  expect(customRes.applied).toBe(true);
  expect(customRes.style.margin).toBe(styleLimits.margin.min);

  // Line heights and margins stay free of floating-point noise (e.g. "1.2999999999999998").
  const slightlySmaller = extendedSample({ extraJobs: 1, bulletsPerJob: 2, summaryRepeat: 6 });
  const clean = optimizeToOnePage(slightlySmaller, measurer);
  expect(clean.fit).toBe(true);
  expect(clean.applied).toBe(true);
  expect(String(clean.style.lineHeight).length).toBeLessThanOrEqual(4);
  expect(Number((clean.style.margin / PT_PER_MM).toFixed(1))).toBeGreaterThanOrEqual(12);
});

test("layoutFingerprint ignores document metadata such as name/timestamps and detects content, hidden, and style changes", () => {
  const base = extendedSample();
  const renamed = { ...base, id: "other", name: "Another Title", updatedAt: base.updatedAt + 9999 };
  expect(layoutFingerprint(base)).toBe(layoutFingerprint(renamed));

  expect(layoutFingerprint({ ...base, hidden: ["languages"] })).not.toBe(layoutFingerprint(base));
  expect(layoutFingerprint({ ...base, template: "serif" })).not.toBe(layoutFingerprint(base));
  expect(layoutFingerprint({ ...base, style: { ...base.style, fontSize: 11 } })).not.toBe(layoutFingerprint(base));
  expect(layoutFingerprint({ ...base, summary: plainRich("Trimmed") })).not.toBe(layoutFingerprint(base));
});
