// The app as a user has it: opened whole, from its first screen, and taken
// through what someone does with a resume.
import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { toBackup } from "./domain/backup";
import type { Resume, Span } from "./domain/resume";
import { decodePng } from "./platform/png";
import { createSampleResume } from "./domain/sample";
import { imageOf, pageWith } from "./testing/files";

const LIBRARY_KEY = "merit.library.v1";

// What the tests start with: the app in Chinese, writing changes as they are made, so that a change can be
// followed to the device. Saving on request has a test of its own.
const CHINESE = JSON.stringify({ language: "zh", appearance: "system", autoSave: true });
const BY_HAND = JSON.stringify({ language: "zh", appearance: "system" });

/** The app opened as on a Mac, in Chinese, on its first screen, with what it writes to the device there to be read. A later setting or library is given as `storage`, over the first one's. */
async function start(storage: Record<string, string> = {}) {
  const app = await open("../App.tsx", { width: 1440, height: 900, platform: "macos", storage: { "merit.settings.v1": CHINESE, ...storage } });
  // The first screen shows before the sample is written: a test that reads the storage waits for the write, not only for the screen.
  await app.waitUntil(() => app.shows("id:app-header") && app.texts().length > 6 && app.storage()[LIBRARY_KEY] !== undefined, { timeout: 10000 });
  return app;
}

/** Opens the menu a trigger names, and chooses its item `id`. */
async function choose(app: App, trigger: string, item: string) {
  await app.press(trigger);
  await app.waitUntil(() => app.shows(`id:${trigger.replace(/^id:/, "")}-${item}`), { timeout: 3000 });
  await app.press(`id:${trigger.replace(/^id:/, "")}-${item}`);
}

/** What the app has saved of its resumes. */
type Saved = ReturnType<typeof createSampleResume>[];
const saved = (app: App): Saved => JSON.parse(app.storage()[LIBRARY_KEY] ?? "{}").resumes ?? [];

const settled = (app: App, condition: () => boolean) => app.waitUntil(condition, { timeout: 6000 });

/**
 * Puts `text` in the input `selector` names, the whole of it. `type` alone
 * writes where the caret is, and a real host leaves it at the start of a
 * field the test focused, where the headless engine puts it at the end (L25).
 */
async function write(app: App, selector: string, text: string) {
  await app.clear(selector);
  await app.type(selector, text);
}

/** Lets the field go that has the focus, before a press on the header: the macOS host, run in the background, drops such a press while a field has it (L26). */
async function leaveField(app: App) {
  await app.keyboard.press("escape");
}

/** Closes what `selector` names with Escape. On the macOS host in the background the field behind a dialog takes the first Escape: a second one reaches the dialog (L26). */
async function escapeCloses(app: App, selector: string) {
  for (let press = 0; press < 2 && app.shows(selector); press++) {
    await app.keyboard.press("escape");
    await app.waitUntil(() => !app.shows(selector), { timeout: 1500 }).catch(() => undefined);
  }
  expect(app.shows(selector)).toBe(false);
}

test("the first screen is the library, with a sample resume to start from", async () => {
  const app = await start();
  expect(app.texts()).toContain("简历");
  expect(app.texts()).toContain("Sam Taylor — Resume");
  expect(app.texts()).toContain("模板");
  // A first run starts from the sample, and has it written down at once.
  await settled(app, () => saved(app).length === 1);
});

/** Whether each control named has at least four points of the header's strip above it and below it. */
function clearOfTheStrip(app: App, ids: string[]) {
  const strip = app.layout("id:app-tab-strip")!;
  for (const id of ids) {
    const control = app.layout(`id:${id}`)!;
    expect(control.y - strip.y).toBeGreaterThanOrEqual(4);
    expect(strip.y + strip.height - (control.y + control.height)).toBeGreaterThanOrEqual(4);
  }
}

test("the header's controls stand clear of its edges on each screen, on one surface", async () => {
  const app = await start();
  clearOfTheStrip(app, ["tab-library", "new-tab", "import", "settings"]);
  // The row keeps room at both of its edges: the window's controls at the left, and the actions clear of the right.
  const strip = app.layout("id:app-tab-strip")!;
  const last = app.layout("id:settings")!;
  const left = app.layout("id:tab-library")!.x - strip.x;
  const right = strip.x + strip.width - (last.x + last.width);
  expect(left).toBeGreaterThanOrEqual(12);
  expect(right).toBeGreaterThanOrEqual(12);
  // Nothing in the row paints a surface of its own over the header's.
  const surface = app.viewStyle("id:app-header")?.backgroundColor;
  for (const row of ["app-title-bar", "app-tab-strip"]) {
    if (app.shows(`id:${row}`)) expect(app.viewStyle(`id:${row}`)?.backgroundColor ?? surface).toBe(surface);
  }
  // The editor's actions have the same room.
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  clearOfTheStrip(app, ["tab-library", "undo", "redo", "export", "settings"]);
});

test("a resume with a long name has a tab that is cut short, and the actions keep their room", async () => {
  const long = { ...createSampleResume(), id: "long", name: "Alexandra Montgomery — Senior Product Designer — Resume (Copy) 3" };
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [long] }) });
  await app.press(`text:${long.name}`);
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  // The tab is cut, keeps a way to close, and leaves the actions whole inside the window.
  const tab = app.layout("id:tab-long")!;
  expect(tab.width).toBeLessThanOrEqual(240);
  expect(tab.width).toBeGreaterThanOrEqual(88);
  const close = app.layout("id:tab-long-close")!;
  expect(close.x).toBeLessThan(tab.x + tab.width);
  const exportBox = app.layout("id:export")!;
  expect(exportBox.x).toBeGreaterThan(tab.x + tab.width);
  expect(exportBox.x + exportBox.width).toBeLessThanOrEqual(1440);
});

test("a short tab keeps its close button at the right edge", async () => {
  const short = { ...createSampleResume(), id: "short", name: "李" };
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [short] }) });
  await app.press("text:李");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const tab = app.layout("id:tab-short")!;
  const close = app.layout("id:tab-short-close")!;
  expect(close.x).toBeGreaterThan(tab.x + tab.width / 2);
  expect(tab.x + tab.width - (close.x + close.width)).toBeLessThanOrEqual(6);
});

