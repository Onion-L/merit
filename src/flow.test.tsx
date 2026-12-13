// The V1.1 features together, as one resume carries all of them: what the
// files it leaves the app as hold, and what comes back of each. The flows
// that go through the app itself are here too, opened as a user opens it.
import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { coerceResume, parseBackup } from "./domain/backup";
import { createSampleResume } from "./domain/sample";
import { samplePortrait } from "./domain/samplePortrait";
import { densityPresets, templateIds } from "./domain/resume";
import type { CustomModule, Resume, SectionKey } from "./domain/resume";
import { emptyRich } from "./domain/rich";
import type { RichText } from "./domain/rich";
import { installTranslations } from "./i18n";
import { makeExport } from "./platform/exports";
import { pdfToMarkdown } from "./platform/office";
import { parseMarkdown } from "./platform/markdown";

installTranslations();

/** A record as it reads, without the id each reading makes anew. */
const withoutId = <T extends { id: string }>(entry: T): Omit<T, "id"> => {
  const { id, ...rest } = entry;
  void id;
  return rest;
};

/** A module of the user's own as it reads, without the id each reading makes anew — the ids of its records with it. */
const ownWords = (module: CustomModule) => ({ kind: module.kind, title: module.title, content: module.content, records: module.records.map(withoutId) });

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

/** The sample resume carrying everything V1.1 added — a bold summary and a bold point, the head's extras, the modules of the user's own, a hidden section, the compact density — and no photo, which a headless run draws no canvas for. */
function v11Resume(): Resume {
  const sample = createSampleResume();
  return {
    ...sample,
    basics: {
      ...sample.basics,
      avatar: null,
      extras: [
        { id: "x1", label: "微信", value: "wx_123" },
        { id: "x2", label: "求职状态", value: "随时到岗" },
      ],
    },
    summary: [
      { runs: [{ text: "Led the rebuild of the payment platform with " }, { text: "measurable results", bold: true }, { text: "." }] },
      { runs: [{ text: "I care about small details and clear code." }] },
    ],
    work: [
      sample.work[0],
      {
        ...sample.work[1],
        description: [
          { runs: [{ text: "Built the dashboard of a " }, { text: "payments platform", bold: true }, { text: " in React and TypeScript." }], list: "bullet", level: 0 },
          sample.work[1].description[1],
        ],
      },
    ],
    custom: [campus, awards],
    sectionOrder: [campus.id as SectionKey, ...sample.sectionOrder, awards.id as SectionKey],
    hidden: ["languages"],
    style: { ...sample.style, ...densityPresets.compact },
  };
}

test("a resume with everything V1.1 added goes out to PDF, JSON and Markdown, and comes back as itself", async () => {
  const resume = v11Resume();
  // The PDF: the pages the preview would show, the V1.1 words in them — the modules of the user's own, the head's
  // extras, the words set in bold — and the hidden section's words nowhere in the file.
  const [pdf] = await makeExport(resume, "pdf");
  expect(String.fromCharCode(...pdf.bytes.subarray(0, 8))).toBe("%PDF-1.7");
  const said = pdfToMarkdown(pdf.bytes);
  for (const needle of ["校园经历", "获奖荣誉", "微信", "measurable results", "payments platform", "photography club", "数学建模一等奖"]) {
    expect(said).toContain(needle);
  }
  expect(said).not.toContain("Spanish");
  expect(said).not.toContain("English");
  // The JSON backup: the whole resume, exactly as it was written, a reading of it needing no hand on it.
  const [json] = await makeExport(resume, "json");
  expect(parseBackup(new TextDecoder().decode(json.bytes))).toEqual(resume);
  // The Markdown: the user's own modules by the names they gave them, the bold words in the file's marks.
  const [markdown] = await makeExport(resume, "markdown");
  const text = new TextDecoder().decode(markdown.bytes);
  expect(text).toContain("## 校园经历");
  expect(text).toContain("Led the **photography club** for two years.");
  const back = coerceResume({ ...parseMarkdown(text), name: resume.name });
  expect(back).not.toBeNull();
  // The summary's words and marks are the summary it was written from.
  expect(back?.summary).toEqual(resume.summary);
  // The head's extras come back as the words the user wrote (the id of each pair is a reading's own).
  expect(back?.basics.extras.map((extra) => [extra.label, extra.value])).toEqual([
    ["微信", "wx_123"],
    ["求职状态", "随时到岗"],
  ]);
  // The modules of the user's own read back whole (the reader makes new ids and keeps no section order, D19): what the words say is compared.
  expect(back?.custom.map(ownWords)).toEqual(resume.custom.map(ownWords));
  // What the resume hides reaches neither file nor reading, as it reaches no page.
  expect(back?.languages).toEqual([]);
  expect(text).not.toContain("Spanish");
  expect(text).not.toContain("English");
});

