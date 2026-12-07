// The page's layout without a browser: the sample on A4 pages, in each of the app's templates. The text engine here
// is a stand-in (see `testing.ts`), so what is checked is where things go, not how wide a line truly is.
import { describe, expect, test } from "bun:test";
import { A4 } from "./types";
import type { Item, Page, TemplateId } from "./types";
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

  for (const id of TEMPLATES) {
    test(`the head draws its photo in ${id} at the one size, and hides it whole when the résumé does not`, () => {
      const margin = SAMPLE.style.margin;
      const width = A4.width - margin * 2;
      // Shown: one photo, at the size every template keeps it.
      const shown = layoutResume(asTemplate(id)).pages.flatMap((page) => page.items).filter((i) => i.kind === "image");
      expect(shown.length).toBe(1);
      expect([shown[0]!.width, shown[0]!.height]).toEqual([64, 64]);
      const words = layoutResume(asTemplate(id)).pages[0]!.items.filter((i): i is Extract<Item, { kind: "text" }> => i.kind === "text" && i.ref?.module === "basics");
      const name = words.find((i) => i.text === "Sam Taylor")!;
      // A centered look hangs the photo over the name; a side column centers it in its own width; the others set the words beside it.
      const first = words.reduce((top, i) => (i.y < top.y ? i : top));
      if (id === "serif") {
        expect(Math.abs(shown[0]!.x - (margin + (width - 64) / 2))).toBeLessThan(0.01);
        expect(shown[0]!.y).toBeLessThan(name.y);
      } else if (id === "twocolumn") {
        expect(Math.abs(shown[0]!.x - (margin + (Math.round(width * 0.34) - 64) / 2))).toBeLessThan(0.01);
      } else {
        expect(shown[0]!.x).toBe(margin);
        expect(first.x).toBe(margin + 76);
      }
      // Hidden: the photo is nowhere, and the head lays out as if there were no photo at all.
      const hidden = layoutResume({ ...asTemplate(id), basics: { ...SAMPLE.basics, showAvatar: false } });
      expect(hidden.pages.flatMap((page) => page.items).some((i) => i.kind === "image")).toBe(false);
      const withoutPhoto = layoutResume({ ...asTemplate(id), basics: { ...SAMPLE.basics, avatar: null } });
      expect(withoutPhoto.pages.flatMap((page) => page.items).some((i) => i.kind === "image")).toBe(false);
      const said = (laid: { pages: Page[] }) => laid.pages[0]!.items.filter((i): i is Extract<Item, { kind: "text" }> => i.kind === "text" && i.ref?.module === "basics").map((i) => [i.text, i.x, i.y]);
      expect(said(hidden)).toEqual(said(withoutPhoto));
    });
  }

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