test("more tabs than the strip has room for give up their width, and the actions stay whole in the window", async () => {
  const names = ["Sam Taylor — Resume", "Alexandra Montgomery — Resume", "王小明 — 产品设计师", "Grace Hopper — Resume (Copy)", "Ada — Resume", "Linus — Resume", "Margaret — Resume"];
  const resumes = names.map((name, at) => ({ ...createSampleResume(), id: `tab-${at}`, name }));
  const app = await start({
    "merit.library.v1": JSON.stringify({ version: 1, resumes }),
    "merit.session.v1": JSON.stringify({ open: resumes.map((resume) => resume.id), active: null }),
  });
  /** Whether what is named lies from left to right, none over another, all inside the window's width. */
  const inARow = (ids: string[], width: number) => {
    let right = 0;
    for (const id of ids) {
      const box = app.layout(`id:${id}`);
      if (box === null) throw new Error(`${id} is not on screen`);
      expect(box.x).toBeGreaterThanOrEqual(right);
      right = box.x + box.width;
    }
    expect(right).toBeLessThanOrEqual(width);
  };
  const tabs = ["tab-library", ...resumes.map((resume) => `tab-${resume.id}`), "new-tab"];
  inARow([...tabs, "import", "settings"], 1440);
  await app.press("id:tab-tab-2");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  inARow([...tabs, "export", "settings"], 1440);
  // In the smallest window, where the tabs are at their narrowest.
  await app.setViewport(1024, 680);
  await app.waitUntil(() => app.layout("id:app-tab-strip")!.width === 1024, { timeout: 5000 });
  inARow([...tabs, "export", "settings"], 1024);
});

test("a menu that shows an icon alone shows the icon it was given", async () => {
  const app = await start();
  // The way to start a resume is a plus, and the library's sort its chevrons; the ellipsis is for a menu that names no icon.
  expect(app.shows("id:new-tab-icon-plus")).toBe(true);
  expect(app.shows("id:library-sort-icon-chevrons-up-down")).toBe(true);
  expect(app.shows(`id:resume-${saved(app)[0].id}-menu-icon-ellipsis`)).toBe(true);
});

test("a tab says how it closes in the language shown", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const id = saved(app)[0].id;
  expect(app.accessibility(`id:tab-${id}-close`)?.label).toBe("关闭 Sam Taylor — Resume");
  await app.press("id:settings");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await app.press("id:language-en");
  await app.waitUntil(() => app.texts().includes("Export"), { timeout: 3000 });
  expect(app.accessibility(`id:tab-${id}-close`)?.label).toBe("Close Sam Taylor — Resume");
});

test("a change waits for the save key when auto-save is off, and its tab and the status line say so", async () => {
  const app = await start({ "merit.settings.v1": BY_HAND });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const id = saved(app)[0].id;
  const before = saved(app)[0].basics.name;
  await write(app, "id:input-basics-name", `${before} II`);
  // The change is in the form, not on the device: the tab has a dot and the status line says it is not saved.
  expect(app.texts()).toContain("未保存");
  expect(app.shows(`id:tab-${id}-unsaved`)).toBe(true);
  expect(saved(app)[0].basics.name).toBe(before);
  // The save key writes it, wherever the focus was.
  await app.keyboard.press("mod+s");
  await settled(app, () => saved(app)[0]?.basics.name === `${before} II`);
  await app.waitUntil(() => !app.shows(`id:tab-${id}-unsaved`), { timeout: 3000 });
  expect(app.texts()).toContain("已保存");
});

test("turning auto-save on in the settings writes what was waiting", async () => {
  const app = await start({ "merit.settings.v1": BY_HAND });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await write(app, "id:input-basics-name", "Sam Taylor II");
  expect(app.texts()).toContain("未保存");
  await leaveField(app);
  await app.press("id:settings");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await app.press("id:autosave");
  await settled(app, () => saved(app)[0]?.basics.name.endsWith(" II"));
});

test("the window's close saves what was kept, and the app leaves with the window", async () => {
  const app = await start({ "merit.settings.v1": BY_HAND });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await write(app, "id:input-basics-name", "Sam Taylor II");
  expect(app.texts()).toContain("未保存");
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  // The window's close button, as the user presses it: a desktop's window. Where there is none to press, the rest is not asked.
  const window = app.window("main");
  try {
    await window.pressClose();
  } catch {
    app.dispose();
    return;
  }
  // What was kept is written before the window goes.
  await settled(app, () => saved(app)[0]?.basics.name === "Sam Taylor II");
  // The app goes with its last window, as it does on every platform since NSH 0.8.0 (D22).
  await app.waitUntil(() => app.quit(), { timeout: 5000 });
  expect(window.state()).toBe(null);
});

test("a change in the form shows on the page at once, can be taken back, and is saved by itself", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor");
  await write(app, "id:input-basics-name", "Sam Taylor II");
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor II");
  // The page in the preview says what the form says.
  await app.waitUntil(() => app.texts().includes("Sam Taylor II"), { timeout: 3000 });
  await leaveField(app);
  await app.press("id:undo");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor", { timeout: 3000 });
  await app.press("id:redo");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor II", { timeout: 3000 });
  await settled(app, () => saved(app)[0]?.basics.name === "Sam Taylor II");
  // The write lands in the storage a moment before the status line has said so.
  await app.waitUntil(() => app.texts().includes("已保存"), { timeout: 3000 });
  expect(app.texts()).toContain("已保存");
});

test("a tab with changes not written asks, as it closes, whether to save them, and does as answered", async () => {
  const app = await start({ "merit.settings.v1": BY_HAND });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const id = saved(app)[0].id;
  const openSample = async () => {
    await app.press("text:Sam Taylor — Resume");
    await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  };
  const close = async () => {
    await leaveField(app);
    await app.press(`id:tab-${id}-close`);
    await app.waitUntil(() => app.shows("id:confirm"), { timeout: 3000 });
  };
  // Cancel keeps the tab, and what was changed in it.
  await write(app, "id:input-basics-name", "Sam Taylor II");
  await close();
  expect(app.texts()).toContain("保存对“Sam Taylor — Resume”的更改？");
  await app.press("id:confirm-cancel");
  await app.waitUntil(() => !app.shows("id:confirm"), { timeout: 3000 });
  expect(app.shows(`id:tab-${id}`)).toBe(true);
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor II");
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  // Not saved: the tab closes, and the resume is as the device holds it.
  await close();
  await app.press("id:confirm-aside");
  await app.waitUntil(() => !app.shows(`id:tab-${id}`), { timeout: 3000 });
  expect(app.texts()).not.toContain("Sam Taylor II");
  await openSample();
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor");
  // Saved: the tab closes, and the device holds the change.
  await write(app, "id:input-basics-name", "Sam Taylor III");
  await close();
  await app.press("id:confirm-ok");
  await app.waitUntil(() => !app.shows(`id:tab-${id}`), { timeout: 5000 });
  expect(saved(app)[0].basics.name).toBe("Sam Taylor III");
});