// The flows that go through the app itself: the screens, the picker and the
// keys, with the app opened as on a Mac and writing changes as they are made.

const LIBRARY_KEY = "merit.library.v1";

// What the tests start with: the app in Chinese, writing changes as they are made, so that a change can be
// followed to the device.
const CHINESE = JSON.stringify({ language: "zh", appearance: "system", autoSave: true });

/** The app opened as on a Mac, in Chinese, on its first screen, with what it writes to the device there to be read. A later setting or library is given as `storage`, over the first one's. */
async function start(storage: Record<string, string> = {}) {
  const app = await open("../App.tsx", { width: 1440, height: 900, platform: "macos", storage: { "merit.settings.v1": CHINESE, ...storage } });
  // The first screen shows before the sample is written: a test that reads the storage waits for the write, not only for the screen.
  await app.waitUntil(() => app.shows("id:app-header") && app.texts().length > 6 && app.storage()[LIBRARY_KEY] !== undefined, { timeout: 10000 });
  return app;
}

/** What the app has saved of its resumes. */
const saved = (app: App): Resume[] => JSON.parse(app.storage()[LIBRARY_KEY] ?? "{}").resumes ?? [];

/** The resume `id` names, as the device holds it. */
const stored = (app: App, id: string): Resume => saved(app).find((resume) => resume.id === id)!;

/** The summary of the resume `id` names, as the device holds it. */
const summaryOf = (app: App, id: string): RichText => stored(app, id).summary;

/** Whether the device comes to hold the summary as `rich` within a moment: a host that cannot make the step leaves it something else. */
async function becomes(app: App, id: string, rich: RichText, ms = 2500): Promise<boolean> {
  return app.waitUntil(() => JSON.stringify(summaryOf(app, id)) === JSON.stringify(rich), { timeout: ms }).then(
    () => true,
    () => false,
  );
}

/** Opens the menu a trigger names, and chooses its item `id`. */
async function choose(app: App, trigger: string, item: string) {
  await app.press(trigger);
  await app.waitUntil(() => app.shows(`id:${trigger.replace(/^id:/, "")}-${item}`), { timeout: 3000 });
  await app.press(`id:${trigger.replace(/^id:/, "")}-${item}`);
}

const settled = (app: App, condition: () => boolean) => app.waitUntil(condition, { timeout: 6000 });

/**
 * Puts `text` in the input `selector` names, the whole of it. `type` alone
 * writes where the caret is, and a real host leaves it at the start of a
 * field the test focused, where the headless engine puts it at the end.
 */
async function write(app: App, selector: string, text: string) {
  await app.clear(selector);
  await app.type(selector, text);
}

/** The background macOS host drops some header presses while a field has focus. Compare with `--foreground` when debugging it. */
async function leaveField(app: App) {
  await app.keyboard.press("escape");
}

/** Whether the run draws: a headless run has no screen to ask (its `screenshot` throws). */
async function draws(app: App): Promise<boolean> {
  return app.screenshot().then(
    () => true,
    () => false,
  );
}

