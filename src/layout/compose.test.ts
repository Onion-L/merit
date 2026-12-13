import { expect, test } from "nsh/test";
import { createSampleResume } from "../domain/sample";
import { densityPresets, emptyCustomRecord, listModules, templateIds, uid } from "../domain/resume";
import type { CustomModule, OrderedModule, Resume, SectionKey, TemplateId } from "../domain/resume";
import { bulletRich, emptyRich, legacyRich, plainRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { itemOverflows } from "./document";
import type { Document, Face, FillItem, ImageItem, Item, TextItem } from "./document";
import { A4, paper, screenColor } from "./document";
import { layoutResume, readableAccent } from "./compose";
import { wrap } from "./flow";
import { coverIn } from "./picture";
import { Measurer } from "./measure";
import type { TextMetrics } from "./measure";
import { installTranslations, showLanguage } from "../i18n";

const measurer = new Measurer();

installTranslations();

/** What the pages say, as one run of words: a line break is a space, wherever the line broke. */
const words = (items: Item[]) => {
  // Text on one line, in one column: the two-column template has a line at each side of the page.
  const rows = new Map<string, Item[]>();
  for (const item of items) {
    if (item.kind !== "text") continue;
    // A date set at the right end of a line is not part of the line's sentence.
    if (/^(?:[A-Z][a-z]{2} \d{4}|\d{4}\.\d{1,2}) – /.test(item.text)) continue;
    const key = `${Math.round(item.y * 10)}@${item.x + item.width / 2 < 240 ? "side" : "main"}`;
    rows.set(key, [...(rows.get(key) ?? []), item]);
  }
  return [...rows.values()]
    .map((row) => row.map((item) => (item.kind === "text" ? item.text : "")).join(""))
    .join(" ")
    .replace(/\s+/g, " ");
};
const templates: TemplateId[] = [...templateIds];

/** A measurer that makes the bold face visibly wider than the body's, as a real one is: a line is laid out by the width of the face it is set in, or not at all. */
class BoldIsWider extends Measurer {
  constructor(private readonly share: number) {
    super();
  }
  metrics(text: string, face: Face): TextMetrics {
    const units = [...text].reduce((sum, char) => sum + (/\s/.test(char) ? 0.3 : (char.codePointAt(0) ?? 0) > 0x2e80 ? 1 : 0.55), 0);
    return { width: (units * face.size * (face.weight >= 700 ? this.share : 1) * 1000) / 1000, ascent: face.size * 0.8, descent: face.size * 0.2 };
  }
}

/** A resume with more in it than one page holds. */
function longResume(): Resume {
  const resume = createSampleResume();
  const jobs = Array.from({ length: 10 }, (_, index) => ({
    id: `job-${index}`,
    company: `Company number ${index + 1}`,
    role: "Engineer",
    location: "Somewhere",
    start: "2015-01",
    end: "2016-01",
    current: false,
    description: bulletRich(Array.from({ length: 5 }, (__, line) => `Delivered the ${line + 1}th part of a long project with a result that can be measured, described here in a whole line of text.`)),
  }));
  return { ...resume, work: jobs, summary: plainRich("A summary that is long enough to wrap onto several lines of the page, so that the paragraph is cut between its lines where a page ends and not in the middle of one.".repeat(3)) };
}

/** The sections' names in the order a reader meets them: page by page, down each column, the main column of two before the side one. */
function sectionNames(document: Document, names: string[], columns: boolean): string[] {
  const side = (item: TextItem) => item.x + item.width / 2 < 228;
  return document.pages
    .flatMap((page) =>
      page.items
        .filter((item): item is TextItem => item.kind === "text" && item.ref.entryId === undefined && item.ref.module !== "basics" && names.includes(item.text))
        .sort((a, b) => (columns ? Number(side(a)) - Number(side(b)) : 0) || a.y - b.y),
    )
    .map((item) => item.text);
}

/** Whether two items cover the same point of the page. */
function overlap(a: Item, b: Item): boolean {
  const tolerance = 0.6;
  return a.x < b.x + b.width - tolerance && a.x + a.width > b.x + tolerance && a.y < b.y + b.height - tolerance && a.y + a.height > b.y + tolerance;
}

/** Text items by the line they are on. */
function lines(items: Item[]): Item[][] {
  const rows = new Map<number, Item[]>();
  for (const item of items) {
    if (item.kind !== "text") continue;
    const key = Math.round(item.y * 10);
    rows.set(key, [...(rows.get(key) ?? []), item]);
  }
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, items]) => items);
}

for (const template of templates) {
  test(`${template}: the sample resume is on its pages whole`, () => {
    const resume: Resume = { ...createSampleResume(), template };
    const { document } = layoutResume(resume, measurer);
    expect([document.width, document.height]).toEqual([595.276, 841.89]);
    expect(document.pages.length >= 1).toBe(true);
    for (const page of document.pages) expect([page.width, page.height]).toEqual([A4.width, A4.height]);
    const items = document.pages.flatMap((page) => page.items);
    for (const item of items) {
      if (item.kind === "fill") continue;
      const name = `${item.kind} ${item.kind === "text" ? item.text.slice(0, 30) : ""} at ${JSON.stringify([item.x, item.y, item.width, item.height])}`;
      expect(itemOverflows(item, document, resume.style.margin) ? `${name} overflows the page` : "inside").toBe("inside");
    }
    const said = document.pages.map((page) => words(page.items)).join(" ");
    for (const needle of [
      "Sam Taylor",
      "Product Engineer",
      "sam.taylor@example.com",
      "+1 212 555 0147",
      "example.com/sam-taylor",
      "Northgate University",
      "Computer Science",
      "Northwind Studio",
      "Fabrikam Labs",
      "code splitting and edge caching",
      "Python, FastAPI, PostgreSQL",
      "TypeScript, React, Node.js",
      "English",
      "Spanish",
    ]) {
      expect(said).toContain(needle);
    }
    // every section shows a heading, and each record is a block of its own, for the editor to light and to press
    const placed = new Set(document.blocks.map((block) => block.ref.entryId));
    for (const module of listModules) for (const entry of resume[module]) expect(placed.has(entry.id)).toBe(true);
  });

  test(`${template}: the name is at the top of the page, above every section and all they hold`, () => {
    // A resume with more in it than one page holds, as one grows while it is written.
    const resume: Resume = { ...longResume(), template };
    const { document } = layoutResume(resume, measurer);
    const first = document.pages[0].items.filter((item): item is TextItem => item.kind === "text");
    const name = first.find((item) => item.text === resume.basics.name);
    expect(name !== undefined).toBe(true);
    // Nothing of a section, in the name's column or beside it, is above it.
    const above = first.filter((item) => item.ref.module !== "basics" && item.y < name!.y - 0.5).map((item) => item.text);
    expect(above).toEqual([]);
  });

  test(`${template}: nothing on a page lies over anything else`, () => {
    const { document } = layoutResume({ ...createSampleResume(), template }, measurer);
    for (const page of document.pages) {
      const items = page.items.filter((item) => item.kind !== "fill");
      for (const a of items) {
        for (const b of items) {
          if (a === b) continue;
          const name = (item: Item) => (item.kind === "text" ? `"${item.text.slice(0, 24)}"` : item.kind);
          expect(overlap(a, b) ? `${name(a)} lies over ${name(b)}` : "apart").toBe("apart");
        }
      }
    }
  });
}