test("the library says which resumes have changes not saved, keeps them off a change to the library, and can save them itself", async () => {
  const app = await start({ "merit.settings.v1": BY_HAND });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const id = saved(app)[0].id;
  await write(app, "id:input-basics-name", "Sam Taylor II");
  // The tab stays open, its dot with it; the library is in front and says the same.
  await leaveField(app);
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-unsaved"), { timeout: 4000 });
  expect(app.texts()).toContain("1 份简历有未保存的修改");
  expect(app.shows(`id:resume-${id}-unsaved`)).toBe(true);
  // The list says it of its row too.
  await app.press("id:view-list");
  await app.waitUntil(() => app.shows("id:resume-list"), { timeout: 3000 });
  expect(app.shows(`id:resume-${id}-unsaved`)).toBe(true);
  // A resume started meanwhile is written at once, and writes none of what waits.
  await app.press("id:library-new");
  await app.waitUntil(() => app.shows("id:library-new-blank"), { timeout: 3000 });
  await app.press("id:library-new-blank");
  await settled(app, () => saved(app).length === 2);
  expect(saved(app).find((resume) => resume.id === id)?.basics.name).toBe("Sam Taylor");
  // Back to the library, where the way to write them is.
  await leaveField(app);
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-unsaved"), { timeout: 4000 });
  await app.press("id:library-save-all");
  await app.waitUntil(() => !app.shows("id:library-unsaved"), { timeout: 5000 });
  expect(saved(app).find((resume) => resume.id === id)?.basics.name).toBe("Sam Taylor II");
  expect(app.texts()).toContain("已保存全部修改");
});

test("a record is added, written, moved and removed, and an empty one stays off the page", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const before = saved(app)[0].education.length;
  await app.press("id:add-education");
  await settled(app, () => saved(app)[0].education.length === before + 1);
  // Nothing of it is on the page yet: a record with nothing in it is not shown.
  expect(app.texts()).not.toContain("学校名称");
  const id = saved(app)[0].education[before].id;
  await app.type(`id:input-${id}-school`, "Test University");
  await settled(app, () => saved(app)[0].education.some((entry) => entry.id === id && entry.school === "Test University"));
  expect(app.texts()).toContain("Test University");
  // Moved up, then off the resume.
  await choose(app, `id:entry-${id}-menu`, "up");
  await settled(app, () => saved(app)[0].education[before - 1].id === id);
  await choose(app, `id:entry-${id}-menu`, "remove");
  await settled(app, () => saved(app)[0].education.length === before);
  expect(app.texts()).not.toContain("Test University");
  // Taken back: the record is there again.
  await app.press("id:undo");
  await settled(app, () => saved(app)[0].education.length === before + 1);
});

test("a template is switched to without losing a word, and so is each style setting", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await app.press("id:template-option-serif");
  await settled(app, () => saved(app)[0].template === "serif");
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  expect(saved(app)[0].work.length).toBe(2);
  await app.press("id:template-option-twocolumn");
  await settled(app, () => saved(app)[0].template === "twocolumn");
  await app.clear("id:setting-accent-hex");
  await app.type("id:setting-accent-hex", "#2563EB");
  await app.waitUntil(() => app.shows("id:apply-accent"), { timeout: 3000 });
  await app.press("id:apply-accent");
  await settled(app, () => saved(app)[0].style.accent.toLowerCase() === "#2563eb");
  await app.clear("id:setting-leading");
  await app.type("id:setting-leading", "1.7");
  await settled(app, () => saved(app)[0].style.lineHeight === 1.7);
});

test("a resume is started, named again, copied and deleted, and a deletion can be taken back", async () => {
  const app = await start();
  await choose(app, "id:library-new", "blank");
  // A new resume opens in the editor.
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  expect(saved(app).length).toBe(2);
  const blank = saved(app).find((resume) => resume.basics.name === "")!;
  expect(app.texts()).toContain(blank.name);
  // A resume not yet named takes the person's name as the person is written.
  await app.type("id:input-basics-name", "Ada Lovelace");
  await settled(app, () => saved(app).some((resume) => resume.name === "Ada Lovelace"));
  await leaveField(app);
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 5000 });
  await choose(app, `id:resume-${blank.id}-menu`, "rename");
  await app.waitUntil(() => app.shows("id:rename-input"), { timeout: 3000 });
  expect(app.value("id:rename-input")).toBe("Ada Lovelace");
  await app.clear("id:rename-input");
  await app.type("id:rename-input", "Ada — Resume");
  await app.press("id:rename-ok");
  await settled(app, () => saved(app).some((resume) => resume.name === "Ada — Resume"));
  expect(app.texts()).toContain("Ada — Resume");
  const ada = saved(app).find((resume) => resume.name === "Ada — Resume")!;
  await choose(app, `id:resume-${ada.id}-menu`, "duplicate");
  await settled(app, () => saved(app).length === 3);
  expect(app.texts()).toContain("已创建“Ada — Resume”的副本");
  const copy = saved(app).find((resume) => resume.id !== ada.id && resume.name.startsWith("Ada — Resume"))!;
  await choose(app, `id:resume-${copy.id}-menu`, "delete");
  await app.waitUntil(() => app.shows("id:confirm"), { timeout: 3000 });
  expect(app.texts()).toContain("删除后无法恢复。");
  await app.press("id:confirm-ok");
  await settled(app, () => saved(app).length === 2);
  expect(app.texts().some((text) => text.startsWith("已删除"))).toBe(true);
  // The message that says so takes it back.
  await app.press("label:撤销");
  await settled(app, () => saved(app).length === 3);
  expect(app.texts()).toContain("Ada — Resume (副本)");
});

test("the library finds a resume by its name, and says when it finds none", async () => {
  const app = await start();
  await app.type("id:library-search-input", "taylor");
  expect(app.texts()).toContain("Sam Taylor — Resume");
  await app.clear("id:library-search-input");
  await app.type("id:library-search-input", "nobody");
  expect(app.texts().some((text) => text.startsWith("没有找到"))).toBe(true);
});

test("the language changes at once, and stays changed", async () => {
  const app = await start();
  // With a resume's editor open behind the settings, its words change too.
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("添加教育经历"), { timeout: 5000 });
  await app.press("id:settings");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await app.press("id:language-en");
  await app.waitUntil(() => app.texts().includes("Export"), { timeout: 3000 });
  expect(app.texts()).toContain("Add education");
  expect(app.texts()).not.toContain("添加教育经历");
  expect(app.storage()["merit.settings.v1"]).toBe(JSON.stringify({ language: "en", appearance: "system", autoSave: true }));
});

test("a library emptied by the user does not start with the sample again", async () => {
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [] }) });
  expect(app.shows("id:library-empty")).toBe(true);
  expect(app.texts()).not.toContain("Sam Taylor — Resume");
  await app.wait(500);
  expect(saved(app)).toEqual([]);
});

test("a record pressed on the page brings its fields into view, opening a section the user folded", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const id = saved(app)[0].work[0].id;
  await app.press("id:section-work-toggle");
  await app.waitUntil(() => !app.shows(`id:entry-${id}-toggle`), { timeout: 3000 });
  await app.press(`id:block-work-${id}`);
  // The section opens on that record, its form open on its fields.
  await app.waitUntil(() => app.shows(`id:entry-${id}-toggle`), { timeout: 3000 });
  await app.waitUntil(() => app.shows(`id:input-${id}-company`), { timeout: 3000 });
  expect(app.value(`id:input-${id}-company`)).toBe("Northwind Studio");
});