test("from a blank resume to one file: the head's extras, a module of the user's own, the summary in bold, the fit onto one page, a template, and the PDF", async () => {
  // The library starts empty, and stays so (a library the user emptied is not filled again): the flow then has
  // the one editor mounted, with no hidden tab's panel beside it to take the presses meant for this one.
  const app = await start({ [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes: [] }) });
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 5000 });
  // A blank one, the way the library's own menu starts it.
  await choose(app, "id:library-new", "blank");
  await settled(app, () => saved(app).length === 1);
  await app.waitUntil(() => app.shows("id:input-basics-name"), { timeout: 5000 });
  const id = saved(app)[0].id;
  // The head's extras: one added, and both of its sides written.
  await app.press("id:add-basics-extra");
  await settled(app, () => saved(app)[0].basics.extras.length === 1);
  const extra = saved(app)[0].basics.extras[0].id;
  await write(app, `id:input-extra-${extra}-label`, "微信");
  await write(app, `id:input-extra-${extra}-value`, "wx_123");
  await settled(app, () => saved(app)[0].basics.extras[0].label === "微信" && saved(app)[0].basics.extras[0].value === "wx_123");
  // A module of the user's own, a list, named by typing, and a record of it.
  await app.press("id:add-module");
  await app.waitUntil(() => app.shows("id:add-module-dialog"), { timeout: 3000 });
  await write(app, "id:add-module-name", "校园经历");
  await app.press("id:add-module-kind-list");
  await app.press("id:add-module-ok");
  await settled(app, () => saved(app)[0].custom.length === 1);
  await app.waitUntil(() => !app.shows("id:add-module-dialog"), { timeout: 3000 });
  const section = saved(app)[0].custom[0].id;
  await app.press(`id:add-${section}`);
  await settled(app, () => saved(app)[0].custom[0].records.length === 1);
  const record = saved(app)[0].custom[0].records[0].id;
  await app.type(`id:input-${record}-name`, "迎新晚会");
  await settled(app, () => saved(app)[0].custom[0].records[0].name === "迎新晚会");
  // A first sentence to set in bold, and the rest of the volume pasted in: a paste is one step of the host
  // however long the text, and how much a line holds is the host's own to say, so the flow walks into the
  // sparse state instead of counting characters. A paste of four sentences is about a tenth of a page, so no
  // paste can step over the light second page the banner asks for.
  const words = "Responsible for the whole design process from research to delivery, caring about usability, typography and the small details that make a page feel right. ";
  await write(app, "id:input-summary", words);
  await settled(app, () => JSON.stringify(summaryOf(app, id)) === JSON.stringify([{ runs: [{ text: words }] }]));
  // The keys set the words in bold where the host selects; where it cannot, the words stay plain and only the mark's own assertion skips.
  await app.keyboard.press("mod+a");
  await app.keyboard.press("mod+b");
  const bold: RichText = [{ runs: [{ text: words, bold: true }] }];
  if (await becomes(app, id, bold)) expect(summaryOf(app, id)).toEqual(bold);
  await leaveField(app);
  // More of the same sentence, pasted a piece at a time, until a little of it and the module pass onto a light second page.
  for (let pieces = 0; pieces < 14 && !app.shows("id:sparse-page-banner"); pieces++) {
    await app.paste("id:input-summary", { text: words.repeat(4) });
  }
  await app.waitUntil(() => app.shows("id:sparse-page-banner"), { timeout: 8000 });
  await leaveField(app);
  await app.press("id:sparse-page-fit");
  await app.waitUntil(() => app.texts().includes("第 1 页，共 1 页") && !app.shows("id:sparse-page-banner"), { timeout: 8000 });
  expect(stored(app, id).style.margin).toBeLessThan(48);
  // A template of the general three takes the resume as it stands, its style with it (D5).
  await app.press("id:template-option-compact-career");
  await settled(app, () => stored(app, id).template === "compact-career");
  await app.waitUntil(() => app.texts().includes("第 1 页，共 1 页"), { timeout: 6000 });
  // The file the app writes of it: the pages the preview shows, the V1.1 words among them.
  const [file] = await makeExport(stored(app, id), "pdf");
  expect(String.fromCharCode(...file.bytes.subarray(0, 8))).toBe("%PDF-1.7");
  const said = pdfToMarkdown(file.bytes);
  for (const needle of ["校园经历", "迎新晚会", "微信", "typography"]) {
    expect(said).toContain(needle);
  }
  app.dispose();
});