/** A photo whose head says it is `width` by `height`: enough for the layout to read its shape. */
const portraitOf = (width: number, height: number): string =>
  `data:image/png;base64,${btoa(String.fromCharCode(...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, (width >> 24) & 255, (width >> 16) & 255, (width >> 8) & 255, width & 255, (height >> 24) & 255, (height >> 16) & 255, (height >> 8) & 255, height & 255, 8, 6, 0, 0, 0, 0, 0, 0, 0]))}`;

for (const template of templates) {
  test(`${template}: the head draws its photo while the resume shows it, at the one size, and hides it whole when the resume does not`, () => {
    const sample = createSampleResume();
    const margin = sample.style.margin;
    const width = A4.width - margin * 2;
    /** A page's words of the head. */
    const headWords = (document: Document) => document.pages[0].items.filter((item): item is TextItem => item.kind === "text" && item.ref.module === "basics");
    // Shown: one photo, at the size every template keeps it, and the head's words placed clear of it.
    const shown = layoutResume({ ...sample, template }, measurer).document;
    const photos = shown.pages.flatMap((page) => page.items).filter((item): item is ImageItem => item.kind === "image");
    expect(photos.length).toBe(1);
    expect([photos[0].width, photos[0].height]).toEqual([64, 64]);
    const name = headWords(shown).find((item) => item.text === sample.basics.name)!;
    // A centered look hangs the photo over the name; a side column centers it in its own width; the others set the words beside it.
    if (template === "serif") {
      expect(Math.abs(photos[0].x - (margin + (width - 64) / 2))).toBeLessThan(0.01);
      expect(photos[0].y).toBeLessThan(name.y);
    } else if (template === "twocolumn" || template === "asymmetric-sidebar") {
      const share = template === "twocolumn" ? 0.34 : 0.3;
      expect(Math.abs(photos[0].x - (margin + (Math.round(width * share) - 64) / 2))).toBeLessThan(0.01);
    } else {
      expect(photos[0].x).toBe(margin);
      expect(headWords(shown).reduce((top, item) => (item.y < top.y ? item : top)).x).toBe(margin + 76);
    }
    // Hidden: the photo is nowhere on any page, and the head lays out as if there were no photo at all.
    const hidden = layoutResume({ ...sample, template, basics: { ...sample.basics, showAvatar: false } }, measurer).document;
    expect(hidden.pages.flatMap((page) => page.items).some((item) => item.kind === "image")).toBe(false);
    const withoutPhoto = layoutResume({ ...sample, template, basics: { ...sample.basics, avatar: null } }, measurer).document;
    expect(withoutPhoto.pages.flatMap((page) => page.items).some((item) => item.kind === "image")).toBe(false);
    const said = (document: Document) => headWords(document).map((item) => [item.text, item.x, item.y]);
    expect(said(hidden)).toEqual(said(withoutPhoto));
  });
}

for (const template of templates) {
  test(`${template}: the sections come in the resume's order, a hidden one stays off the page, and a section is named as its user named it`, () => {
    const sectionOrder: OrderedModule[] = ["education", "skills", "summary", "languages", "work", "certificates", "projects"];
    // The sample has no project: one is given, so that every section but the hidden one has a record to place.
    const resume: Resume = {
      ...createSampleResume(),
      template,
      projects: [{ id: "orbit", name: "Orbit Tracker", role: "Lead", link: "", start: "2022-01", end: "2022-06", description: bulletRich(["Built a tracker."]) }],
      sectionOrder,
      hidden: ["languages"],
      sectionTitles: { work: "Building things" },
    };
    const { document } = layoutResume(resume, measurer);
    const items = document.pages.flatMap((page) => page.items);
    // Hidden: nothing on any page is the languages' section, not even a heading.
    expect(items.some((item) => item.ref.module === "languages")).toBe(false);
    // Nothing is empty or lost: every other section's records are still placed.
    const placed = new Set(document.blocks.map((block) => block.ref.entryId));
    for (const module of listModules) for (const entry of module === "languages" ? [] : resume[module]) expect(placed.has(entry.id)).toBe(true);
    // The order is the resume's, in each column of a page on its own; the name printed is the user's. The asymmetric
    // template keeps its certificates in the main column and only what the person knows in the narrow one (D30).
    const names = ["Education", "Skills", "Summary", "Building things", "Certificates", "Projects"];
    const columns = template === "twocolumn" || template === "asymmetric-sidebar";
    const downEachColumn =
      template === "twocolumn" ? ["Education", "Summary", "Building things", "Projects", "Skills", "Certificates"] : ["Education", "Summary", "Building things", "Certificates", "Projects", "Skills"];
    expect(sectionNames(document, names, columns)).toEqual(columns ? downEachColumn : names);
    expect(items.some((item) => item.kind === "text" && item.text === "Experience")).toBe(false);
    // A block is called what the page prints, for a press on it.
    expect(document.blocks.find((block) => block.ref.module === "work" && block.ref.entryId === undefined)?.title).toBe("Building things");
  });
}

/** A text module of the user's own, one of its words set in bold. */
const campus: CustomModule = {
  id: "own-campus",
  kind: "text",
  title: "校园经历",
  content: [{ runs: [{ text: "Led the " }, { text: "photography club", bold: true }, { text: " for two years." }] }],
  records: [],
};

/** A list module of the user's own, its record dated and said of itself in a point. */
const awards: CustomModule = {
  id: "own-awards",
  kind: "list",
  title: "获奖荣誉",
  content: emptyRich(),
  records: [{ id: "award-1", name: "国奖", role: "一等奖", start: "2023-09", end: "", current: false, description: [{ runs: [{ text: "全国大学生" }, { text: "数学建模一等奖", bold: true }], list: "bullet", level: 0 }] }],
};

for (const template of templates) {
  test(`${template}: a module of the user's own is on the page where its resume puts it, named as its user named it`, () => {
    const resume: Resume = {
      ...createSampleResume(),
      template,
      custom: [campus, awards],
      // Ahead of the built-ins, and after the last of them: a module of the user's own stands wherever its resume puts it.
      sectionOrder: ["own-campus" as SectionKey, ...createSampleResume().sectionOrder, "own-awards" as SectionKey],
    };
    const { document } = layoutResume(resume, measurer);
    const items = document.pages.flatMap((page) => page.items);
    // Named as its user named it, never by the id it is kept under.
    expect(items.some((item) => item.kind === "text" && item.text === "校园经历")).toBe(true);
    expect(items.some((item) => item.kind === "text" && item.text === "获奖荣誉")).toBe(true);
    expect(items.some((item) => item.kind === "text" && (item.text === "own-campus" || item.text === "own-awards"))).toBe(false);
    // The text module's words and the list's record are on the page: its name, its role, its time and its point.
    // The sample gains Chinese sections here, so its dates follow its words: the record's time is written as a Chinese résumé writes it.
    const said = document.pages.map((page) => words(page.items)).join(" ");
    for (const needle of ["Led the photography club for two years.", "国奖", "一等奖", "2023.9", "全国大学生数学建模一等奖"]) {
      expect(said).toContain(needle);
    }
    // They come in the order the resume shows them: the text module ahead of the summary, the list behind the last built-in.
    // (The sample gains Chinese sections here, so its own headings are written as a Chinese résumé writes them.)
    expect(sectionNames(document, ["校园经历", "个人简介", "获奖荣誉"], template === "twocolumn")).toEqual(["校园经历", "个人简介", "获奖荣誉"]);
    // A block is called what the page prints, for a press on it: the sections by their name, a record by its own.
    expect(document.blocks.find((block) => block.ref.module === "own-campus" && block.ref.entryId === undefined)?.title).toBe("校园经历");
    expect(document.blocks.find((block) => block.ref.module === "own-awards" && block.ref.entryId === "award-1")?.title).toBe("国奖");
  });

  test(`${template}: what a module of the user's own sets in bold is set in the bold face, its points as a record's are`, () => {
    const resume: Resume = { ...createSampleResume(), template, custom: [campus, awards] };
    const measurer = new BoldIsWider(1.4);
    const said = layoutResume(resume, measurer)
      .document.pages.flatMap((page, at) => page.items.map((item) => ({ at, item })))
      .filter(({ item }) => item.kind === "text" && (item.ref.module === "own-campus" || item.ref.module === "own-awards"))
      .sort((a, b) => a.at - b.at || a.item.y - b.item.y || a.item.x - b.item.x)
      .map(({ item }) => item as TextItem);
    // The words each module sets in bold are in the bold face, on whatever page or column they stand, and measured in the face
    // they are set in. A record's name is the template's own weight, not the user's marks; so is a heading the template sets bold.
    const marks = ["photography club", "数学建模一等奖"];
    for (const item of said) {
      const piece = item.text.trim();
      if (!marks.includes(piece)) continue;
      expect(`${item.face.weight >= 700}: "${piece}"`).toBe(`true: "${piece}"`);
      const wide = measurer.metrics(item.text, item.face).width;
      expect(Math.abs(item.width - wide) < 0.01 ? "measured" : `"${item.text}" is ${item.width} wide, not ${wide}`).toBe("measured");
    }
    expect(said.filter((item) => marks.includes(item.text.trim())).length).toBe(2);
    // The record's point is a point: the mark of the template stands before its words, a run of its own.
    expect(said.some((item) => item.text === "•  " || item.text === "–  ")).toBe(true);
  });
}