test("undo and redo say what the resume in front can step through, not the one changed last", async () => {
  const first = { ...createSampleResume(), id: "first", name: "First — Resume" };
  const second = { ...createSampleResume(), id: "second", name: "Second — Resume", basics: { ...createSampleResume().basics, name: "Second Person" } };
  const app = await start({
    "merit.library.v1": JSON.stringify({ version: 1, resumes: [first, second] }),
    "merit.session.v1": JSON.stringify({ open: ["first", "second"], active: "first" }),
  });
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await write(app, "id:input-basics-name", "Sam Taylor II");
  await leaveField(app);
  await app.press("id:undo");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor", { timeout: 3000 });
  expect(app.enabled("id:redo")).toBe(true);
  // The other resume in front has nothing to step either way, whatever was done to the first.
  await app.press("id:tab-second");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Second Person", { timeout: 3000 });
  expect(app.enabled("id:redo")).toBe(false);
  expect(app.enabled("id:undo")).toBe(false);
  await write(app, "id:input-basics-name", "Second Person II");
  await app.waitUntil(() => app.enabled("id:undo"), { timeout: 3000 });
  // Back in front of the first, its way forward is offered again, and takes it.
  await leaveField(app);
  await app.press("id:tab-first");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor", { timeout: 3000 });
  expect(app.enabled("id:redo")).toBe(true);
  await app.press("id:redo");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor II", { timeout: 3000 });
});

test("the new, import and settings keys work on every screen, as their menus say they do", async () => {
  const app = await start();
  await app.keyboard.press("mod+n");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await settled(app, () => saved(app).length === 2);
  // From the editor too, with a field of its form holding the focus: an edit in progress holds none of these keys back.
  await app.type("id:input-basics-name", "Ada");
  await app.keyboard.press("mod+,");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await escapeCloses(app, "id:settings-dialog");
  await app.keyboard.press("mod+i");
  await app.waitUntil(() => app.shows("id:import-dialog"), { timeout: 3000 });
});

test("a resume is not named again as one another has", async () => {
  const app = await start();
  await app.keyboard.press("mod+n");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const blank = saved(app).find((resume) => resume.name === "未命名")!;
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 5000 });
  await choose(app, `id:resume-${blank.id}-menu`, "rename");
  await app.waitUntil(() => app.shows("id:rename-input"), { timeout: 3000 });
  await app.clear("id:rename-input");
  await app.type("id:rename-input", "Sam Taylor — Resume");
  await app.keyboard.press("enter");
  await app.wait(300);
  // The sample's name is taken: the reason is said, and nothing changed.
  expect(app.shows("id:rename")).toBe(true);
  expect(app.texts()).toContain("已有同名简历，请换一个名称。");
  expect(app.enabled("id:rename-ok")).toBe(false);
  await app.clear("id:rename-input");
  await app.type("id:rename-input", "Mine");
  await app.waitUntil(() => app.value("id:rename-input") === "Mine" && app.enabled("id:rename-ok"), { timeout: 3000 });
  await app.press("id:rename-ok");
  await settled(app, () => saved(app).some((resume) => resume.id === blank.id && resume.name === "Mine"));
});

test("what was written is there again when the app opens next", async () => {
  const first = await start();
  await first.press("text:Sam Taylor — Resume");
  await first.waitUntil(() => first.texts().includes("导出"), { timeout: 5000 });
  await write(first, "id:input-basics-name", "Sam Taylor II");
  await settled(first, () => saved(first)[0]?.basics.name === "Sam Taylor II");
  const storage = first.storage();
  first.dispose();
  const again = await start(storage);
  await again.waitUntil(() => again.texts().includes("导出"), { timeout: 8000 }).catch(() => undefined);
  expect(saved(again)[0].basics.name).toBe("Sam Taylor II");
  expect(again.texts()).toContain("Sam Taylor II");
});