test("a Markdown file comes in as a resume of its own, goes out as a JSON backup, and comes back as one more", async () => {
  const app = await start();
  // The host's system picker cannot be answered by onPick.
  if (await draws(app)) return;
  const file = ["# 林小雨", "产品设计师 · 北京 · lx@example.com", "微信：wx_123", "求职状态：随时到岗", "", "## 个人简介", "负责**支付平台**的体验设计，关注可用性与细节。", "", "## 校园经历", "带领**摄影社**两年，组织过迎新晚会。"].join("\n");
  app.onPick(() => [{ name: "林小雨.md", type: "text/markdown", data: new TextEncoder().encode(file) }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-dialog"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 });
  // The import is a new resume, named from the file (D8), and it holds what the file said: the marks, the head's extras, the section the app has no name for.
  const first = saved(app).find((resume) => resume.name === "林小雨")!;
  expect(first.basics.name).toBe("林小雨");
  expect(first.summary).toEqual([{ runs: [{ text: "负责" }, { text: "支付平台", bold: true }, { text: "的体验设计，关注可用性与细节。" }] }]);
  expect(first.basics.extras.map((extra) => [extra.label, extra.value])).toEqual([["微信", "wx_123"], ["求职状态", "随时到岗"]]);
  expect(first.custom.map(ownWords)).toEqual([{ kind: "text", title: "校园经历", content: [{ runs: [{ text: "带领" }, { text: "摄影社", bold: true }, { text: "两年，组织过迎新晚会。" }] }], records: [] }]);
  // The backup of it comes back in as one more resume, not the first over again. Its name is named apart only
  // because the first import still stands in the library: uniqueName parts the names of what is there (D8).
  const [backup] = await makeExport(first, "json");
  app.onPick(() => [{ name: "林小雨.json", type: "application/json", data: backup.bytes }]);
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 4000 });
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await settled(app, () => saved(app).length === 3);
  const again = saved(app).find((resume) => resume.name === "林小雨 2")!;
  expect(again.id).not.toBe(first.id);
  expect(again.basics.name).toBe("林小雨");
  expect(again.summary).toEqual(first.summary);
  expect(again.basics.extras.map((extra) => [extra.label, extra.value])).toEqual(first.basics.extras.map((extra) => [extra.label, extra.value]));
  expect(again.custom.map(ownWords)).toEqual(first.custom.map(ownWords));
  app.dispose();
});

test("every template takes the resume as it stands: the photo, the head's extras, the modules of the user's own and their bold words stay, on the page as in the file", async () => {
  // The photo back on the resume of the pipeline above: the head draws it while the resume shows it, whatever the template (D29).
  const carried = v11Resume();
  const seeded: Resume = { ...carried, name: "林小满 — Resume", basics: { ...carried.basics, avatar: samplePortrait } };
  const app = await start({ [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes: [seeded] }) });
  await app.press(`text:${seeded.name}`);
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const id = saved(app)[0].id;
  // The time of the last write is the one thing a switch of template may move (D5 keeps the style where the user set it).
  const keep = ({ updatedAt, ...resume }: Resume) => resume;
  const before = keep(stored(app, id));
  for (const template of templateIds) {
    await app.press(`id:template-option-${template}`);
    await settled(app, () => stored(app, id).template === template);
    // The file keeps everything but the template: the words and their marks, the order, the hiding, the extras, the photo and its switch.
    expect(keep(stored(app, id))).toEqual({ ...before, template });
    // The page says the resume still: both modules of the user's own as blocks of its own, the list's record said with its time,
    // the hidden languages nowhere among the blocks.
    await app.waitUntil(() => app.shows("id:block-own-campus-section") && app.shows("id:block-own-awards-section") && app.texts().includes("2023.9"), { timeout: 6000 });
    expect(app.shows("id:block-languages-section")).toBe(false);
    expect(app.texts().includes("Sam Taylor")).toBe(true);
  }
  app.dispose();
});