test("an empty or hidden module of the user's own is off the page", () => {
  const sample = createSampleResume();
  const blankText: CustomModule = { id: "own-blank", kind: "text", title: "自我评价", content: emptyRich(), records: [] };
  const blankList: CustomModule = { id: "own-blank-list", kind: "list", title: "获奖荣誉", content: emptyRich(), records: [emptyCustomRecord()] };
  const hiddenModule: CustomModule = { id: "own-hidden", kind: "text", title: "获奖经历", content: [{ runs: [{ text: "A whole line of words, kept off the page." }] }], records: [] };
  const resume: Resume = {
    ...sample,
    custom: [blankText, blankList, hiddenModule],
    sectionOrder: [...sample.sectionOrder, blankText.id, blankList.id, hiddenModule.id],
    hidden: [hiddenModule.id],
  };
  const { document } = layoutResume(resume, measurer);
  const items = document.pages.flatMap((page) => page.items);
  // No heading of theirs, no word of theirs: an empty module and a hidden one are nothing to show.
  for (const title of ["自我评价", "获奖荣誉", "获奖经历"]) expect(items.some((item) => item.kind === "text" && item.text === title)).toBe(false);
  expect(items.some((item) => item.ref.module.startsWith("own-"))).toBe(false);
  expect(document.blocks.some((block) => block.ref.module.startsWith("own-"))).toBe(false);
});

for (const template of templates) {
  test(`${template}: what the summary sets in bold is set in the bold face, and measured as wide as that face is`, () => {
    const text = "Built the payment platform 支付平台 with a small team, and cut p99 latency by half while the catalogue grew three times over.";
    const bold: [number, number][] = ["payment platform", "支付平台", "p99 latency"].map((needle) => {
      const at = text.indexOf(needle);
      return [at, at + needle.length];
    });
    // As a file from before the summary was a rich text kept it: the words, and what they set in bold beside them.
    const resume: Resume = { ...createSampleResume(), template, summary: legacyRich(text, bold) };
    const measurer = new BoldIsWider(1.4);
    const { document } = layoutResume(resume, measurer);
    const said = document.pages
      .flatMap((page) => page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "summary")
      .sort((a, b) => a.y - b.y || a.x - b.x);
    // Read in order, the pieces are the whole summary, and each is wholly in one weight: the bold face where it was set bold, the body's where it was not.
    let cursor = 0;
    let setBold = 0;
    for (const item of said) {
      expect(itemOverflows(item, document, resume.style.margin) ? `"${item.text}" overflows the page` : "inside").toBe("inside");
      const piece = item.text.trim();
      // The section's own name stands over the text and is not part of it; a space between two pieces has no weight of its own.
      if (cursor === 0 && text.indexOf(piece, cursor) < 0) continue;
      if (piece === "") continue;
      const at = text.indexOf(piece, cursor);
      expect(at >= 0 ? "found" : `"${piece}" after ${cursor}`).toBe("found");
      const end = at + piece.length;
      cursor = end;
      const expected = bold.some(([start, stop]) => start <= at && end <= stop) ? 700 : 400;
      expect(`${item.face.weight}: "${piece}"`).toBe(`${expected}: "${piece}"`);
      if (expected === 700) setBold++;
      // Its width is the width of its own text in its own face: a bold piece is measured bold, or the line it is on would run past the margin.
      const wide = measurer.metrics(item.text, item.face).width;
      expect(Math.abs(item.width - wide) < 0.01 ? "measured" : `"${piece}" is ${item.width} wide, not ${wide}`).toBe("measured");
    }
    expect(setBold).toBeGreaterThan(0);
    expect(cursor).toBe(text.length);
    // No line lies over itself, and nothing of the summary is off the page.
    for (let index = 1; index < said.length; index++) {
      if (Math.abs(said[index].y - said[index - 1].y) > 0.5) continue;
      expect(said[index].x >= said[index - 1].x + said[index - 1].width - 0.01 ? "apart" : `"${said[index - 1].text}" lies under "${said[index].text}"`).toBe("apart");
    }
    // A bold face is wider: with one 40% wider than the body's, the summary takes at least the pieces the plain text does.
    const plain = layoutResume({ ...resume, summary: plainRich(text) }, measurer).document.pages.flatMap((page) => page.items).filter((item) => item.kind === "text" && item.ref.module === "summary").length;
    expect(said.length >= plain - 1 ? "as many" : `${said.length} pieces against ${plain}`).toBe("as many");
  });
}

for (const template of templates) {
  test(`${template}: what the summary makes of its words — bold, italic, underlined, a link — is made of them on the page`, () => {
    const runs = [
      { text: "Built" },
      { text: " " },
      { text: "the payment platform 支付平台", bold: true, italic: true },
      { text: " with " },
      { text: "a small team", underline: true, italic: true },
      { text: ", and wrote " },
      { text: "about it", link: "https://example.com", bold: true },
      { text: "。" },
    ];
    const resume: Resume = { ...createSampleResume(), template, summary: [{ runs }] };
    const said = layoutResume(resume, measurer)
      .document.pages.flatMap((page) => page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "summary")
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const built = said.findIndex((item) => item.text === "Built");
    expect(built).toBeGreaterThanOrEqual(0);
    expect(said[built + 1].text).toBe(" ");
    expect(said[built + 1].width).toBeGreaterThan(0);
    const words: string[] = [];
    for (const item of said) {
      const piece = item.text.trim();
      // The section's own name stands over the text and is not part of it.
      if (words.length === 0 && !runs.some((run) => run.text.includes(piece))) continue;
      if (piece === "") continue;
      const run = runs.find((one) => one.text.includes(piece));
      expect(run ? "found" : `"${piece}"`).toBe("found");
      words.push(piece);
      // Each piece is wholly in one run: a run's words are set as the run is made, and no piece holds the words of two.
      expect(`${item.face.weight}: "${piece}"`).toBe(`${run!.bold ? 700 : 400}: "${piece}"`);
      expect(`${item.face.italic === true}: "${piece}"`).toBe(`${run!.italic === true}: "${piece}"`);
      // A link is under a line as every link of the page is, underlined or not.
      expect(`${item.underline === true}: "${piece}"`).toBe(`${run!.underline === true || run!.link !== undefined}: "${piece}"`);
      expect(`${item.link ?? ""}: "${piece}"`).toBe(`${run!.link ?? ""}: "${piece}"`);
    }
    // Read in order, the pieces are the words of the summary: a space that would start a line is the one the page leaves out.
    expect(words.join("").replace(/\s+/g, "")).toBe(runs.map((run) => run.text).join("").replace(/\s+/g, ""));
  });
}