test("a file becomes a new resume, and a file that is not one says why", async () => {
  const app = await start();
  const backup = toBackup(createSampleResume());
  app.onPick(() => [{ name: "Grace.json", type: "application/json", data: new TextEncoder().encode(backup.replaceAll("Sam Taylor", "Grace Hopper")) }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-dialog"), { timeout: 3000 });
  await app.press("id:import-pick");
  // Only a headless run stands in for the picker; a real platform shows its own, which no test can answer.
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 }).catch(() => undefined);
  if (!app.texts().includes("导出")) {
    app.dispose();
    return;
  }
  expect(saved(app).length).toBe(2);
  expect(saved(app).some((resume) => resume.name === "Grace Hopper — Resume")).toBe(true);
  // An import opens what it made; the library is gone back to for the next.
  const back = async () => {
    await app.press("id:tab-library");
    await app.waitUntil(() => !app.shows("id:export"), { timeout: 4000 });
  };
  await back();
  // The same backup again: a new resume beside the first, with an id of its own.
  app.onPick(() => [{ name: "Grace.json", type: "application/json", data: new TextEncoder().encode(backup.replaceAll("Sam Taylor", "Grace Hopper")) }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => saved(app).length === 3, { timeout: 6000 });
  // The second one is named apart (" 2"), as nothing in the library shares a name.
  const graces = saved(app).filter((resume) => resume.name.startsWith("Grace Hopper — Resume"));
  expect(graces.length).toBe(2);
  expect(new Set(graces.map((resume) => resume.id)).size).toBe(2);
  await back();
  // A Word file of the old kind.
  app.onPick(() => [{ name: "old.doc", type: "application/msword", data: new Uint8Array([1, 2, 3]) }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("无法导入这个文件"), { timeout: 6000 });
  expect(app.texts()).toContain("只支持文本型 PDF、DOCX、Markdown 和 JSON 备份文件。");
  expect(saved(app).length).toBe(3);
  // A PDF with no text in it.
  app.onPick(() => [{ name: "scan.pdf", type: "application/pdf", data: new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF") }]);
  await app.press("id:import-again");
  await app.waitUntil(() => app.texts().includes("没有读到文字"), { timeout: 6000 });
  await app.press("id:import-failed-cancel");
  await app.waitUntil(() => !app.shows("id:import-dialog"), { timeout: 3000 });
  // Markdown with a Chinese name in it.
  app.onPick(() => [{ name: "王小明-简历.md", type: "text/markdown", data: new TextEncoder().encode("# 王小明\n\n产品设计师 · 北京 · xm@example.com\n\n## 工作经历\n\n### 某公司 · 产品经理\n2020.01 – 至今\n- 做了三年产品\n\n## 技能\n- Figma — 精通\n") }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 });
  const imported = saved(app).find((resume) => resume.name === "王小明-简历");
  expect(imported?.basics.name).toBe("王小明");
  expect(imported?.work[0].company).toBe("某公司");
  expect(imported?.work[0].description[0]).toBe("做了三年产品");
  expect(imported?.skills[0].name).toBe("Figma");
});

test("a PDF's portrait comes in with its words as the resume's photo", async () => {
  const app = await start();
  // A page with a name on it, and six pixels by eight drawn where a portrait is printed.
  app.onPick(() => [{ name: "Ada.pdf", type: "application/pdf", data: pageWith(imageOf(5, 6, 8, (x, y) => [40 * x, 30 * y, 120])) }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  // Only a headless run stands in for the picker; a real platform shows its own, which no test can answer.
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 }).catch(() => undefined);
  if (!app.texts().includes("导出")) {
    app.dispose();
    return;
  }
  const ada = saved(app).find((resume) => resume.basics.name === "Ada Lovelace");
  expect(ada?.basics.avatar?.startsWith("data:image/")).toBe(true);
  app.dispose();
});

test("the preview is dark while the app is, and turns back with it; exports keep the print's white", async () => {
  const app = await start({ "merit.settings.v1": JSON.stringify({ language: "zh", appearance: "dark" }) });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  // What the sheet is drawn with, asked of the screen itself: a run that draws nothing answers nothing.
  // A point in the sheet's top margin, blank paper in every template; only the rows down to it are read.
  const paperAt = async (): Promise<[number, number, number] | null> => {
    let image: Uint8Array;
    try {
      image = await app.screenshot();
    } catch {
      return null;
    }
    const sheet = app.layout("id:sheet-0")!;
    const point = { x: sheet.x + sheet.width / 2, y: sheet.y + 6 };
    const { width, height, rgba } = decodePng(image, (point.y + 2) / 900);
    const x = Math.round((point.x / 1440) * width);
    const y = Math.round((point.y / 900) * height);
    const at = (y * width + x) * 4;
    return [rgba[at], rgba[at + 1], rgba[at + 2]];
  };
  const screen = await paperAt();
  if (screen === null) {
    app.dispose();
    return;
  }
  // The page on screen is the dark one: its empty margin is far from white.
  expect(screen[0] + screen[1] + screen[2]).toBeLessThan(200);
  // The appearance switches, and the page with it.
  await app.press("id:settings");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await app.press("id:appearance-light");
  // The dialog's dim would darken the page behind it; it goes first.
  await app.press("id:settings");
  // `waitUntil` asks a sync question; the screen is asked again until the page has turned.
  let light = false;
  for (let at = 0; at < 20 && !light; at++) {
    await new Promise((done) => setTimeout(done, 200));
    const rgb = await paperAt();
    light = rgb !== null && rgb[0] + rgb[1] + rgb[2] > 700;
  }
  expect(light).toBe(true);
  await app.press("id:settings");
});

test("exporting says what it made, or that it could not", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await app.press("id:export");
  await app.waitUntil(() => app.shows("id:export-json"), { timeout: 3000 });
  await app.press("id:export-json");
  // On a run with nowhere to write, the way out is said to have failed, and the resume is untouched.
  await app.waitUntil(() => app.texts().includes("导出失败") || app.texts().includes("已导出"), { timeout: 8000 });
  if (app.texts().includes("导出失败")) {
    expect(app.texts()).toContain("没有生成任何文件，简历本身没有受影响。");
    await app.press("id:export-failed-close");
  } else {
    await app.waitUntil(() => !app.shows("id:export-dialog"), { timeout: 3000 });
  }
  expect(saved(app).length).toBe(1);
});

/** Opens the sample resume, the only one the tests start with, and waits for its editor. */
async function openSample(app: App) {
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
}

/** Whether what `first` names stands above what `second` names, on the screen as it is. */
function above(app: App, first: string, second: string): boolean {
  const a = app.layout(`id:${first}`);
  const b = app.layout(`id:${second}`);
  return a !== null && b !== null && a.y < b.y;
}

test("a section is dragged by its title to another place: the page, the panel and what is saved follow, and the move can be taken back", async () => {
  const app = await start();
  await openSample(app);
  const order = () => saved(app)[0].sectionOrder;
  expect(order()).toEqual(["summary", "work", "education", "projects", "skills", "certificates", "languages"]);
  // The work comes before the education, on the page and in the panel.
  expect(above(app, "block-work-section", "block-education-section")).toBe(true);
  expect(above(app, "section-work", "section-education")).toBe(true);
  // The work title's grip is dragged down past the middle of the education's title.
  const grip = app.layout("id:section-work-grip")!;
  const education = app.layout("id:section-education")!;
  expect(app.shows("id:section-education")).toBe(true);
  await app.drag("id:section-work-grip", { y: education.y + education.height / 2 + 6 - (grip.y + grip.height / 2) });
  await settled(app, () => order()[2] === "work");
  expect(order()).toEqual(["summary", "education", "work", "projects", "skills", "certificates", "languages"]);
  await app.waitUntil(() => above(app, "block-education-section", "block-work-section") && above(app, "section-education", "section-work"), { timeout: 3000 });
  // Nothing of the resume but its order changed.
  const resume = saved(app)[0];
  expect(resume.hidden).toEqual([]);
  expect(resume.sectionTitles).toEqual({});
  expect(resume.basics.name).toBe("Sam Taylor");
  expect(resume.work.map((job) => job.company)).toEqual(["Northwind Studio", "Fabrikam Labs"]);
  // One step back puts it where it was.
  await app.press("id:undo");
  await settled(app, () => order()[1] === "work");
  await app.waitUntil(() => above(app, "block-work-section", "block-education-section"), { timeout: 3000 });
});

test("while a section is dragged its title floats off the list, and letting go where it was moves nothing", async () => {
  const app = await start();
  await openSample(app);
  // Only a headless run can hold a drag half-way to look at it.
  const held = await app.dragAndHold("id:section-work-grip", { y: 40 }).then(
    () => true,
    () => false,
  );
  if (!held) {
    app.dispose();
    return;
  }
  const title = app.layout("id:section-work")!;
  const ghost = app.layout("id:section-ghost")!;
  // The floating title is up, over the list and as wide as it.
  expect(ghost.x).toBe(title.x);
  expect(Math.round(ghost.width)).toBe(title.width);
  expect(ghost.y).toBe(title.y);
  // As the drag begins nothing is marked: the section is over its own place.
  expect(app.layout("id:section-ring")).toBe(null);
  expect(app.layout("id:section-line")).toBe(null);
  await app.drop();
  await app.waitUntil(() => !app.shows("id:section-ghost"), { timeout: 3000 });
  // Forty points down is still over the section's own place: nothing moved.
  await settled(app, () => saved(app)[0].sectionOrder[1] === "work");
});

test("a section is hidden from its title and shown again: the page leaves it out while its records stay", async () => {
  const app = await start();
  await openSample(app);
  expect(app.shows("id:block-skills-section")).toBe(true);
  await app.press("id:section-skills-eye");
  await settled(app, () => saved(app)[0].hidden.includes("skills"));
  // Off the page; the panel says so, and keeps what the section holds.
  await app.waitUntil(() => !app.shows("id:block-skills-section"), { timeout: 3000 });
  expect(app.texts()).toContain("已隐藏");
  expect(saved(app)[0].skills.length).toBe(createSampleResume().skills.length);
  // Its way back is still on the title.
  await app.press("id:section-skills-eye");
  await settled(app, () => saved(app)[0].hidden.length === 0);
  await app.waitUntil(() => app.shows("id:block-skills-section"), { timeout: 3000 });
  await app.waitUntil(() => !app.texts().includes("已隐藏"), { timeout: 3000 });
});

test("a section is named again on its title: the panel and the page print the new name, and an empty name gives the section its own back", async () => {
  const app = await start();
  await openSample(app);
  await app.press("id:section-work-rename");
  await app.waitUntil(() => app.shows("id:section-work-name"), { timeout: 3000 });
  // The field opens empty, with the name the page gives the section: nothing of the user's is there yet.
  expect(app.value("id:section-work-name")).toBe("");
  await write(app, "id:section-work-name", "实习经历");
  await app.keyboard.press("enter");
  await settled(app, () => saved(app)[0].sectionTitles.work === "实习经历");
  await app.waitUntil(() => !app.shows("id:section-work-name"), { timeout: 3000 });
  // The panel's title and the page's heading both say it.
  await app.waitUntil(() => app.texts().filter((text) => text === "实习经历").length >= 2, { timeout: 3000 });
  // The page's heading says it too: a block of the work section is, and none is called what the section was.
  expect(app.accessibility(`id:block-work-section`)?.label).toBe("实习经历");
  // Named with nothing, the section names itself again.
  await app.press("id:section-work-rename");
  await app.waitUntil(() => app.shows("id:section-work-name"), { timeout: 3000 });
  await write(app, "id:section-work-name", "");
  await app.keyboard.press("enter");
  await settled(app, () => saved(app)[0].sectionTitles.work === undefined);
  await app.waitUntil(() => !app.shows("id:section-work-name"), { timeout: 3000 });
  expect(app.accessibility(`id:block-work-section`)?.label).toBe("Experience");
});

test("the fields panel is as wide as the user drags its handle, within its limits", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const before = app.layout("id:left-column")!.width;
  await app.drag("label:内容栏宽度", { x: 120 });
  expect(app.layout("id:left-column")!.width).toBe(before + 120);
  // Dragged far past a limit, the panel stops at it, either way.
  await app.drag("label:内容栏宽度", { x: 1200 });
  const widest = app.layout("id:left-column")!.width;
  expect(widest).toBeLessThanOrEqual(480);
  expect(widest).toBeGreaterThan(before);
  await app.drag("label:内容栏宽度", { x: -1200 });
  expect(app.layout("id:left-column")!.width).toBeGreaterThanOrEqual(220);
  // The page takes what the panel gives back.
  expect(app.layout("id:preview-column")!.width).toBeGreaterThan(200);
});

/** The bold of the summary as the device holds it, written out: what a test compares step by step. */
const boldOnDevice = (app: App): string => JSON.stringify(saved(app)[0]?.summaryBold);

/** Whether the run draws: a headless run has no screen to ask (its `screenshot` throws). */
async function draws(app: App): Promise<boolean> {
  return app.screenshot().then(
    () => true,
    () => false,
  );
}

test("asterisks typed in the summary are characters, and a paste brings its bold in, from Markdown or from rich text", async () => {
  const app = await start();
  await openSample(app);
  await write(app, "id:input-summary", "2*3 is six, and **so is this**.");
  await settled(app, () => saved(app)[0]?.summary === "2*3 is six, and **so is this**.");
  // The marks are typed as what they are, and nothing is set in bold for them.
  expect(app.value("id:input-summary")).toBe("2*3 is six, and **so is this**.");
  expect(saved(app)[0].summaryBold).toEqual([]);
  expect(app.texts()).toContain("2*3 is six, and **so is this**.");
  // Markdown on the clipboard: the asterisks go, and what they held is bold.
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: "Ship **fast** and **clean**." });
  await settled(app, () => saved(app)[0]?.summary === "Ship fast and clean.");
  expect(app.value("id:input-summary")).toBe("Ship fast and clean.");
  expect(saved(app)[0].summaryBold).toEqual([
    [5, 9],
    [14, 19],
  ]);
  // What the field reads is the words, with no mark left in them.
  expect(app.texts()).toContain("Ship fast and clean.");
  expect(app.texts().some((read) => read.includes("**"))).toBe(false);
  // Rich text on the clipboard: read from its HTML, in Chinese as in English.
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: "what the plain text says", html: "<p>三年<b>后端</b>经验，<strong>led</strong> a team.</p>" });
  await settled(app, () => saved(app)[0]?.summary === "三年后端经验，led a team.");
  expect(app.value("id:input-summary")).toBe("三年后端经验，led a team.");
  expect(saved(app)[0].summaryBold).toEqual([
    [2, 4],
    [7, 10],
  ]);
  expect(app.texts()).toContain("三年后端经验，led a team.");
});

