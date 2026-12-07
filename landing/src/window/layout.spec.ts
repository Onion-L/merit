// The page's layout without a browser: the sample on A4 pages, in each of the app's templates. The text engine here
// is a stand-in (see `testing.ts`), so what is checked is where things go, not how wide a line truly is.
import { describe, expect, test } from "bun:test";
import { A4 } from "./types";
import type { Page, TemplateId } from "./types";
import { standInForThePage } from "./testing";

standInForThePage();
const { analyzePages, DEFAULT_STYLE, DENSITY_PRESETS, densityOf, layoutResume, optimizeToOnePage, TEMPLATE_DEFAULTS } = await import("./layout");
const { SAMPLE, SAMPLE_ZH } = await import("./sample");

const TEMPLATES: TemplateId[] = ["classic", "serif", "twocolumn", "swiss", "minimal", "timeline"];
/** The résumé in a template, with the style the app gives the template. */
const asTemplate = (id: TemplateId, resume = SAMPLE) => ({ ...resume, template: id, style: { ...resume.style, ...TEMPLATE_DEFAULTS[id]! } });
const inside = (page: Page, item: Page["items"][number]): boolean =>
  item.x >= -0.5 && item.y >= -0.5 && item.x + item.width <= page.width + 2.5 && item.y + item.height <= page.height + 0.5;

describe("the page's layout", () => {
  test("the sample fits on one A4 page", () => {
    const { pages } = layoutResume(SAMPLE);
    expect(pages.length).toBe(1);
    expect([pages[0]!.width, pages[0]!.height]).toEqual([A4.width, A4.height]);
  });

  test("the Chinese sample fits on one A4 page across all templates with Chinese headings", () => {
    for (const id of TEMPLATES) {
      const { pages } = layoutResume(asTemplate(id, SAMPLE_ZH));
      expect(pages.length).toBe(1);
      const text = pages[0]!.items.filter((i) => i.kind === "text").map((i) => i.text).join(" ");
      expect(text).toContain("陈明远");
      expect(text).toContain("工作经历");
      for (const item of pages[0]!.items) expect(inside(pages[0]!, item)).toBe(true);
    }
  });

  test("in every template the sample stays inside its pages", () => {
    for (const id of TEMPLATES) {
      const { pages, blocks } = layoutResume(asTemplate(id));
      expect(pages.length).toBeGreaterThan(0);
      expect(pages.length).toBeLessThan(3);
      expect(blocks.length).toBeGreaterThan(10);
      for (const page of pages) {
        expect([page.width, page.height]).toEqual([A4.width, A4.height]);
        expect(page.items.length).toBeGreaterThan(20);
        for (const item of page.items) expect(inside(page, item)).toBe(true);
      }
    }
  });

  test("an empty résumé is one blank page, and a hidden section leaves the page", () => {
    const sample = SAMPLE;
    const empty = { ...sample, basics: { ...sample.basics, name: "", title: "", email: "", phone: "", location: "", website: "", avatar: null }, summary: [], work: [], education: [], projects: [], skills: [], certificates: [], languages: [] };
    expect(layoutResume(empty).pages.length).toBe(1);
    const hidden = { ...sample, hidden: [...sample.hidden, "work", "education", "skills", "certificates", "languages", "summary"] };
    const { blocks } = layoutResume(hidden);
    expect(blocks.every((block) => block.ref.module === "basics")).toBe(true);
  });

  test("the default style reads as standard, and each density preset reads as itself", () => {
    expect(densityOf(DEFAULT_STYLE)).toBe("standard");
    for (const id of ["loose", "standard", "compact"] as const) {
      expect(densityOf({ ...DEFAULT_STYLE, ...DENSITY_PRESETS[id] })).toBe(id);
    }
  });

  test("page analysis detects sparse overflow in loose density and one-page optimization pulls it back onto one page", () => {
    const looseSample = { ...SAMPLE, style: { ...SAMPLE.style, ...DENSITY_PRESETS.loose } };
    const laid = layoutResume(looseSample);
    expect(laid.pages.length).toBeGreaterThanOrEqual(2);
    const analysis = analyzePages(laid, looseSample.style.margin);
    expect(analysis.totalPages).toBe(laid.pages.length);
    const res = optimizeToOnePage(looseSample);
    expect(res.fit).toBe(true);
    expect(layoutResume({ ...looseSample, style: res.style }).pages.length).toBe(1);
  });

  test("the head's extras are said after the ways to reach the person", () => {
    const said = (resume: typeof SAMPLE) => layoutResume(resume).pages.flatMap((page) => page.items).filter((i) => i.kind === "text").map((i) => i.text).join(" ");
    const withExtras = { ...SAMPLE, basics: { ...SAMPLE.basics, extras: [{ id: "x1", label: "WeChat", value: "wx-12345" }, { id: "x2", label: "Job status", value: "Open to work" }] } };
    const text = said(withExtras);
    expect(text).toContain("WeChat: wx-12345");
    expect(text.indexOf("WeChat: wx-12345")).toBeGreaterThan(text.indexOf("example.com/sam-taylor"));
  });

  test("blank extras leave the layout as it was", () => {
    const blank = { ...SAMPLE, basics: { ...SAMPLE.basics, extras: [{ id: "b1", label: "", value: "" }, { id: "b2", label: "Half written", value: "  " }] } };
    expect(layoutResume(blank).pages).toEqual(layoutResume(SAMPLE).pages);
  });
});