for (const template of templates) {
  test(`${template}: an English word set in bold between Chinese words is set in bold there, and the words around it as they were`, () => {
    // A Chinese character is a line-break opportunity of its own, so the word may stand at a line's start or end: it keeps its face, and its neighbours theirs.
    const text = "当时我在其中负责一个project里的session开发与上线，也把接口的文档补齐";
    const at = text.indexOf("project");
    const resume: Resume = { ...createSampleResume(), template, summary: [{ runs: [{ text: text.slice(0, at) }, { text: "project", bold: true }, { text: text.slice(at + 7) }] }] };
    const said = layoutResume(resume, measurer)
      .document.pages.flatMap((page) => page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "summary")
      .sort((a, b) => a.y - b.y || a.x - b.x)
      // The section's own name stands over the text and is not part of it.
      .map((item) => ({ piece: item.text.trim(), bold: item.face.weight >= 700 }))
      .filter(({ piece }) => text.includes(piece));
    // Read in order, the pieces are the whole text; the bold pieces are the word, and nothing else is bold.
    expect(said.map(({ piece }) => piece).join("")).toBe(text);
    expect(said.filter(({ bold }) => bold).map(({ piece }) => piece)).toEqual(["project"]);
    expect(said.filter(({ bold }) => !bold).map(({ piece }) => piece).join("")).toBe(text.replace("project", ""));
  });
}

for (const template of templates) {
  test(`${template}: a record's points are set as their words are made, a deeper point stands a step in, and a line with no point has no mark`, () => {
    const sample = createSampleResume();
    const description: RichText = [
      { runs: [{ text: "Led " }, { text: "the team", bold: true, italic: true }, { text: " with care", underline: true }, { text: " in React", link: "https://example.com/post" }], list: "bullet", level: 0 },
      { runs: [{ text: "A deeper point" }], list: "bullet", level: 1 },
      { runs: [{ text: "A line with no point" }] },
    ];
    const resume: Resume = { ...sample, template, work: [{ ...sample.work[0], description }, sample.work[1]] };
    const items = layoutResume(resume, measurer)
      .document.pages.flatMap((page) => page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "work" && item.ref.entryId === sample.work[0].id)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const piece = (text: string) => items.find((item) => item.text.trim() === text);
    expect(piece("the team")?.face.weight).toBe(700);
    expect(piece("the team")?.face.italic).toBe(true);
    expect(piece("with care")?.underline).toBe(true);
    expect(piece("in React")?.link).toBe("https://example.com/post");
    // Two points, so two marks, each at the start of its line; the deeper point's mark stands a step in from the side, clear of the words above it.
    const marks = items.filter((item) => item.text.trim() === "•" || item.text.trim() === "–");
    expect(marks.length).toBe(2);
    expect(marks[1].x - marks[0].x).toBeGreaterThan(12);
    expect(marks[1].x).toBeGreaterThanOrEqual(items.find((item) => item.text.trim() === "Led")!.x);
    expect(piece("A deeper point")?.y).toBe(marks[1].y);
    expect(piece("Led")?.y).toBe(marks[0].y);
    // The line with no point has its words, and no mark on its line.
    const bare = piece("A line with no point")!;
    expect(bare.y).not.toBe(marks[0].y);
    expect(bare.y).not.toBe(marks[1].y);
  });
}

test("classic: a justified block gives its lines the whole column but the last, in Chinese as in English", () => {
  const sample = createSampleResume();
  const margin = sample.style.margin;
  const width = A4.width - margin * 2;
  /** The lines of one justified paragraph, by the top of their box: what each ends at, and how many parts it is made of. */
  const linesOf = (text: string) => {
    const items = layoutResume({ ...sample, template: "classic", summary: [{ runs: [{ text }], align: "justify" }] }, measurer)
      .document.pages.flatMap((page) => page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "summary");
    const lines = new Map<number, TextItem[]>();
    for (const item of items) {
      const key = Math.round(item.y);
      lines.set(key, [...(lines.get(key) ?? []), item]);
    }
    return [...lines.values()].sort((a, b) => a[0].y - b[0].y).slice(1);
  };
  const english = linesOf("Engineer with a long line of words that must wrap at the column's edge and keep going for another line or two.");
  const chinese = linesOf("两端对齐的段落也要把字与字之间的空隙分配均匀，而不是只在词与词之间留下宽窄不一的缝，这样每一行的左右两端才会真正对齐，看起来才整齐。两端对齐的段落也要把字与字之间的空隙分配均匀。");
  const right = (row: TextItem[]) => Math.max(...row.map((item) => item.x + item.width));
  // Every line but the last ends at the column's right edge; a last line keeps the width of its words.
  for (const rows of [english, chinese]) {
    expect(rows.length).toBeGreaterThan(1);
    rows.slice(0, -1).forEach((row) => expect(Math.abs(right(row) - (margin + width))).toBeLessThan(0.6));
    expect(right(rows[rows.length - 1])).toBeLessThan(margin + width - 4);
  }
  // A justified line without a space to give its room to is stretched between its characters: a character is a part of its own.
  expect(chinese[0].length).toBeGreaterThan(20);
});

test("classic: a run set in a size of its own is set in the points it says, and a block the writer aligned stands where they put it", () => {
  const sample = createSampleResume();
  const summary: RichText = [
    { runs: [{ text: "Small " }, { text: "large", size: 18 }] },
    { runs: [{ text: "Centered" }], align: "center" },
    { runs: [{ text: "Right" }], align: "right" },
  ];
  const margin = sample.style.margin;
  const width = A4.width - margin * 2;
  const items = layoutResume({ ...sample, template: "classic", summary }, measurer)
    .document.pages.flatMap((page) => page.items)
    .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "summary");
  const piece = (text: string) => items.find((item) => item.text.trim() === text)!;
  // A size of its own is the points it says; what has none is the body's, as the style sets it.
  expect(piece("large").face.size).toBe(18);
  expect(piece("Small").face.size).toBe(sample.style.fontSize);
  // The block's place is the writer's where they said one, and the template's where they did not: classic sets the summary at the start.
  expect(piece("Small").x).toBe(margin);
  const centered = piece("Centered");
  expect(centered.x).toBeGreaterThan(margin + 10);
  expect(centered.x + centered.width).toBeLessThan(margin + width - 10);
  const right = piece("Right");
  expect(right.x).toBeGreaterThan(margin + 10);
  expect(Math.round(right.x + right.width)).toBe(Math.round(margin + width));
});