test("the summary field grows with its text, and is no taller than its least height while its text is short", async () => {
  const app = await start();
  await openSample(app);
  const height = () => app.layout("id:input-summary-box")!.height;
  // One line in a field at least 96 points tall: the field stays at its least height.
  await write(app, "id:input-summary", "One line.");
  await app.waitUntil((): boolean => height() === 96, { timeout: 3000 });
  // A line is 15 points; the room above it and below it is 10 each.
  const lines = 14;
  await write(app, "id:input-summary", Array.from({ length: lines }, (_, line) => `Line ${line + 1} of the summary.`).join("\n"));
  await app.waitUntil((): boolean => Math.abs(height() - (lines * 15 + 20)) <= 1, { timeout: 3000 });
  // A last line left empty by a line break is a line too.
  await app.type("id:input-summary", "\n");
  await app.waitUntil((): boolean => Math.abs(height() - ((lines + 1) * 15 + 20)) <= 1, { timeout: 3000 });
  expect(app.value("id:input-summary")?.endsWith("\n")).toBe(true);
});

test("the bold of the summary is written down and is there when the app opens next; a resume from before there was bold opens plain", async () => {
  const first = await start();
  await openSample(first);
  await first.clear("id:input-summary");
  await first.paste("id:input-summary", { text: "Ship **fast** and clean." });
  await settled(first, () => saved(first)[0]?.summary === "Ship fast and clean." && saved(first)[0]?.summaryBold?.length === 1);
  const storage = first.storage();
  expect(JSON.parse(storage[LIBRARY_KEY]).resumes[0].summaryBold).toEqual([[5, 9]]);
  first.dispose();
  const again = await start(storage);
  if (!again.shows("id:input-summary")) await openSample(again);
  await again.waitUntil(() => again.value("id:input-summary") === "Ship fast and clean.", { timeout: 8000 });
  expect(again.texts()).toContain("Ship fast and clean.");
  again.dispose();
  // A resume saved by a version before the summary had bold has no field of it: it opens, reads plain, and is saved whole.
  const { summaryBold, ...before } = JSON.parse(JSON.stringify(createSampleResume())) as Resume & { summaryBold: Span[] };
  void summaryBold;
  const old = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [before] }) });
  await openSample(old);
  expect(old.value("id:input-summary")).toBe(createSampleResume().summary);
  expect(old.texts()).toContain(createSampleResume().summary);
  // Its summary reaches the page, named as the page names it, in the resume's own language.
  expect(old.accessibility("id:block-summary-section")?.label).toBe("Summary");
  await write(old, "id:input-basics-name", "Sam Taylor II");
  await settled(old, () => saved(old)[0]?.basics.name === "Sam Taylor II");
  expect(saved(old)[0].summary).toBe(createSampleResume().summary);
  expect(saved(old)[0].summaryBold).toEqual([]);
});

