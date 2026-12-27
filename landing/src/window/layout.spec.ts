import { describe, expect, test } from "bun:test";
import { A4, entry } from "./types";
import type { Item, Page, TemplateId } from "./types";
import { standInForThePage } from "./testing";

standInForThePage();
const { analyzePages, DEFAULT_STYLE, DENSITY_PRESETS, densityOf, layoutResume, optimizeToOnePage, TEMPLATE_DEFAULTS } = await import("./layout");
const { SAMPLE, SAMPLE_ZH } = await import("./sample");

const TEMPLATES: TemplateId[] = ["classic", "serif", "twocolumn", "swiss", "minimal", "timeline", "compact-career", "modern-header", "asymmetric-sidebar"];
const asTemplate = (id: TemplateId, resume = SAMPLE) => ({ ...resume, template: id, style: { ...resume.style, ...TEMPLATE_DEFAULTS[id]! } });
const inside = (page: Page, item: Page["items"][number]): boolean =>
  item.x >= -0.5 && item.y >= -0.5 && item.x + item.width <= page.width + 2.5 && item.y + item.height <= page.height + 0.5;

describe("the page's layout", () => {
  test("the sample fits on one A4 page", () => {
    const { pages } = layoutResume(SAMPLE);
    expect(pages.length).toBe(1);
    expect([pages[0]!.width, pages[0]!.height]).toEqual([A4.width, A4.height]);
  });

  test("a date-only job reserves a full line before the next job", () => {
    const work = ["2025", "2024"].map((year) => entry({ id: year, start: `${year}-01`, end: `${year}-12` }));
    const dates = layoutResume({ ...SAMPLE, work }).pages[0]!.items.filter((item) => item.kind === "text" && item.ref.module === "work" && item.ref.entryId);
    expect(dates.length).toBe(2);
    expect(dates[0]!.height).toBeGreaterThan(0);
    expect(dates[1]!.y).toBeGreaterThanOrEqual(dates[0]!.y + dates[0]!.height);
  });

  test("a justified mixed line shares space between Chinese characters when a long link wraps", () => {
    const link = "example.com/design-and-architecture/performance";
    const summary = [{ runs: [{ text: "负责 Web 平台研发和性能优化，设计并落地全链路监控，完善页面加载策略，整理研发实践和系统设计方案，详细项目文档见 " }, { text: link, link }], align: "justify" as const }];
    const text = layoutResume({ ...SAMPLE, summary }).pages[0]!.items.filter((item) => item.kind === "text" && item.ref.module === "summary");
    const spaces = text.filter((item) => item.kind === "text" && item.text === " ");
    expect(spaces.length).toBe(2);
    for (const space of spaces) expect(space.width).toBeLessThanOrEqual(SAMPLE.style.fontSize);
    const last = text.at(-2)!;
    expect(last.x + last.width).toBeCloseTo(A4.width - SAMPLE.style.margin);
    expect(text.at(-1)!.y).toBeGreaterThan(last.y);
  });

  test("an address longer than the column is broken where it stands, never run past the page", () => {
    const long = "https://example.com/" + "a-rather-long-segment-of-an-address/".repeat(12);
    const resume = { ...SAMPLE, basics: { ...SAMPLE.basics, website: long } };
    const { pages } = layoutResume(resume);
    const margin = resume.style.margin;
    for (const page of pages) {
      for (const item of page.items) {
        if (item.kind === "fill") continue;
        expect(item.x + item.width <= page.width - margin + 0.5).toBe(true);
      }
    }
    expect(pages.flatMap((page) => page.items).some((item) => item.kind === "text" && item.text.includes("a-rather-long-segment-of-an-address/"))).toBe(true);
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
      const shown = layoutResume(asTemplate(id)).pages.flatMap((page) => page.items).filter((i) => i.kind === "image");
      expect(shown.length).toBe(1);
      expect([shown[0]!.width, shown[0]!.height]).toEqual([64, 64]);
      const words = layoutResume(asTemplate(id)).pages[0]!.items.filter((i): i is Extract<Item, { kind: "text" }> => i.kind === "text" && i.ref?.module === "basics");
      const name = words.find((i) => i.text === "Sam Taylor")!;
      const first = words.reduce((top, i) => (i.y < top.y ? i : top));
      if (id === "serif") {
        expect(Math.abs(shown[0]!.x - (margin + (width - 64) / 2))).toBeLessThan(0.01);
        expect(shown[0]!.y).toBeLessThan(name.y);
      } else if (id === "twocolumn" || id === "asymmetric-sidebar") {
        const share = id === "twocolumn" ? 0.34 : 0.3;
        expect(Math.abs(shown[0]!.x - (margin + (Math.round(width * share) - 64) / 2))).toBeLessThan(0.01);
      } else {
        expect(shown[0]!.x).toBe(margin);
        expect(first.x).toBe(margin + 76);
      }
      const hidden = layoutResume({ ...asTemplate(id), basics: { ...SAMPLE.basics, showAvatar: false } });
      expect(hidden.pages.flatMap((page) => page.items).some((i) => i.kind === "image")).toBe(false);
      const withoutPhoto = layoutResume({ ...asTemplate(id), basics: { ...SAMPLE.basics, avatar: null } });
      expect(withoutPhoto.pages.flatMap((page) => page.items).some((i) => i.kind === "image")).toBe(false);
      const said = (laid: { pages: Page[] }) => laid.pages[0]!.items.filter((i): i is Extract<Item, { kind: "text" }> => i.kind === "text" && i.ref?.module === "basics").map((i) => [i.text, i.x, i.y]);
      expect(said(hidden)).toEqual(said(withoutPhoto));
    });
  }

  test("modern-header lays the head on a band of the accent's own tint, as wide as the column", () => {
    const margin = SAMPLE.style.margin;
    const width = A4.width - margin * 2;
    const page = layoutResume(asTemplate("modern-header")).pages[0]!;
    const fills = page.items.filter((i) => i.kind === "fill");
    expect(fills.length).toBe(1);
    const band = fills[0]!;
    expect(band.color).toBe("#0F766E14");
    expect(band.x).toBe(margin);
    expect(band.width).toBe(width);
    expect(band.y).toBe(margin - 6);
    const head = page.items.filter((i): i is Extract<Item, { kind: "text" }> => i.kind === "text" && i.ref?.module === "basics");
    for (const item of head) {
      expect(item.x >= band.x && item.x + item.width <= band.x + band.width && item.y >= band.y && item.y + item.height <= band.y + band.height ? "on the band" : `"${item.text}" off the band`).toBe("on the band");
    }
    const firstOfBody = page.items.find((i): i is Extract<Item, { kind: "text" }> => i.kind === "text" && i.ref?.module !== "basics");
    expect(firstOfBody === undefined || firstOfBody.y >= band.y + band.height ? "below the band" : `${firstOfBody?.text} stands on the band`).toBe("below the band");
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