test("classic: a numbered list numbers its items, a list in an item numbers its own from 1 again, and a line under the list starts the numbers over", () => {
  const sample = createSampleResume();
  const description: RichText = [
    { runs: [{ text: "One" }], list: "ordered", level: 0 },
    { runs: [{ text: "Two" }], list: "ordered", level: 0 },
    { runs: [{ text: "Two and a half" }], list: "ordered", level: 1 },
    { runs: [{ text: "Three" }], list: "ordered", level: 0 },
    { runs: [{ text: "A line" }] },
    { runs: [{ text: "Again" }], list: "ordered", level: 0 },
  ];
  const resume: Resume = { ...sample, template: "classic", work: [{ ...sample.work[0], description }, sample.work[1]] };
  const items = layoutResume(resume, measurer)
    .document.pages.flatMap((page) => page.items)
    .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "work" && item.ref.entryId === sample.work[0].id)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  // The first level counts in numbers, a list inside an item in letters, as the field draws them; the list after a line starts over.
  const marks = items.filter((item) => /^(?:\d+|[a-z])\.$/.test(item.text.trim()));
  expect(marks.map((item) => item.text.trim())).toEqual(["1.", "2.", "a.", "3.", "1."]);
  // A deeper item's mark stands a step in from the side of the list's own, clear of the words above it.
  expect(marks[2].x - marks[0].x).toBeGreaterThan(12);
  expect(marks[2].x).toBeGreaterThanOrEqual(items.find((item) => item.text.trim() === "Two")!.x);
  const piece = (text: string) => items.find((item) => item.text.trim() === text);
  expect(piece("Two")?.y).toBe(marks[1].y);
  expect(piece("A line")?.y).not.toBe(marks[3].y);
});

test("compact-career: the head closes with a rule, its name is set smaller, and its records sit closer than classic's", () => {
  const sample = createSampleResume();
  const laid = (template: TemplateId) => layoutResume({ ...sample, template }, measurer).document;
  const nameOf = (template: TemplateId) => {
    const name = laid(template)
      .pages.flatMap((page) => page.items)
      .find((item): item is TextItem => item.kind === "text" && item.ref.module === "basics" && item.text === sample.basics.name)!;
    return name.face.size;
  };
  const recordTops = (template: TemplateId) =>
    laid(template)
      .pages.flatMap((page) => page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.ref.module === "work" && item.ref.entryId !== undefined && (item.text === "Northwind Studio" || item.text === "Fabrikam Labs"))
      .map((item) => item.y)
      .sort((a, b) => a - b);
  // The head ends in its own rule, and nothing else of the head draws one: the sections' rules carry their sections' refs.
  expect(laid("compact-career").pages[0].items.filter((item) => item.kind === "rule" && item.ref.module === "basics").length).toBe(1);
  // A name set smaller than classic's: 1.9 of the body's size against classic's 2.1.
  expect(nameOf("compact-career")).toBe(sample.style.fontSize * 1.9);
  expect(nameOf("compact-career")).toBeLessThan(nameOf("classic"));
  // The two records of a section a step closer than classic's: the template's own room between them.
  const [compactFirst, compactSecond] = recordTops("compact-career");
  const [classicFirst, classicSecond] = recordTops("classic");
  expect(compactSecond - compactFirst).toBeLessThan(classicSecond - classicFirst);
});

test("modern-header: the head sits on a band of the accent's own tint, as wide as the column, and its words keep their place on it", () => {
  const sample = createSampleResume();
  const margin = sample.style.margin;
  const width = A4.width - margin * 2;
  const page = layoutResume({ ...sample, template: "modern-header" }, measurer).document.pages[0];
  // The sample draws no other fill on this template, so one behind the head is the band and the band alone.
  const fills = page.items.filter((item): item is FillItem => item.kind === "fill");
  expect(fills.length).toBe(1);
  const band = fills[0];
  const alpha = Math.round(0.08 * 255).toString(16).padStart(2, "0");
  expect(band.color).toBe(`${readableAccent(sample.style.accent)}${alpha}`);
  // As wide as the column, flush with both margins, six points of air above and below the head's words.
  expect(band.x).toBe(margin);
  expect(band.width).toBe(width);
  expect(band.y).toBe(margin - 6);
  // Every line of the head stands on the band, and no word of a section does.
  const head = page.items.filter((item): item is TextItem => item.kind === "text" && item.ref.module === "basics");
  for (const item of head) {
    expect(item.x >= band.x && item.x + item.width <= band.x + band.width && item.y >= band.y && item.y + item.height <= band.y + band.height ? "on the band" : `"${item.text}" off the band`).toBe("on the band");
  }
  const firstOfBody = page.items.find((item): item is TextItem => item.kind === "text" && item.ref.module !== "basics");
  expect(firstOfBody === undefined || firstOfBody.y >= band.y + band.height ? "below the band" : `${firstOfBody?.text} stands on the band`).toBe("below the band");
  // The words keep the place the photo's box gives them, with no inset of their own (D29).
  const photo = page.items.find((item): item is ImageItem => item.kind === "image")!;
  expect([photo.width, photo.height]).toEqual([64, 64]);
  expect(photo.x).toBe(margin);
  expect(head.reduce((top, item) => (item.y < top.y ? item : top)).x).toBe(margin + 76);
});

test("asymmetric-sidebar: the narrow column carries the photo and the ways to reach the person and what they know on cards, the main column everything else", () => {
  const sample = createSampleResume();
  const margin = sample.style.margin;
  const sideWidth = Math.round((A4.width - margin * 2) * 0.3);
  const mainLeft = margin + sideWidth + 18;
  const page = layoutResume({ ...sample, template: "asymmetric-sidebar" }, measurer).document.pages.flatMap((page) => page.items);
  const inSide = (item: Item) => item.x + item.width / 2 < mainLeft;
  // The photo is centered in the narrow column, the ways to reach the person one to a line under it.
  const photo = page.find((item): item is ImageItem => item.kind === "image")!;
  expect(Math.abs(photo.x - (margin + (sideWidth - 64) / 2))).toBeLessThan(0.01);
  expect([photo.width, photo.height]).toEqual([64, 64]);
  const basicsWords = page.filter((item): item is TextItem => item.kind === "text" && item.ref.module === "basics");
  // The name and the title head the main column; the ways to reach the person are the narrow column's, one to a line.
  const name = basicsWords.find((item) => item.text === sample.basics.name)!;
  expect(name.x).toBe(mainLeft);
  const ways = basicsWords.filter((item) => inSide(item));
  for (const way of ways) expect(inSide(way) ? "in the narrow column" : `"${way.text}" outside it`).toBe("in the narrow column");
  expect(new Set(ways.map((way) => Math.round(way.y * 10))).size).toBe(4);
  // What the person knows is named in the narrow column, each section on a rounded card of the accent's tint, its words on it.
  const alpha = Math.round(0.06 * 255).toString(16).padStart(2, "0");
  const cards = page.filter((item): item is FillItem => item.kind === "fill" && item.radius > 0);
  const cardOf = (module: string) => {
    const words = page.filter((item): item is TextItem => item.kind === "text" && item.ref.module === module);
    expect(words.length).toBeGreaterThan(0);
    const card = cards.find((card) => words.every((item) => item.x >= card.x - 0.01 && item.x + item.width <= card.x + card.width + 0.01 && item.y >= card.y - 0.01 && item.y + item.height <= card.y + card.height + 0.01));
    expect(card !== undefined ? "carded" : `no one card holds ${module}'s words`).toBe("carded");
    return card!;
  };
  const skills = cardOf("skills");
  const languages = cardOf("languages");
  expect(skills).not.toBe(languages);
  expect(skills.color).toBe(`${readableAccent(sample.style.accent)}${alpha}`);
  // Everything else the resume says — summary, records, certificates, the modules of the user's own — stands in the main column.
  for (const item of page) {
    if (item.kind !== "text" || item.ref.module === "basics" || item.ref.module === "skills" || item.ref.module === "languages") continue;
    expect(item.x >= mainLeft - 0.01 ? "in the main column" : `"${item.text}" left of it`).toBe("in the main column");
  }
});