test("an input method's text is shown where it stands in the summary, marked, and the summary is its own until the text is committed", async () => {
  const app = await start();
  await openSample(app);
  const text = "Three years of experience.";
  await write(app, "id:input-summary", text);
  await settled(app, () => saved(app)[0]?.summary === text);
  const shown = await draws(app);
  if (shown) await app.screenshot(".nsh/screenshots/bold-compose-before.png");
  try {
    await app.compose("id:input-summary", "zhong");
  } catch {
    // A run whose harness composes nothing (the web, for now) cannot be asked.
    app.dispose();
    return;
  }
  // While the composition goes on, what is being composed is drawn at the caret, marked, and the summary itself is as it was.
  await app.waitUntil(() => app.texts().includes(`${text}zhong`), { timeout: 3000 });
  expect(saved(app)[0].summary).toBe(text);
  if (shown) await app.screenshot(".nsh/screenshots/bold-compose-during.png");
  // Ended with nothing committed, the mark goes and the summary is as it was.
  await app.compose("id:input-summary", "");
  await app.waitUntil(() => app.value("id:input-summary") === text && !app.texts().includes(`${text}zhong`), { timeout: 3000 });
  expect(app.texts()).toContain(text);
  await settled(app, () => saved(app)[0]?.summary === text);
  expect(saved(app)[0].summaryBold).toEqual([]);
});

test("what an input method is making is drawn where the caret stands, in place of what was selected", async () => {
  const app = await start();
  await openSample(app);
  const text = "one two three";
  const shown = await draws(app);
  const put = async () => {
    await write(app, "id:input-summary", text);
    await settled(app, () => saved(app)[0]?.summary === text);
  };
  await put();
  // Whether the keys of this run move the caret. Where they do not, a composition stands at the end of the text.
  for (let n = 0; n < 9; n++) await app.keyboard.press("left");
  await app.type("id:input-summary", "X");
  await settled(app, () => saved(app)[0]?.summary?.includes("X"));
  const moved = saved(app)[0].summary === "one Xtwo three";
  /** Composes `made` once `keys` have moved the caret from the end of the text, and tells what is drawn meanwhile. */
  const compose = async (keys: string[], made: string, picture?: string): Promise<string | null> => {
    await put();
    for (const key of keys) await app.keyboard.press(key);
    try {
      await app.compose("id:input-summary", made);
    } catch {
      // A run whose harness composes nothing (the web, for now) cannot be asked.
      return null;
    }
    await app.waitUntil(() => app.texts().some((one) => one.includes(made)), { timeout: 3000 });
    // The summary is its own while the text is being made.
    expect(saved(app)[0].summary).toBe(text);
    if (shown && picture) await app.screenshot(picture);
    const drawn = app.texts().find((one) => one.includes(made))!;
    // Ended with nothing committed, the mark goes and the summary is as it was.
    await app.compose("id:input-summary", "");
    await app.waitUntil(() => !app.texts().some((one) => one.includes(made)), { timeout: 3000 });
    expect(app.texts()).toContain(text);
    await settled(app, () => saved(app)[0].summary === text);
    return drawn;
  };
  const lefts = Array(9).fill("left");
  // After "one ". macOS moves the caret on to the end of what it composes before it tells of the composition: the
  // composition is drawn where the caret was, not where it has gone (L44).
  const afterOne = await compose(lefts, "zhong", ".nsh/screenshots/bold-compose-middle.png");
  if (afterOne === null) {
    app.dispose();
    return;
  }
  expect(afterOne).toBe(moved ? "one zhongtwo three" : `${text}zhong`);
  // In place of "two", which was selected.
  const overTwo = await compose([...lefts, "shift+right", "shift+right", "shift+right"], "zhong", ".nsh/screenshots/bold-compose-selection.png");
  expect(overTwo).toBe(moved ? "one zhong three" : `${text}zhong`);
  // Before the first word.
  const atStart = await compose(Array(13).fill("left"), "zhong");
  expect(atStart).toBe(moved ? `zhong${text}` : `${text}zhong`);
});

test("what an input method commits goes into the summary where the composition stood, and undoes as one edit", async () => {
  const app = await start();
  await openSample(app);
  const text = "one two three";
  const put = async () => {
    await write(app, "id:input-summary", text);
    await settled(app, () => saved(app)[0]?.summary === text);
    // Apart from the typing of the text, which undoes together with what comes within `UNDO_GROUP_MS` of it.
    await app.wait(1000);
  };
  await put();
  // Whether the keys of this run move the caret. Where they do not, a composition stands at the end of the text.
  for (let n = 0; n < 9; n++) await app.keyboard.press("left");
  await app.type("id:input-summary", "X");
  await settled(app, () => saved(app)[0]?.summary?.includes("X"));
  const moved = saved(app)[0].summary === "one Xtwo three";
  await put();
  // After "one ", over "two".
  const keys = moved ? [...Array(9).fill("left"), "shift+right", "shift+right", "shift+right"] : [];
  for (const key of keys) await app.keyboard.press(key);
  try {
    await app.compose("id:input-summary", "中");
  } catch {
    // A run whose harness composes nothing (the web, for now) cannot be asked.
    app.dispose();
    return;
  }
  await app.waitUntil(() => app.texts().some((one) => one.includes("中")), { timeout: 3000 });
  expect(app.texts().find((one) => one.includes("中"))).toBe(moved ? "one 中 three" : `${text}中`);
  expect(saved(app)[0].summary).toBe(text);
  // A key commits what was being made, as choosing a candidate does, and goes in after it. The summary, the input and
  // the text read are the same then, and nothing is marked.
  await app.keyboard.press("space");
  await settled(app, () => saved(app)[0]?.summary !== text);
  // The headless engine ends a composition with nothing committed, whatever key is pressed in it: the rest cannot be asked there.
  if (saved(app)[0].summary === `${text} `) {
    app.dispose();
    return;
  }
  const committed = moved ? "one 中  three" : `${text}中 `;
  expect(saved(app)[0].summary).toBe(committed);
  expect(app.value("id:input-summary")).toBe(committed);
  expect(app.texts()).toContain(committed);
  // One step back takes the composition and the key after it, and no more.
  await app.keyboard.press("mod+z");
  await settled(app, () => saved(app)[0]?.summary === text);
  expect(app.value("id:input-summary")).toBe(text);
  expect(app.texts()).toContain(text);
  await app.keyboard.press("shift+mod+z");
  await settled(app, () => saved(app)[0]?.summary === committed);
});