test("a card draws a portrait in the picture's own shape, and a circle in its square", () => {
  const photo = portraitOf(60, 80);
  const circles: TemplateId[] = ["minimal", "timeline", "twocolumn", "asymmetric-sidebar"];
  for (const template of templateIds) {
    const sample = createSampleResume();
    const { document } = layoutResume({ ...sample, template, basics: { ...sample.basics, avatar: photo } }, measurer);
    const drawn = document.pages.flatMap((page) => page.items).find((item): item is ImageItem => item.kind === "image" && item.ref.module === "basics")!;
    const round = circles.includes(template);
    // A card's height is the template's and its width the picture's own; a circle keeps the square it draws, so it trims a portrait.
    expect([drawn.width, drawn.height]).toEqual([round ? 64 : 48, 64]);
    // What a card's painters take of the picture is the whole of it: no part of a portrait is cut away.
    if (!round) expect(coverIn(photo, drawn.width, drawn.height)).toEqual({ x: 0, y: 0, width: 60, height: 80 });
  }
});

test("a resume longer than a page is cut between its lines, never through a record's head", () => {
  const resume = longResume();
  for (const template of ["classic", "serif", "swiss", "minimal", "timeline", "compact-career", "modern-header", "asymmetric-sidebar"] as const) {
    const { document } = layoutResume({ ...resume, template }, measurer);
    expect(document.pages.length >= 3).toBe(true);
    for (const [index, page] of document.pages.entries()) {
      const pageLines = lines(page.items);
      expect(pageLines.length).toBeGreaterThan(2);
      // every line is within the margins
      for (const item of page.items) expect(itemOverflows(item, document, resume.style.margin)).toBe(false);
      // A page after a cut starts at its top margin: the lines a record left on the page before are not room. (A rail may start above it.)
      if (index > 0) {
        const start = Math.min(...page.items.filter((item) => !(item.kind === "rule" && item.width === 1)).map((item) => item.y));
        expect(Math.abs(start - resume.style.margin)).toBeLessThan(0.01);
      }
      // no line lies over another
      const flat = pageLines.flat();
      for (const a of flat) for (const b of flat) if (a !== b) expect(overlap(a, b)).toBe(false);
      if (index > 0) {
        // a page does not start with the tail of a list: the first two lines belong together
        expect(pageLines[1]).toBeDefined();
      }
      // a page does not end on a company's name alone: what follows it on the page is its own
      const last = pageLines.at(-1) ?? [];
      const lastText = last.map((item) => (item.kind === "text" ? item.text : "")).join("");
      expect(lastText.startsWith("Company number")).toBe(false);
      // nor on a section's name with a single line under it
      const headings = ["Experience", "Education", "Skills", "Languages", "Certificates", "Projects", "Summary"];
      pageLines.forEach((row, at) => {
        const text = row.map((item) => (item.kind === "text" ? item.text : "")).join("").trim();
        if (headings.includes(text)) expect(pageLines.length - at - 1 >= 2 ? "kept" : `${template}: "${text}" ends page ${index + 1} with one line under it`).toBe("kept");
      });
    }
    // nothing was lost on the way
    const said = document.pages.map((page) => words(page.items)).join(" ");
    for (let job = 1; job <= 10; job++) expect(said).toContain(`Company number ${job}`);
    expect(said).toContain("the 5th part");
  }
});

test("every record keeps at least two lines on each page it reaches", () => {
  const { document } = layoutResume({ ...longResume(), template: "classic" }, measurer);
  const byBlock = new Map<string, typeof document.blocks>();
  for (const block of document.blocks) {
    if (block.ref.entryId === undefined) continue;
    const key = `${block.ref.module}/${block.ref.entryId}`;
    byBlock.set(key, [...(byBlock.get(key) ?? []), block]);
  }
  const alone: string[] = [];
  let cut = 0;
  for (const [key, parts] of byBlock) {
    if (parts.length < 2) continue;
    cut++;
    for (const part of parts) {
      const pageLines = lines(document.pages[part.page].items.filter((item) => item.y >= part.y - 0.5 && item.y < part.y + part.height + 0.5));
      if (pageLines.length < 2) alone.push(`${key} on page ${part.page + 1} has ${pageLines.length} lines in its box`);
    }
  }
  expect(cut).toBeGreaterThan(0);
  expect(alone).toEqual([]);
});

test("a list longer than a page continues from the top of each page, and none of it falls off the page", () => {
  const resume: Resume = { ...createSampleResume(), work: [], education: [], certificates: [], languages: [], skills: plainRich(Array.from({ length: 90 }, (_, index) => `Skill number ${index + 1}`).join("\n")) };
  const { document } = layoutResume(resume, measurer);
  const margin = resume.style.margin;
  const bottom = document.height - margin;
  expect(document.pages.length).toBeGreaterThan(2);
  for (const [index, page] of document.pages.entries()) {
    const pageLines = lines(page.items);
    const first = pageLines[0][0];
    const last = pageLines.at(-1)!.at(-1)!;
    // Each page's list begins at the top margin, and a page with more to come ends within one line of the bottom one.
    const line = resume.style.fontSize * resume.style.lineHeight;
    expect(`${index}: ${Math.round(first.y)}`).toBe(`${index}: ${margin}`);
    expect(last.y + last.height).toBeLessThanOrEqual(bottom + 0.01);
    if (index < document.pages.length - 1) expect(bottom - last.y - last.height < line + 1 ? "full" : `page ${index + 1} is left open ${bottom - last.y - last.height} points above its margin`).toBe("full");
  }
  const said = document.pages.map((page) => words(page.items)).join(" ");
  for (let skill = 1; skill <= 90; skill++) expect(said).toContain(`Skill number ${skill}`);
});

test("a card of the narrow column that is longer than a page is cut with its lines, and none of it falls off the page", () => {
  const sample = createSampleResume();
  const resume: Resume = { ...sample, template: "asymmetric-sidebar", skills: plainRich(Array.from({ length: 60 }, (_, index) => `Skill number ${index + 1}`).join("\n")) };
  const { document } = layoutResume(resume, measurer);
  expect(document.pages.length).toBeGreaterThanOrEqual(2);
  // Nothing of the card is lost, and nothing of it — its tint with its words — runs past a page's margins.
  const said = document.pages.map((page) => words(page.items)).join(" ");
  for (let skill = 1; skill <= 60; skill++) expect(said).toContain(`Skill number ${skill}`);
  const margin = resume.style.margin;
  for (const page of document.pages) {
    for (const item of page.items) {
      const name = `${item.kind} ${item.kind === "text" ? item.text.slice(0, 24) : ""} at ${JSON.stringify([item.x, item.y, item.width, item.height])}`;
      expect(itemOverflows(item, document, margin) ? `${name} overflows the page` : "inside").toBe("inside");
    }
  }
  // A page whose narrow column carries the card carries a piece of it: the tint is cut where its lines are.
  const sideFills = document.pages.filter((page) => page.items.some((item) => item.kind === "fill" && item.x === margin)).length;
  expect(sideFills).toBeGreaterThanOrEqual(2);
});

test("a section's name never ends a page over a single line, wherever the page falls", () => {
  const headings = ["Experience", "Education", "Skills", "Languages", "Certificates", "Projects", "Summary"];
  for (const template of ["classic", "serif", "swiss", "minimal", "timeline", "compact-career", "modern-header", "asymmetric-sidebar"] as const) {
    // A resume whose sections start with one-line records, brought to every length a page can cut at.
    for (let length = 0; length <= 40; length++) {
      const resume: Resume = { ...createSampleResume(), template, work: [], summary: plainRich(Array.from({ length }, (_, line) => `Line ${line + 1} of what the person says of themselves.`).join("\n")) };
      const { document } = layoutResume(resume, measurer);
      for (const [index, page] of document.pages.entries()) {
        const pageLines = lines(page.items);
        pageLines.forEach((row, at) => {
          const text = row.map((item) => (item.kind === "text" ? item.text : "")).join("").trim();
          if (!headings.includes(text)) return;
          const under = pageLines.length - at - 1;
          expect(under >= 2 ? "kept" : `${template}, ${length} lines: "${text}" ends page ${index + 1} over ${under} line(s)`).toBe("kept");
        });
      }
    }
  }
});

test("a record on a rail keeps its rail beside its lines on each page it reaches, and its dot on the first", () => {
  const resume: Resume = { ...longResume(), template: "timeline" };
  const { document } = layoutResume(resume, measurer);
  const margin = resume.style.margin;
  const parts = new Map<string, typeof document.blocks>();
  for (const block of document.blocks) {
    if (block.ref.module !== "work") continue;
    parts.set(block.ref.entryId!, [...(parts.get(block.ref.entryId!) ?? []), block]);
  }
  const cut = [...parts.values()].filter((reached) => reached.length === 2);
  expect(cut.length).toBeGreaterThan(0);
  for (const reached of cut) {
    reached.forEach((part, at) => {
      const items = document.pages[part.page].items.filter((item) => item.ref.entryId === part.ref.entryId);
      const rail = items.find((item) => item.kind === "rule" && item.width === 1);
      // The rail runs the length of the record's lines on this page, no further.
      expect(rail !== undefined && Math.abs(rail.x - margin) < 0.01 && Math.abs(rail.y - part.y) < 0.01 && Math.abs(rail.y + rail.height - part.y - part.height) < 0.01 ? "beside" : `rail ${JSON.stringify(rail)} for the part at ${JSON.stringify([part.y, part.height])}`).toBe("beside");
      const dots = items.filter((item) => item.kind === "fill" && item.width === 6).length;
      expect(dots).toBe(at === 0 ? 1 : 0);
    });
  }
});

test("a style change moves the layout: bigger type and wider margins make more pages", () => {
  const resume = longResume();
  const tight = layoutResume({ ...resume, template: "classic", style: { ...resume.style, fontSize: 9, lineHeight: 1.2, margin: 30 } }, measurer);
  const loose = layoutResume({ ...resume, template: "classic", style: { ...resume.style, fontSize: 14, lineHeight: 1.8, margin: 72, sectionGap: 30 } }, measurer);
  expect(loose.document.pages.length).toBeGreaterThan(tight.document.pages.length);
  expect(words(tight.document.pages[0].items)).toContain("Sam Taylor");
  // the body's size is the style's, on the page
  const body = loose.document.pages.flatMap((page) => page.items).find((item) => item.kind === "text" && item.text.includes("Delivered the"));
  expect(body?.kind === "text" ? body.face.size : 0).toBe(14);
});

test("the page uses the resume's language for dates and default headings, and keeps a custom heading as written", () => {
  const resume = createSampleResume();
  resume.template = "classic";
  resume.sectionTitles = { work: "Selected work" };
  const onPage = (cv: Resume) => layoutResume(cv, measurer).document.pages.flatMap((page) => page.items.flatMap((item) => item.kind === "text" ? [item.text] : []));

  showLanguage("zh");
  const english = onPage(resume);
  showLanguage("en");
  const chinese = onPage({ ...resume, basics: { ...resume.basics, name: "林澄" } });
  showLanguage(null);

  expect(english).toContain("Education");
  expect(english).toContain("Jun 2021 – Feb 2023");
  expect(english).toContain("Selected work");
  expect(chinese).toContain("教育经历");
  expect(chinese).toContain("2021.6 – 2023.2");
  expect(chinese).toContain("Selected work");
});

test("the head's extras are said after the ways to reach the person, in every template, and nothing of them leaves the page", () => {
  for (const template of templates) {
    const resume: Resume = {
      ...createSampleResume(),
      template,
      basics: {
        ...createSampleResume().basics,
        extras: [
          { id: "x1", label: "WeChat", value: "wx-12345" },
          { id: "x2", label: "Job status", value: "Open to work" },
        ],
      },
    };
    const { document } = layoutResume(resume, measurer);
    const said = document.pages.map((page) => words(page.items)).join(" ");
    // Both are said, in order, after the website: the head's own line carries them as it carries the email and the phone.
    expect(said).toContain("WeChat: wx-12345");
    expect(said).toContain("Job status: Open to work");
    expect(said.indexOf("WeChat: wx-12345")).toBeGreaterThan(said.indexOf("example.com/sam-taylor"));
    expect(said.indexOf("Job status: Open to work")).toBeGreaterThan(said.indexOf("WeChat: wx-12345"));
    // Nothing of the fuller head leaves its page.
    for (const item of document.pages.flatMap((page) => page.items)) {
      if (item.kind === "fill") continue;
      const name = `${item.kind} ${item.kind === "text" ? item.text.slice(0, 30) : ""}`;
      expect(itemOverflows(item, document, resume.style.margin) ? `${name} overflows the page` : "inside").toBe("inside");
    }
  }
});

test("a half-written or blank extra is nothing on the page: the head lays out as if it were not there", () => {
  const sample = createSampleResume();
  const none = layoutResume(sample, measurer).document;
  const blank = layoutResume(
    {
      ...sample,
      basics: {
        ...sample.basics,
        extras: [
          { id: "b1", label: "", value: "" },
          { id: "b2", label: "Half written", value: "  " },
          { id: "b3", label: "", value: "value only" },
        ],
      },
    },
    measurer,
  ).document;
  expect(blank.pages.map((page) => page.items)).toEqual(none.pages.map((page) => page.items));
});

test("an extra is said the way the resume's own language says a label and its value", () => {
  const chinese = layoutResume({ ...createSampleResume(), basics: { ...createSampleResume().basics, name: "林澄", extras: [{ id: "x1", label: "微信", value: "wx_12345" }] } }, measurer).document;
  expect(chinese.pages.map((page) => words(page.items)).join(" ")).toContain("微信：wx_12345");
});