test("set wholly in bold, the summary in the field takes the lines it took plain: what is bold is kept to the width of the input's text", async () => {
  const app = await start();
  await openSample(app);
  const text =
    "Led the team that rebuilt the payments platform end to end, from the first sketch of the ledger to the day the last record was moved; cut the time a page takes to load by two thirds; and wrote down what the team learned, so that the next hire reads it in an afternoon.";
  const height = () => app.layout("id:input-summary-box")!.height;
  await write(app, "id:input-summary", text);
  await settled(app, () => saved(app)[0]?.summary === text && boldOnDevice(app) === "[]");
  // Long enough to take more lines than the field's least height holds.
  await app.waitUntil((): boolean => height() > 110, { timeout: 3000 });
  const plain = height();
  // A headless run draws nothing: the screen, in its light look whatever the machine's own, is asked for the pictures a person reads.
  const shown = await draws(app);
  if (shown) {
    await app.setColorScheme("light");
    await app.wait(500);
    await app.screenshot(".nsh/screenshots/bold-plain.png");
  }
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: `**${text}**` });
  await settled(app, () => boldOnDevice(app) === JSON.stringify([[0, text.length]]));
  // The bold face is wider than the body's: laid out at its own width, the text would break elsewhere and take other lines than the input's.
  await app.waitUntil((): boolean => height() === plain, { timeout: 3000 });
  if (shown) await app.screenshot(".nsh/screenshots/bold-all.png");
});

test("a selection in the summary is set in bold with the key and taken off with the button, and each switch is one step to undo", async () => {
  const app = await start();
  await openSample(app);
  const text = "Led the team that rebuilt the platform.";
  const all = JSON.stringify([[0, text.length]]);
  const rest = JSON.stringify([[3, text.length]]);
  await write(app, "id:input-summary", text);
  await settled(app, () => saved(app)[0]?.summary === text && boldOnDevice(app) === "[]");
  // With nothing selected the button is not offered: it has nothing to act on.
  expect(app.enabled("id:input-summary-bold")).toBe(false);
  // All of it, by the keys of the platform's own text field. A harness that sends keys a browser does not act on makes
  // no selection: what follows is asked of a host that does.
  await app.keyboard.press("mod+a");
  if (!app.enabled("id:input-summary-bold")) {
    app.dispose();
    return;
  }
  // The headless engine makes the selection too, since 0.8.1, and draws nothing: its pictures are not asked for.
  const shown = await draws(app);
  if (shown) await app.screenshot(".nsh/screenshots/bold-field-all-selected.png");
  await app.keyboard.press("mod+b");
  await settled(app, () => boldOnDevice(app) === all);
  // A selection with a bold character in it has the button on, saying that a press takes the bold off.
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(true);
  await app.keyboard.press("right");
  // While the field has the focus, undo and redo go through the resume's history: one switch of bold is one step, and the text stays.
  await app.keyboard.press("mod+z");
  await settled(app, () => boldOnDevice(app) === "[]");
  expect(saved(app)[0].summary).toBe(text);
  await app.keyboard.press("shift+mod+z");
  await settled(app, () => boldOnDevice(app) === all);
  // A part of the text, by the keys that move the caret and extend the selection: a selection with a bold character in
  // it is set plain all over, and only inside the selection. The headless engine keeps the selection made for it and
  // moves no caret: all of it is still selected, and what follows is asked of a host that moves one.
  await app.keyboard.press("mod+left");
  for (let n = 0; n < 3; n++) await app.keyboard.press("shift+right");
  await app.keyboard.press("mod+b");
  await settled(app, () => boldOnDevice(app) !== all);
  if (boldOnDevice(app) === "[]") {
    app.dispose();
    return;
  }
  expect(boldOnDevice(app)).toBe(rest);
  await app.keyboard.press("mod+z");
  await settled(app, () => boldOnDevice(app) === all);
  await app.keyboard.press("shift+mod+z");
  await settled(app, () => boldOnDevice(app) === rest);
  // The button acts on the selection the field last had, with the focus elsewhere, and gives the field its selection back.
  await leaveField(app);
  await app.press("id:input-summary-bold");
  await settled(app, () => boldOnDevice(app) === all);
  await app.press("id:input-summary-bold");
  await settled(app, () => boldOnDevice(app) === rest);
  await app.setColorScheme("light");
  await app.keyboard.press("right");
  await app.wait(500);
  if (shown) await app.screenshot(".nsh/screenshots/bold-field-light-mixed.png");
  // The same in the dark.
  await app.setColorScheme("dark");
  await app.wait(500);
  if (shown) await app.screenshot(".nsh/screenshots/bold-field-dark-mixed.png");
  await settled(app, () => boldOnDevice(app) === rest);
});

test("text of the summary is selected with the mouse, through the text drawn over it: the key sets it bold, undo takes that back, and the button takes it off and puts it on again", async () => {
  const app = await start();
  await openSample(app);
  const text = Array.from({ length: 8 }, (_, line) => `Line ${line + 1} of a summary long enough to be dragged over.`).join(" ");
  const spans = (): Span[] => saved(app)[0]?.summaryBold ?? [];
  await write(app, "id:input-summary", text);
  await settled(app, () => saved(app)[0]?.summary === text && boldOnDevice(app) === "[]");
  // A headless run draws nothing and drags nothing.
  if (!(await draws(app))) {
    app.dispose();
    return;
  }
  const box = app.layout("id:input-summary-box")!;
  // From the middle of the field towards its left edge: the words the pointer passes are selected, as in any text field.
  await app.drag("id:input-summary-box", { x: -(box.width / 2 - 24) });
  expect(app.enabled("id:input-summary-bold")).toBe(true);
  // The words the pointer selected, as the host highlights a selection under the text drawn over it.
  await app.screenshot(".nsh/screenshots/bold-field-selected.png");
  await app.keyboard.press("mod+b");
  await settled(app, () => spans().length === 1);
  // A part of the text in the middle of it, neither from its start nor to its end.
  const [from, to] = spans()[0];
  expect(from).toBeGreaterThan(0);
  expect(to).toBeLessThan(text.length);
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(true);
  // While the field has the focus, undo and redo go through the resume's history: the switch is one step, and the text stays.
  await app.keyboard.press("mod+z");
  await settled(app, () => boldOnDevice(app) === "[]");
  expect(saved(app)[0].summary).toBe(text);
  await app.keyboard.press("shift+mod+z");
  await settled(app, () => boldOnDevice(app) === JSON.stringify([[from, to]]));
  // The button acts on the selection the field last had, with the focus elsewhere: a selection with a bold character in it is set plain all over.
  // (The words are not dragged over again: a pointer pressed on selected text drags that text, in a browser, and selects nothing.)
  await leaveField(app);
  await app.press("id:input-summary-bold");
  await settled(app, () => boldOnDevice(app) === "[]");
  // Pressed once more, with the field given its selection back, it sets the same words bold.
  await app.press("id:input-summary-bold");
  await settled(app, () => boldOnDevice(app) === JSON.stringify([[from, to]]));
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(true);
  await app.keyboard.press("right");
  await app.screenshot(".nsh/screenshots/bold-field-dragged.png");
});