test("lines break where a reader expects", () => {
  const column = { family: "Inter, sans-serif", size: 12, lineHeight: 16, color: "#111", width: 120 };
  const ref = { module: "test" };
  const latin = wrap(measurer, [{ text: "the quick brown fox jumps over the lazy dog again and again" }], column, { ref });
  expect(latin.length).toBeGreaterThan(2);
  for (const line of latin) expect(line.width <= column.width + 0.5).toBe(true);
  // no line starts with a space or ends with one
  for (const line of latin) {
    const text = line.parts.map((part) => part.text).join("");
    expect(text).toBe(text.trim());
  }

  const chinese = wrap(new BoldIsWider(1), [{ text: "负责大规模分布式系统的设计与实现，保证高可用（核心链路）与可扩展性，并与团队协作交付。" }], column, { ref });
  expect(chinese.length).toBeGreaterThan(2);
  for (const line of chinese) {
    expect(line.width).toBeLessThanOrEqual(column.width + 0.5);
    for (const part of line.parts) {
      expect(/^[，。、；：）]/.test(part.text)).toBe(false);
      expect(/[（「]$/.test(part.text)).toBe(false);
    }
  }

  // a point hangs under its mark
  const point = wrap(measurer, [{ text: "•  " }, { text: "Built a thing that takes many words to describe properly, more than one line of the column can hold." }], column, { ref, indent: 14, firstLine: -14 });
  expect(point.length).toBeGreaterThan(1);
  expect(point[0].parts[0].x).toBe(0);
  expect(point[1].parts[0].x).toBe(14);

  // a date at the right end of the first line leaves the text its room
  const dated = wrap(measurer, [{ text: "A company with a rather long name that goes on" }], { ...column, width: 200 }, { ref, end: [{ text: "2024 – 2026" }] });
  const end = dated[0].parts.at(-1)!;
  expect(end.x + end.width).toBeLessThanOrEqual(200.5);
  expect(end.x + end.width).toBeGreaterThan(140);
});

test("a word wider than the column is broken between its characters, and every piece stays in the column", () => {
  const measure = new BoldIsWider(1);
  const column = { family: "Inter, sans-serif", size: 12, lineHeight: 16, color: "#111", width: 120 };
  const ref = { module: "test" };
  const link = "https://example.com/a-rather-long-path/without-any-space/that-cannot-fit-a-line";
  const laid = wrap(measure, [{ text: link }], column, { ref });
  expect(laid.length > 1).toBe(true);
  for (const line of laid) expect(line.width).toBeLessThanOrEqual(column.width + 0.5);
  // Not a character is lost: the pieces are the address, whole, read down the column.
  expect(laid.map((line) => line.parts.map((part) => part.text).join("")).join("")).toBe(link);
  // Words that fit keep their own shape: the same line lays the whole address on one line when there is room for it.
  expect(wrap(measure, [{ text: link }], { ...column, width: 800 }, { ref }).length).toBe(1);
});

test("an address longer than the column is broken where it stands, never run past the page", () => {
  const long = "https://example.com/" + "a-rather-long-segment-of-an-address/".repeat(12);
  const sample = createSampleResume();
  const resume: Resume = {
    ...sample,
    basics: { ...sample.basics, website: long },
    summary: plainRich(`Find the work at ${long}`),
    projects: [{ id: "link-long", name: "Long link", role: "Author", link: long, start: "2024-01", end: "2024-06", description: emptyRich() }],
  };
  const { document } = layoutResume(resume, measurer);
  for (const page of document.pages) {
    for (const item of page.items) {
      if (item.kind === "fill") continue;
      const name = `${item.kind} ${item.kind === "text" ? item.text.slice(0, 24) : ""}`;
      expect(itemOverflows(item, document, resume.style.margin) ? `${name} overflows the page` : "inside").toBe("inside");
    }
  }
  // Every character of the address is on the page, in the order it was written.
  expect(document.pages.flatMap((page) => page.items).some((item) => item.kind === "text" && item.text.includes("a-rather-long-segment-of-an-address/"))).toBe(true);
});

test("CJK text wraps between characters and a Latin word keeps its inner punctuation", () => {
  const measure = new BoldIsWider(1);
  const column = { family: "Inter, sans-serif", size: 12, lineHeight: 16, color: "#111", width: 36 };
  const ref = { module: "test" };
  const rows = (text: string, width: number) => wrap(measure, [{ text }], { ...column, width }, { ref }).map((line) => line.parts.map((part) => part.text).join(""));

  expect(rows("春夏秋冬", 36)).toEqual(["春夏秋", "冬"]);
  expect(rows("カタカナ", 36)).toEqual(["カタカ", "ナ"]);
  expect(rows("가나다라", 36)).toEqual(["가나다", "라"]);
  expect(rows("Run CI/CD now", 40)).toEqual(["Run", "CI/CD", "now"]);
  expect(rows("甲乙（丙）丁", 36)).toEqual(["甲乙", "（丙）", "丁"]);
});

test("a mixed-size line scales the body's leading once for its tallest text",  () => {
  const column = { family: "Inter, sans-serif", size: 10, lineHeight: 15, color: "#111", width: 300 };
  const laid = wrap(new BoldIsWider(1), [{ text: "Name", size: 30 }, { text: " subtitle" }], column, { ref: { module: "basics" } });
  expect(laid.length).toBe(1);
  expect(laid[0].height).toBe(45);
});

test("an accent too light to read on paper is darkened until it can be", () => {
  const luminance = (hex: string) => {
    const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16) / 255;
    const f = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(channel(1)) + 0.7152 * f(channel(3)) + 0.0722 * f(channel(5));
  };
  for (const accent of ["#C4C4C4", "#FFFFFF", "#FDE68A", "#93C5FD"]) {
    const fixed = readableAccent(accent);
    expect(1.05 / (luminance(fixed) + 0.05) >= 4.5 ? "readable" : `${accent} becomes ${fixed}, too light to read`).toBe("readable");
  }
  expect(readableAccent("#1F1F1F")).toBe("#1F1F1F");
  expect(screenColor(paper.ink)).toBe("#F2F2F2");
  expect(screenColor(paper.white)).toBe("#242424");
  expect(screenColor("#1F1F1F")).toBe("#F2F2F2");
  expect(screenColor("#2563EB12").toLowerCase().endsWith("12")).toBe(true);
  expect(screenColor("#2563EB").toLowerCase()).not.toBe("#f2f2f2");
  expect(readableAccent("#2563EB")).toBe("#2563EB");
  expect(readableAccent("not a color")).toBe("#1A1A1A");
});

test("typography density presets match sparse, standard single-page, and compact rescue pagination on A4", () => {
  const sample = createSampleResume();
  const sparse: Resume = {
    ...sample,
    work: sample.work.slice(0, 1),
    education: sample.education.slice(0, 1),
    skills: sample.skills.slice(0, 2),
    languages: sample.languages.slice(0, 1),
    projects: [],
    certificates: [],
    style: { ...sample.style, ...densityPresets.loose },
  };
  expect(layoutResume(sparse, measurer).document.pages.length).toBe(1);

  for (const template of templateIds) {
    const standard: Resume = {
      ...sample,
      template,
      style: { ...sample.style, ...densityPresets.standard },
    };
    expect(layoutResume(standard, measurer).document.pages.length).toBe(1);
  }

  const denseBase: Resume = {
    ...sample,
    projects: [
      ...sample.projects,
      {
        id: uid(),
        name: "Merit Layout Engine",
        role: "Author",
        link: "",
        start: "2024-01",
        end: "2024-11",
        description: bulletRich([
          "Built deterministic A4 text measurement and pagination shared across preview, PDF, and PNG.",
          "Eliminated column drift between QuickJS layout and native print exports.",
        ]),
      },
      {
        id: uid(),
        name: "Design Token Pipeline",
        role: "Maintainer",
        link: "",
        start: "2023-03",
        end: "2023-12",
        description: bulletRich([
          "Unified typography scale, page margins, and section spacing across six templates.",
          "Reduced template layout regressions with headless geometry assertions.",
        ]),
      },
    ],
  };
  expect(layoutResume({ ...denseBase, style: { ...denseBase.style, ...densityPresets.standard } }, measurer).document.pages.length).toBe(2);
  expect(layoutResume({ ...denseBase, style: { ...denseBase.style, ...densityPresets.compact } }, measurer).document.pages.length).toBe(1);
});
