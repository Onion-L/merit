import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { toBackup } from "./domain/backup";
import { densityPresets, readabilityLimits, templateIds, uid } from "./domain/resume";
import type { Resume } from "./domain/resume";
import { bulletRich, emptyRich, legacyRich, plainRich, textOf } from "./domain/rich";
import type { RichRun, RichText } from "./domain/rich";
import { toMarkdown } from "./platform/markdown";
import { decodePng } from "./platform/png";
import { photoFrom } from "./platform/portrait";
import { createSampleResume } from "./domain/sample";
import { imageOf, pageWith } from "./testing/files";
import { withFiles } from "./testing/picker";

const LIBRARY_KEY = "merit.library.v1";

const CHINESE = JSON.stringify({ language: "zh", appearance: "system", autoSave: true });
const BY_HAND = JSON.stringify({ language: "zh", appearance: "system" });

async function start(storage: Record<string, string> = {}, platform: "macos" | "web" = "macos") {
  const app = await open("../App.tsx", { width: 1440, height: 900, platform, storage: { "merit.settings.v1": CHINESE, ...storage } });
  await app.waitUntil(() => app.shows("id:app-header") && app.texts().length > 6 && app.storage()[LIBRARY_KEY] !== undefined, { timeout: 10000 });
  return app;
}

async function choose(app: App, trigger: string, item: string) {
  await app.press(trigger);
  await app.waitUntil(() => app.shows(`id:${trigger.replace(/^id:/, "")}-${item}`), { timeout: 3000 });
  await app.press(`id:${trigger.replace(/^id:/, "")}-${item}`);
}

type Saved = ReturnType<typeof createSampleResume>[];
const saved = (app: App): Saved => JSON.parse(app.storage()[LIBRARY_KEY] ?? "{}").resumes ?? [];

const settled = (app: App, condition: () => boolean) => app.waitUntil(condition, { timeout: 6000 });

async function write(app: App, selector: string, text: string) {
  await app.clear(selector);
  await app.type(selector, text);
}

async function leaveField(app: App) {
  await app.keyboard.press("escape");
}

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
  await settled(app, () => saved(app).length === 1);
});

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
  const strip = app.layout("id:app-tab-strip")!;
  const last = app.layout("id:settings")!;
  const left = app.layout("id:tab-library")!.x - strip.x;
  const right = strip.x + strip.width - (last.x + last.width);
  expect(left).toBeGreaterThanOrEqual(12);
  expect(right).toBeGreaterThanOrEqual(12);
  const surface = app.viewStyle("id:app-header")?.backgroundColor;
  for (const row of ["app-title-bar", "app-tab-strip"]) {
    if (app.shows(`id:${row}`)) expect(app.viewStyle(`id:${row}`)?.backgroundColor ?? surface).toBe(surface);
  }
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  clearOfTheStrip(app, ["tab-library", "undo", "redo", "export", "settings"]);
});

test("a resume with a long name has a tab that is cut short, and the actions keep their room", async () => {
  const long = { ...createSampleResume(), id: "long", name: "Alexandra Montgomery — Senior Product Designer — Resume (Copy) 3" };
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [long] }) });
  await app.press(`text:${long.name}`);
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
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
  await app.setViewport(1024, 680);
  await app.waitUntil(() => app.layout("id:app-tab-strip")!.width === 1024, { timeout: 5000 });
  inARow([...tabs, "export", "settings"], 1024);
});

test("a menu that shows an icon alone shows the icon it was given", async () => {
  const app = await start();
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
  expect(app.texts()).toContain("未保存");
  expect(app.shows(`id:tab-${id}-unsaved`)).toBe(true);
  expect(saved(app)[0].basics.name).toBe(before);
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

test("the window's close saves what was kept and hides it until the Dock asks for it again", async () => {
  const app = await open("./testing/ExitCases.tsx", {
    platform: "macos",
    width: 1440,
    height: 900,
    storage: { "merit.settings.v1": BY_HAND },
  });
  await settled(app, () => saved(app).length === 1);
  await openSample(app);
  await write(app, "id:input-basics-name", "Sam Taylor II");
  expect(app.texts()).toContain("未保存");
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  const graphical = await draws(app);
  const window = app.window("main");
  if (graphical) await app.keyboard.press("f5");
  else await window.pressClose();
  await settled(app, () => saved(app)[0]?.basics.name === "Sam Taylor II");
  await settled(app, () => graphical ? app.storage()["window-state"] === "hidden" : window.state()?.visible === false);
  if (graphical) await app.keyboard.press("f6");
  else await app.reopen();
  await settled(app, () => graphical ? app.storage()["window-state"] === "focused" : window.state()?.visible === true);
  expect(graphical ? app.storage()["desktop-quit"] === "allowed" : app.quit()).toBe(false);
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor II");
  if (graphical) await app.keyboard.press("f7");
  else await app.quitRequest();
  await settled(app, () => graphical ? app.storage()["desktop-quit"] === "allowed" : app.quit());
  if (graphical && app.shows("id:app-title-bar")) {
    await write(app, "id:input-basics-name", "Sam Taylor III");
    await window.pressClose();
    await settled(app, () => saved(app)[0]?.basics.name === "Sam Taylor III" && window.state()?.visible === false);
  }
});

test("a change in the form shows on the page at once, can be taken back, and is saved by itself", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor");
  await write(app, "id:input-basics-name", "Sam Taylor II");
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor II");
  await app.waitUntil(() => app.texts().includes("Sam Taylor II"), { timeout: 3000 });
  await leaveField(app);
  await app.press("id:undo");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor", { timeout: 3000 });
  await app.press("id:redo");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor II", { timeout: 3000 });
  await settled(app, () => saved(app)[0]?.basics.name === "Sam Taylor II");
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
  await write(app, "id:input-basics-name", "Sam Taylor II");
  await close();
  expect(app.texts()).toContain("保存对“Sam Taylor — Resume”的更改？");
  await app.press("id:confirm-cancel");
  await app.waitUntil(() => !app.shows("id:confirm"), { timeout: 3000 });
  expect(app.shows(`id:tab-${id}`)).toBe(true);
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor II");
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  await close();
  await app.press("id:confirm-aside");
  await app.waitUntil(() => !app.shows(`id:tab-${id}`), { timeout: 3000 });
  expect(app.texts()).not.toContain("Sam Taylor II");
  await openSample();
  expect(app.value("id:input-basics-name")).toBe("Sam Taylor");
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
  await leaveField(app);
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-unsaved"), { timeout: 4000 });
  expect(app.texts()).toContain("1 份简历有未保存的修改");
  expect(app.shows(`id:resume-${id}-unsaved`)).toBe(true);
  await app.press("id:view-list");
  await app.waitUntil(() => app.shows("id:resume-list"), { timeout: 3000 });
  expect(app.shows(`id:resume-${id}-unsaved`)).toBe(true);
  await app.press("id:library-new");
  await app.waitUntil(() => app.shows("id:library-new-blank"), { timeout: 3000 });
  await app.press("id:library-new-blank");
  await settled(app, () => saved(app).length === 2);
  expect(saved(app).find((resume) => resume.id === id)?.basics.name).toBe("Sam Taylor");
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
  expect(app.texts()).not.toContain("学校名称");
  const id = saved(app)[0].education[before].id;
  await app.type(`id:input-${id}-school`, "Test University");
  await settled(app, () => saved(app)[0].education.some((entry) => entry.id === id && entry.school === "Test University"));
  expect(app.texts()).toContain("Test University");
  const beforeId = saved(app)[0].education[before - 1].id;
  await dragEntryBefore(app, id, beforeId);
  await settled(app, () => saved(app)[0].education[before - 1].id === id);
  await app.press(`id:entry-${id}-remove`);
  await settled(app, () => saved(app)[0].education.length === before);
  expect(app.texts()).not.toContain("Test University");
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
  const written = saved(app)[0];
  for (const template of ["compact-career", "modern-header", "asymmetric-sidebar"] as const) {
    await app.press(`id:template-option-${template}`);
    await settled(app, () => saved(app)[0].template === template);
    expect(saved(app)[0].basics.name).toBe("Sam Taylor");
    expect(saved(app)[0].work.length).toBe(2);
    expect(saved(app)[0].summary).toEqual(written.summary);
    expect(saved(app)[0].sectionOrder).toEqual(written.sectionOrder);
    expect(saved(app)[0].custom).toEqual(written.custom);
  }
  await app.clear("id:setting-accent-hex");
  await app.type("id:setting-accent-hex", "#2563EB");
  await app.waitUntil(() => app.shows("id:apply-accent"), { timeout: 3000 });
  await app.press("id:apply-accent");
  await settled(app, () => saved(app)[0].style.accent.toLowerCase() === "#2563eb");
  await app.clear("id:setting-leading");
  await app.type("id:setting-leading", "1.7");
  await settled(app, () => saved(app)[0].style.lineHeight === 1.7);
});

test("the style offers three densities: one sets the size, the leading, the section spacing and the margins at once, stays lit while each is less than 15% off its own, and undoes in one step", async () => {
  const app = await start();
  await openSample(app);
  const lit = (density: string) => app.accessibility(`id:setting-density-${density}`)?.selected;
  const lights = () => [lit("loose"), lit("standard"), lit("compact")];
  for (const word of ["排版密度", "宽松", "标准", "紧凑"]) expect(app.texts()).toContain(word);
  expect(lights()).toEqual([false, true, false]);
  const sample = createSampleResume().style;
  const head = () => app.layout("id:block-basics-section")!.y;
  const headBefore = head();
  await app.press("id:setting-density-loose");
  await settled(app, () => saved(app)[0].style.fontSize === densityPresets.loose.fontSize);
  const loose = { font: sample.font, accent: sample.accent, ...densityPresets.loose };
  expect(saved(app)[0].style).toEqual(loose);
  expect([app.value("id:setting-size"), app.value("id:setting-leading"), app.value("id:setting-gap"), app.value("id:setting-margins")]).toEqual(["12", "1.5", "20", "25.0"]);
  expect(lights()).toEqual([true, false, false]);
  await app.waitUntil(() => head() > headBefore, { timeout: 3000 });
  await app.press("id:setting-density-loose");
  await app.press("id:undo");
  await settled(app, () => saved(app)[0].style.fontSize === sample.fontSize);
  expect(saved(app)[0].style).toEqual(sample);
  expect(lights()).toEqual([false, true, false]);
  await app.press("id:redo");
  await settled(app, () => saved(app)[0].style.fontSize === densityPresets.loose.fontSize);
  expect(saved(app)[0].style).toEqual(loose);
  const gap = async (value: number) => {
    await app.clear("id:setting-gap");
    await app.type("id:setting-gap", String(value));
    await settled(app, () => saved(app)[0].style.sectionGap === value);
  };
  await gap(22);
  expect(lights()).toEqual([true, false, false]);
  await gap(23);
  expect(lights()).toEqual([false, false, false]);
  await gap(20);
  expect(lights()).toEqual([true, false, false]);
  await gap(22);
  await app.press("id:setting-density-loose");
  await settled(app, () => saved(app)[0].style.sectionGap === densityPresets.loose.sectionGap);
  expect(app.value("id:setting-gap")).toBe("20");
  await gap(22);
  await app.press("id:setting-density-compact");
  await settled(app, () => saved(app)[0].style.sectionGap === densityPresets.compact.sectionGap);
  expect([app.value("id:setting-size"), app.value("id:setting-leading"), app.value("id:setting-gap"), app.value("id:setting-margins")]).toEqual(["10", "1.3", "10", "15.0"]);
  expect(lights()).toEqual([false, false, true]);
});

test("the basics panel gives email and website the full row and keeps name and phone inline", async () => {
  const app = await start();
  await openSample(app);
  await app.drag("label:内容栏宽度", { x: -1200 });
  for (const [key, label] of [["email", "邮箱"], ["website", "网站或社交链接"], ["name", "姓名"], ["phone", "电话"]]) {
    const row = app.layout(`id:field-basics-${key}`)!;
    const title = app.layout(`id:field-basics-${key} >> text:${label}`)!;
    const input = app.layout(`id:input-basics-${key}`)!;
    if (key === "email" || key === "website") {
      expect(input.y).toBeGreaterThanOrEqual(title.y + title.height);
      expect(input.x).toBe(title.x);
      expect(input.width).toBeGreaterThanOrEqual(row.width - 24);
    } else {
      expect(input.x).toBeGreaterThanOrEqual(title.x + title.width);
      expect(input.y).toBeLessThan(title.y + title.height);
    }
  }
});

test("the narrow template picker reserves two lines for every English name", async () => {
  const app = await start({ "merit.settings.v1": JSON.stringify({ language: "en", appearance: "system", autoSave: true }) });
  await app.setViewport(1200, 900);
  await app.waitUntil(() => app.layout("id:app")?.width === 1200);
  await app.press("text:Sam Taylor — Resume");
  await app.waitFor("id:template-picker");
  for (const id of templateIds) {
    const option = `id:template-option-${id}`;
    const name = app.accessibility(option)!.label!;
    const button = app.layout(option)!;
    const label = app.layout(`${option} >> text:${name}`)!;
    expect(label.height).toBeGreaterThanOrEqual(32);
    expect(label.y + label.height).toBeLessThanOrEqual(button.y + button.height + 0.5);
    expect(label.width).toBeLessThanOrEqual(button.width);
  }
});

test("the density segments fit inside the narrow medium inspector in English without clipping", async () => {
  const app = await start({ "merit.settings.v1": JSON.stringify({ language: "en", appearance: "system", autoSave: true }) });
  await app.setViewport(1200, 900);
  await app.waitUntil(() => Math.abs((app.layout("id:app")?.width ?? 0) - 1200) < 1, { timeout: 3000 });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("Export"), { timeout: 5000 });
  expect(app.layout("id:right-column")?.width).toBe(268);
  const rowBox = app.layout("id:row-density")!;
  for (const id of ["loose", "standard", "compact"]) {
    const seg = app.layout(`id:setting-density-${id}`)!;
    expect(seg.x).toBeGreaterThanOrEqual(rowBox.x);
    expect(seg.x + seg.width).toBeLessThanOrEqual(rowBox.x + rowBox.width);
    expect(seg.height).toBeLessThanOrEqual(rowBox.height);
  }
});

test("both new-resume menus offer every template, and choosing one opens a blank resume in its style", async () => {
  const app = await start();
  await choose(app, "id:new-tab", "template");
  await app.waitUntil(() => app.shows("id:template-chooser"), { timeout: 5000 });
  for (const template of templateIds) expect(app.shows(`id:choose-${template}`)).toBe(true);
  for (const said of ["紧凑校招", "单栏高密度、页眉分明，一页装下更多内容。", "现代页眉", "页眉强调清晰，正文单栏流畅，投递系统易解析。", "非对称侧栏", "左窄栏放联系与技能，右主栏聚焦经历，内容不多也显得饱满。"]) {
    expect(app.texts()).toContain(said);
  }
  expect(app.shows("id:template-chooser-scroll")).toBe(true);
  await app.scroll("id:template-chooser-scroll", 600);
  await escapeCloses(app, "id:template-chooser");

  await choose(app, "id:library-new", "template");
  await app.waitUntil(() => app.shows("id:choose-serif"), { timeout: 5000 });
  await app.press("id:choose-serif");
  await settled(app, () => saved(app).some((resume) => resume.template === "serif"));
  const created = saved(app).find((resume) => resume.template === "serif")!;
  await app.waitUntil(() => app.shows(`id:tab-${created.id}`) && app.shows("id:input-basics-name"), { timeout: 5000 });
  expect(app.value("id:input-basics-name")).toBe("");
  expect(created.work).toEqual([]);
  expect(textOf(created.summary)).toBe("");
  expect(created.style.font).toBe("georgia");
  expect(created.style.accent).toBe("#2F5D50");
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 4000 });
  await choose(app, "id:library-new", "template");
  await app.waitUntil(() => app.shows("id:choose-asymmetric-sidebar"), { timeout: 5000 });
  await app.press("id:choose-asymmetric-sidebar");
  await settled(app, () => saved(app).some((resume) => resume.template === "asymmetric-sidebar"));
  const asymmetric = saved(app).find((resume) => resume.template === "asymmetric-sidebar")!;
  expect(asymmetric.style.font).toBe("avenir");
  expect(asymmetric.style.accent).toBe("#4F46E5");
});

test("the chooser names the general templates in English too", async () => {
  const app = await start({ "merit.settings.v1": JSON.stringify({ language: "en", appearance: "system", autoSave: true }) });
  await choose(app, "id:library-new", "template");
  await app.waitUntil(() => app.shows("id:template-chooser"), { timeout: 5000 });
  for (const said of ["Compact Career", "A dense single column that fits more on one page.", "Modern Header", "A clear head over an even, single flow.", "Asymmetric", "A narrow column of contacts and skills beside your experience."]) {
    expect(app.texts()).toContain(said);
  }
  await escapeCloses(app, "id:template-chooser");
});

test("a resume is started, named again, copied and deleted, and a deletion can be taken back", async () => {
  const app = await start();
  await choose(app, "id:library-new", "blank");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  expect(saved(app).length).toBe(2);
  const blank = saved(app).find((resume) => resume.basics.name === "")!;
  expect(app.texts()).toContain(blank.name);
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
  expect(app.texts()).toContain("删除后，可在提示消失前撤销。");
  await app.press("id:confirm-ok");
  await settled(app, () => saved(app).length === 2);
  expect(app.texts().some((text) => text.startsWith("已删除"))).toBe(true);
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
  await app.waitUntil(() => app.shows(`id:entry-${id}-toggle`), { timeout: 3000 });
  await app.waitUntil(() => app.shows(`id:input-${id}-company`), { timeout: 3000 });
  expect(app.value(`id:input-${id}-company`)).toBe("Northwind Studio");
});

test("a link on the preview opens its address over the editable block", async () => {
  const resume = createSampleResume();
  const address = "https://example.com/guide";
  resume.summary = [{ runs: [{ text: "Read the guide", link: address }] }];
  const app = await start({ [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes: [resume] }) });
  await openSample(app);
  await app.waitUntil(() => app.shows("label:Read the guide"), { timeout: 3000 });
  expect(app.accessibility("label:Read the guide")?.role).toBe("link");
  await app.press("label:Read the guide");
  expect(app.openedUrls()).toEqual([address]);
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
  await app.press("id:tab-second");
  await app.waitUntil(() => app.value("id:input-basics-name") === "Second Person", { timeout: 3000 });
  expect(app.enabled("id:redo")).toBe(false);
  expect(app.enabled("id:undo")).toBe(false);
  await write(app, "id:input-basics-name", "Second Person II");
  await app.waitUntil(() => app.enabled("id:undo"), { timeout: 3000 });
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
  expect(app.texts()).toContain("已有同名简历，请换一个名称。");
  await app.keyboard.press("enter");
  await app.wait(300);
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
  const backup = toBackup(createSampleResume());
  const grace = { name: "Grace.json", type: "application/json", data: new TextEncoder().encode(backup.replaceAll("Sam Taylor", "Grace Hopper")) };
  const app = await withFiles([
    grace,
    grace,
    { name: "old.doc", type: "application/msword", data: new Uint8Array([1, 2, 3]) },
    { name: "scan.pdf", type: "application/pdf", data: new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF") },
    { name: "王小明-简历.md", type: "text/markdown", data: new TextEncoder().encode("# 王小明\n\n产品设计师 · 北京 · xm@example.com\n\n## 工作经历\n\n### 某公司 · 产品经理\n2020.01 – 至今\n- 做了三年产品\n\n## 技能\n- Figma — 精通\n") },
  ]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-dialog"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 });
  await settled(app, () => saved(app).length === 2);
  expect(saved(app).some((resume) => resume.name === "Grace Hopper — Resume")).toBe(true);
  const back = async () => {
    await app.press("id:tab-library");
    await app.waitUntil(() => !app.shows("id:export"), { timeout: 4000 });
  };
  await back();
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => saved(app).length === 3, { timeout: 6000 });
  const graces = saved(app).filter((resume) => resume.name.startsWith("Grace Hopper — Resume"));
  expect(graces.length).toBe(2);
  expect(new Set(graces.map((resume) => resume.id)).size).toBe(2);
  await back();
  const before = app.storage()[LIBRARY_KEY];
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("无法导入这个文件"), { timeout: 6000 });
  expect(app.texts()).toContain("只支持文本型 PDF、DOCX、Markdown 和 JSON 备份文件。");
  expect(app.storage()[LIBRARY_KEY]).toBe(before);
  await app.press("id:import-again");
  await app.waitUntil(() => app.texts().includes("没有读到文字"), { timeout: 6000 });
  expect(app.storage()[LIBRARY_KEY]).toBe(before);
  await app.press("id:import-failed-cancel");
  await app.waitUntil(() => !app.shows("id:import-dialog"), { timeout: 3000 });
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 });
  await settled(app, () => saved(app).length === 4);
  const imported = saved(app).find((resume) => resume.name === "王小明-简历");
  expect(imported?.basics.name).toBe("王小明");
  expect(imported?.work[0].company).toBe("某公司");
  expect(imported?.work[0].description).toEqual(bulletRich(["做了三年产品"]));
  expect(imported?.skills).toEqual(bulletRich(["Figma — 精通"]));
}, 60000);

test("the picker refuses imports over 20 MiB and the library stays as it was", async () => {
  const limit = 20 * 1024 * 1024;
  const app = await withFiles([{ name: "large.md", type: "text/markdown", size: limit + 1 }]);
  const before = app.storage()[LIBRARY_KEY];
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("文件太大了。"), { timeout: 6000 });
  expect(Number(app.storage()["maximum-size"])).toBe(limit);
  expect(app.storage()[LIBRARY_KEY]).toBe(before);
  expect(saved(app).length).toBe(1);
});

test("a PDF's portrait comes in with its words as the resume's photo", async () => {
  const app = await withFiles([{ name: "Ada.pdf", type: "application/pdf", data: pageWith(imageOf(5, 6, 8, (x, y) => [40 * x, 30 * y, 120])) }]);
  await app.press("id:import");
  await app.waitUntil(() => app.shows("id:import-pick"), { timeout: 3000 });
  await app.press("id:import-pick");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 6000 });
  await settled(app, () => saved(app).length === 2);
  const ada = saved(app).find((resume) => resume.basics.name === "Ada Lovelace");
  expect(ada?.basics.avatar?.startsWith("data:image/")).toBe(true);
  app.dispose();
});

test("the photo's switch stands in the inspector, and hides and shows the photo", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  expect(app.shows("id:avatar-toggle")).toBe(false);
  expect(app.shows("id:setting-avatar")).toBe(true);
  expect(app.enabled("id:setting-avatar")).toBe(true);
  await app.press("id:setting-avatar");
  await settled(app, () => saved(app)[0].basics.showAvatar === false);
  expect(saved(app)[0].basics.avatar?.startsWith("data:image/")).toBe(true);
  await app.press("id:setting-avatar");
  await settled(app, () => saved(app)[0].basics.showAvatar === true);
  app.dispose();
});

test("without a photo the inspector's switch stands dimmed", async () => {
  const sample = createSampleResume();
  const bare = { ...sample, id: "bare", name: "No Photo — Resume", basics: { ...sample.basics, avatar: null } };
  const app = await start({ [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes: [bare] }) });
  await app.press("text:No Photo — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  expect(app.shows("id:avatar-toggle")).toBe(false);
  expect(app.enabled("id:setting-avatar")).toBe(false);
  app.dispose();
});

test("switching templates keeps the photo and what its resume says of showing it", async () => {
  const app = await start();
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await app.press("id:setting-avatar");
  await settled(app, () => saved(app)[0].basics.showAvatar === false);
  await app.press("id:template-option-serif");
  await settled(app, () => saved(app)[0].template === "serif");
  expect(saved(app)[0].basics.avatar?.startsWith("data:image/")).toBe(true);
  expect(saved(app)[0].basics.showAvatar).toBe(false);
  await app.press("id:template-option-classic");
  await settled(app, () => saved(app)[0].template === "classic");
  expect(saved(app)[0].basics.avatar?.startsWith("data:image/")).toBe(true);
  app.dispose();
});

test("a photo picked while its switch is off comes in shown, and one undo takes the pick whole back", async () => {
  const photo = await photoFrom({ kind: "pixels", width: 1, height: 1, rgba: Uint8Array.of(65, 90, 130, 255) });
  const data = Uint8Array.from(atob(photo!.split(",")[1]), (char) => char.charCodeAt(0));
  const app = await withFiles([{ name: "photo.png", type: "image/png", data }]);
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await app.press("id:setting-avatar");
  await settled(app, () => saved(app)[0].basics.showAvatar === false);
  const was = saved(app)[0].basics.avatar;
  await app.press("id:change-avatar-text");
  await settled(app, () => saved(app)[0].basics.avatar === photo);
  expect(saved(app)[0].basics.showAvatar).toBe(true);
  await app.press("id:undo");
  await settled(app, () => saved(app)[0].basics.avatar === was);
  expect(saved(app)[0].basics.showAvatar).toBe(false);
  app.dispose();
});

test("the preview is dark while the app is, and turns back with it", async () => {
  const app = await start({ "merit.settings.v1": JSON.stringify({ language: "zh", appearance: "dark" }) });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  const paperAt = async (): Promise<[number, number, number] | null> => {
    let image: Uint8Array;
    try {
      image = await app.screenshot();
    } catch (error) {
      if (String(error).includes("screenshot needs a real platform")) return null;
      throw error;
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
  expect(screen[0] + screen[1] + screen[2]).toBeLessThan(200);
  await app.press("id:settings");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await app.press("id:appearance-light");
  await app.press("id:settings");
  let light = false;
  for (let at = 0; at < 20 && !light; at++) {
    await new Promise((done) => setTimeout(done, 200));
    const rgb = await paperAt();
    light = rgb !== null && rgb[0] + rgb[1] + rgb[2] > 700;
  }
  expect(light).toBe(true);
  await app.press("id:settings");
});

async function exporting(scenario: "default" | "desktop" | "retry" = "default") {
  const app = await open("./testing/ExportCases.tsx", {
    width: 1440,
    height: 900,
    platform: scenario === "retry" ? "web" : "macos",
    storage: { "merit.settings.v1": CHINESE, "export-case": scenario },
  });
  await settled(app, () => saved(app).length === 1 && app.shows("id:app-header"));
  return app;
}

test("exporting names the file and says whether it was saved or handed to the browser", async () => {
  const app = await exporting();
  const before = app.storage()[LIBRARY_KEY];
  await openSample(app);
  const desktop = app.shows("id:app-title-bar");
  await app.press("id:export");
  await settled(app, () => app.shows("id:export-json"));
  await app.press("id:export-json");
  await settled(app, () => !app.shows("id:export-dialog") && app.texts().includes("已导出"));
  expect(app.texts()).toContain(desktop ? "Sam Taylor — Resume.json 已保存。" : "Sam Taylor — Resume.json 已交给浏览器下载。");
  const requests = JSON.parse(app.storage()[desktop ? "panel-requests" : "download-requests"] ?? "[]");
  expect(requests.length).toBe(1);
  const text = desktop ? requests[0][0].text : new TextDecoder().decode(Uint8Array.from(atob(requests[0].base64), (char) => char.charCodeAt(0)));
  expect(JSON.parse(text)).toEqual({ format: "merit-resume", version: 1, resume: saved(app)[0] });
  expect(app.storage()[LIBRARY_KEY]).toBe(before);
});

test("a desktop export goes through the save panel, and a cancelled panel writes nothing", async () => {
  const app = await exporting("desktop");
  const asked = (): { name: string; text: string }[][] => JSON.parse(app.storage()["panel-requests"] ?? "[]");
  await openSample(app);
  await app.press("id:export");
  await app.waitUntil(() => app.shows("id:export-json"), { timeout: 3000 });
  await app.press("id:export-json");
  await app.waitUntil(() => app.texts().includes("Sam Taylor — Resume.json 已保存。"), { timeout: 8000 });
  expect(app.shows("id:export-dialog")).toBe(false);
  expect(app.shows("id:toast-action-1")).toBe(false);
  expect(asked().length).toBe(1);
  expect(asked()[0][0].name).toBe("Sam Taylor — Resume.json");
  expect(JSON.parse(asked()[0][0].text)).toEqual({ format: "merit-resume", version: 1, resume: saved(app)[0] });
  await app.press("id:export");
  await app.waitUntil(() => app.shows("id:export-json"), { timeout: 3000 });
  await app.press("id:export-json");
  await app.waitUntil(() => !app.shows("id:export-dialog"), { timeout: 3000 });
  expect(asked().length).toBe(2);
  expect(asked()[1]).toEqual(asked()[0]);
  expect(app.texts().filter((text) => text === "已导出").length).toBe(1);
  expect(app.texts().includes("导出失败")).toBe(false);
});

test("a failed browser download can be retried with the same backup and no changes to the library", async () => {
  const app = await exporting("retry");
  const before = app.storage()[LIBRARY_KEY];
  const [resume] = saved(app);
  await openSample(app);
  await app.press("id:export");
  await app.waitUntil(() => app.shows("id:export-json"), { timeout: 3000 });
  await app.press("id:export-json");
  await app.waitUntil(() => app.shows("id:export-failed"), { timeout: 6000 });
  expect(app.texts()).toContain("没有生成任何文件，简历本身没有受影响。");
  expect(app.storage()[LIBRARY_KEY]).toBe(before);

  await app.press("id:export-retry");
  await app.waitUntil(() => !app.shows("id:export-dialog") && app.texts().includes("已导出"), { timeout: 6000 });
  const downloads = JSON.parse(app.storage()["download-requests"] ?? "[]");
  expect(downloads.length).toBe(2);
  expect(downloads[1]).toEqual(downloads[0]);
  const request = downloads[1] as { name: string; type: string; base64: string };
  expect(request.name).toBe("Sam Taylor — Resume.json");
  expect(request.type).toBe("application/json");
  const bytes = Uint8Array.from(atob(request.base64), (char) => char.charCodeAt(0));
  expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual({ format: "merit-resume", version: 1, resume });
  expect(app.storage()[LIBRARY_KEY]).toBe(before);
});

async function openSample(app: App) {
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
}

async function dragEntryBefore(app: App, id: string, before: string) {
  const grip = app.layout(`id:entry-${id}-grip`)!;
  const row = app.layout(`id:entry-${before}`)!;
  await app.drag(`id:entry-${id}-grip`, { y: row.y + 4 - (grip.y + grip.height / 2) });
}

function above(app: App, first: string, second: string): boolean {
  const a = app.layout(`id:${first}`);
  const b = app.layout(`id:${second}`);
  return a !== null && b !== null && a.y < b.y;
}

function within(app: App, id: string, container: string): boolean {
  const box = app.layout(`id:${container}`);
  const inner = app.layout(`id:${id}`);
  return box !== null && inner !== null && inner.y >= box.y - 1 && inner.y < box.y + box.height;
}

test("a section is dragged by its title to another place: the page, the panel and what is saved follow, and the move can be taken back", async () => {
  const app = await start();
  await openSample(app);
  const order = () => saved(app)[0].sectionOrder;
  expect(order()).toEqual(["summary", "work", "education", "projects", "skills", "certificates", "languages"]);
  expect(above(app, "block-work-section", "block-education-section")).toBe(true);
  expect(above(app, "section-work", "section-education")).toBe(true);
  const grip = app.layout("id:section-work-grip")!;
  const education = app.layout("id:section-education")!;
  expect(app.shows("id:section-education")).toBe(true);
  await app.drag("id:section-work-grip", { y: education.y + education.height / 2 + 6 - (grip.y + grip.height / 2) });
  await settled(app, () => order()[2] === "work");
  expect(order()).toEqual(["summary", "education", "work", "projects", "skills", "certificates", "languages"]);
  await app.waitUntil(() => above(app, "block-education-section", "block-work-section") && above(app, "section-education", "section-work"), { timeout: 3000 });
  const resume = saved(app)[0];
  expect(resume.hidden).toEqual([]);
  expect(resume.sectionTitles).toEqual({});
  expect(resume.basics.name).toBe("Sam Taylor");
  expect(resume.work.map((job) => job.company)).toEqual(["Northwind Studio", "Fabrikam Labs"]);
  await app.press("id:undo");
  await settled(app, () => order()[1] === "work");
  await app.waitUntil(() => above(app, "block-work-section", "block-education-section"), { timeout: 3000 });
});

test("while a section is dragged its title floats off the list, and letting go where it was moves nothing", async () => {
  const app = await start();
  await openSample(app);
  const grip = "id:section-work-grip";
  if (await draws(app)) {
    const before = app.layout("id:section-work")!;
    await app.drag(grip, { y: 40 });
    expect(app.layout("id:section-work")!.y).toBe(before.y);
  } else {
    await app.dragAndHold(grip, { y: 40 });
    const title = app.layout("id:section-work")!;
    const ghost = app.layout("id:section-ghost")!;
    expect(ghost.x).toBe(title.x);
    expect(Math.round(ghost.width)).toBe(title.width);
    expect(ghost.y).toBe(title.y);
    expect(app.layout("id:section-ring")).toBe(null);
    expect(app.layout("id:section-line")).toBe(null);
    await app.drop();
  }
  await app.waitUntil(() => !app.shows("id:section-ghost"), { timeout: 3000 });
  await settled(app, () => saved(app)[0].sectionOrder[1] === "work");
});

test("a section is hidden from its title and shown again: the page leaves it out while its records stay", async () => {
  const app = await start();
  await openSample(app);
  expect(app.shows("id:block-skills-section")).toBe(true);
  await app.press("id:section-skills-eye");
  await settled(app, () => saved(app)[0].hidden.includes("skills"));
  await app.waitUntil(() => !app.shows("id:block-skills-section"), { timeout: 3000 });
  expect(app.texts()).toContain("已隐藏");
  expect(saved(app)[0].skills).toEqual(createSampleResume().skills);
  await app.press("id:section-skills-eye");
  await settled(app, () => saved(app)[0].hidden.length === 0);
  await app.waitUntil(() => app.shows("id:block-skills-section"), { timeout: 3000 });
  await app.waitUntil(() => !app.texts().includes("已隐藏"), { timeout: 3000 });
});

test("a section's count stands at the right end of its title row, and gives way to its tools when the pointer is on the row or the keyboard's focus is on them", async () => {
  const app = await start();
  await openSample(app);
  const shown = (id: string) => app.viewStyle(`id:${id}`)?.effectiveOpacity;
  const rightEnd = (id: string) => {
    const box = app.layout(`id:${id}`)!;
    return box.x + box.width;
  };
  expect(Math.abs(rightEnd("section-work-count") - rightEnd("section-work-grip")) < 0.6 ? "at the right end" : `the count ends at ${rightEnd("section-work-count")}, the grip at ${rightEnd("section-work-grip")}`).toBe("at the right end");
  expect([shown("section-work-count"), shown("section-work-eye"), shown("section-work-grip")]).toEqual([1, 0, 0]);
  await app.hover("id:section-work");
  await settled(app, () => shown("section-work-grip") === 1);
  expect([shown("section-work-count"), shown("section-work-eye")]).toEqual([0, 1]);
  await app.hover("id:app-header");
  await settled(app, () => shown("section-work-count") === 1);
  expect([shown("section-work-eye"), shown("section-work-grip")]).toEqual([0, 0]);
  await app.press("id:section-work-grip");
  const keepsFocus = await settled(app, () => shown("section-work-eye") === 1).then(
    () => true,
    () => false,
  );
  if (keepsFocus) expect(shown("section-work-count")).toBe(0);
  await app.press("id:section-skills-eye");
  await settled(app, () => saved(app)[0].hidden.includes("skills"));
  expect(app.texts()).toContain("已隐藏");
  expect(Math.abs(rightEnd("section-skills-count") - rightEnd("section-skills-grip")) < 0.6 ? "at the right end" : `the mark ends at ${rightEnd("section-skills-count")}`).toBe("at the right end");
  if (keepsFocus) {
    await settled(app, () => shown("section-skills-eye") === 1);
    expect(shown("section-skills-count")).toBe(0);
    await app.press("id:section-work-grip");
    await settled(app, () => shown("section-skills-count") === 1);
    expect(shown("section-skills-eye")).toBe(0);
  } else {
    expect(shown("section-skills-count")).toBe(1);
  }
  await app.press("id:section-skills-eye");
  await settled(app, () => saved(app)[0].hidden.length === 0);
  await app.waitUntil(() => !app.texts().includes("已隐藏"), { timeout: 3000 });
});

test("the head's extras are added, written, moved and taken out in the panel, and four of them leave no way to add another", async () => {
  const app = await start();
  await openSample(app);
  const extras = () => saved(app)[0].basics.extras;
  expect(extras()).toEqual([]);
  await app.press("id:add-basics-extra");
  await settled(app, () => extras().length === 1);
  const first = extras()[0].id;
  await write(app, `id:input-extra-${first}-label`, "微信");
  await write(app, `id:input-extra-${first}-value`, "wx_12345");
  await settled(app, () => extras()[0].label === "微信" && extras()[0].value === "wx_12345");
  await app.press("id:add-basics-extra");
  await settled(app, () => extras().length === 2);
  const second = extras()[1].id;
  await choose(app, `extra-${first}-menu`, "down");
  await settled(app, () => extras().map((extra) => extra.id).join(",") === `${second},${first}`);
  await choose(app, `extra-${first}-menu`, "remove");
  await settled(app, () => extras().map((extra) => extra.id).join(",") === `${second}`);
  await leaveField(app);
  await app.press("id:undo");
  await settled(app, () => extras().map((extra) => extra.id).join(",") === `${second},${first}`);
  await app.press("id:add-basics-extra");
  await app.press("id:add-basics-extra");
  await settled(app, () => extras().length === 4);
  await app.waitUntil(() => !app.shows("id:add-basics-extra"), { timeout: 3000 });
  expect(app.texts()).toContain("已达到最大条数");
});

test("a section is named again on its title: the panel and the page print the new name, and an empty name gives the section its own back", async () => {
  const app = await start();
  await openSample(app);
  await app.press("id:section-work-rename");
  await app.waitUntil(() => app.shows("id:section-work-name"), { timeout: 3000 });
  expect(app.value("id:section-work-name")).toBe("");
  await write(app, "id:section-work-name", "实习经历");
  await app.keyboard.press("enter");
  await settled(app, () => saved(app)[0].sectionTitles.work === "实习经历");
  await app.waitUntil(() => !app.shows("id:section-work-name"), { timeout: 3000 });
  await app.waitUntil(() => app.texts().filter((text) => text === "实习经历").length >= 2, { timeout: 3000 });
  expect(app.accessibility(`id:block-work-section`)?.label).toBe("实习经历");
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
  await app.drag("label:内容栏宽度", { x: 1200 });
  const widest = app.layout("id:left-column")!.width;
  expect(widest).toBeLessThanOrEqual(480);
  expect(widest).toBeGreaterThan(before);
  await app.drag("label:内容栏宽度", { x: -1200 });
  expect(app.layout("id:left-column")!.width).toBeGreaterThanOrEqual(220);
  expect(app.layout("id:preview-column")!.width).toBeGreaterThan(200);
});

test("the editor opens with the inspector width for the window's medium or wide layout", async () => {
  for (const [width, inspector] of [[1200, 268], [1360, 300]]) {
    const app = await start();
    await app.setViewport(width, 900);
    await app.waitUntil(() => Math.abs((app.layout("id:app")?.width ?? 0) - width) < 1, { timeout: 3000 });
    await openSample(app);
    expect(app.layout("id:right-column")?.width).toBe(inspector);
    app.dispose();
  }
});

test("a tab keeps its zoom, field width and folds through tab switches and a compact window", async () => {
  const app = await start();
  await openSample(app);
  const resume = saved(app)[0];
  const work = resume.work[0].id;
  await app.press("id:section-work-toggle");
  await app.waitUntil(() => !app.shows(`id:entry-${work}-toggle`), { timeout: 3000 });
  const originalWidth = app.layout("id:left-column")!.width;
  await app.drag("label:内容栏宽度", { x: 60 });
  const chosenWidth = app.layout("id:left-column")!.width;
  expect(chosenWidth).toBeGreaterThan(originalWidth);
  await app.press("id:zoom-in");
  expect(app.texts()).toContain("110%");

  await choose(app, "id:new-tab", "blank");
  await settled(app, () => saved(app).length === 2);
  await app.waitUntil(() => app.value("id:input-basics-name") === "", { timeout: 3000 });
  expect(app.texts()).not.toContain("110%");
  await app.press(`id:tab-${resume.id}`);
  await app.waitUntil(() => app.value("id:input-basics-name") === "Sam Taylor", { timeout: 3000 });
  expect(app.texts()).toContain("110%");
  expect(app.layout("id:left-column")?.width).toBe(chosenWidth);
  expect(app.shows(`id:entry-${work}-toggle`)).toBe(false);

  await app.setViewport(1024, 700);
  await app.waitUntil(() => (app.layout("id:app")?.width ?? 0) <= 1024, { timeout: 3000 });
  expect(app.shows("id:toggle-fields")).toBe(false);
  await app.setViewport(900, 700);
  await app.waitUntil(() => app.shows("id:toggle-fields"), { timeout: 3000 });
  await app.press("id:toggle-fields");
  await app.waitUntil(() => app.shows("id:sheet-left-panel"), { timeout: 3000 });
  expect(app.shows(`id:entry-${work}-toggle`)).toBe(false);
  await app.press("id:sheet-backdrop");
  await app.waitUntil(() => !app.shows("id:sheet-left-panel"), { timeout: 3000 });
  await app.press(`id:block-work-${work}`);
  await app.waitUntil(() => app.shows("id:sheet-left-panel") && app.shows(`id:input-${work}-company`), { timeout: 3000 });
  expect(app.value(`id:input-${work}-company`)).toBe("Northwind Studio");

  await app.setViewport(1440, 900);
  await app.waitUntil(() => !app.shows("id:toggle-fields") && app.shows(`id:input-${work}-company`), { timeout: 3000 });
  expect(app.layout("id:left-column")?.width).toBe(chosenWidth);
  expect(app.texts()).toContain("110%");
});

const summaryOnDevice = (app: App): RichText | undefined => saved(app)[0]?.summary;

const holds = (app: App, rich: RichText): boolean => JSON.stringify(summaryOnDevice(app)) === JSON.stringify(rich);

const line = (text: string, from = 0, to = text.length, marks: Partial<RichRun> = {}): RichText => [
  { runs: [{ text: text.slice(0, from) }, { text: text.slice(from, to), ...marks }, { text: text.slice(to) }].filter((run) => run.text !== "") },
];

type Pieces = (readonly [string, Partial<RichRun>])[];

const kept = (marks: Partial<RichRun>): Partial<RichRun> => ({ ...(marks.bold ? { bold: true } : {}), ...(marks.italic ? { italic: true } : {}), ...(marks.underline ? { underline: true } : {}), ...(marks.link ? { link: marks.link } : {}) });

const made = (text: string, pieces: Pieces): RichText => {
  const runs: RichRun[] = [];
  let cursor = 0;
  for (const [piece, marks] of pieces) {
    const at = text.indexOf(piece, cursor);
    if (at < 0) throw new Error(`"${piece}" is not in the text after ${cursor}`);
    if (at > cursor) runs.push({ text: text.slice(cursor, at) });
    runs.push({ text: piece, ...kept(marks) });
    cursor = at + piece.length;
  }
  if (cursor < text.length) runs.push({ text: text.slice(cursor) });
  return [{ runs }];
};

const MIXED = "负责后端服务的架构设计与技术选型，并推" + "动了支付系统的重构，把交易延迟降低三成" + "当时我在其中负责一个project里的session documentation，并把接口文档补齐";

async function comesTo(app: App, rich: RichText): Promise<void> {
  await app.waitUntil(() => holds(app, rich), { timeout: 6000 }).catch(() => {
    throw new Error(`the summary came to ${JSON.stringify(summaryOnDevice(app))}, not ${JSON.stringify(rich)}`);
  });
}

async function becomes(app: App, rich: RichText, ms = 2500): Promise<boolean> {
  return app.waitUntil(() => holds(app, rich), { timeout: ms }).then(
    () => true,
    () => false,
  );
}

async function draws(app: App): Promise<boolean> {
  return app.screenshot().then(() => true, (error: unknown) => {
    if (String(error).includes("screenshot needs a real platform")) return false;
    throw error;
  });
}

const readsWindowState = (app: App): boolean => {
  try {
    return app.window("main").state() !== null;
  } catch {
    return false;
  }
};

test("what is typed in the summary is the summary, character for character, and a paste brings its marks in and leaves what the field cannot make", async () => {
  const app = await start();
  await openSample(app);
  const typed = "2*3 is six, and **so is this**.";
  await write(app, "id:input-summary", typed);
  await comesTo(app, plainRich(typed));
  expect(app.value("id:input-summary")).toBe(typed);
  expect(app.texts()).toContain(typed);
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: "Ship **fast** and *clean*." });
  await comesTo(app, [{ runs: [{ text: "Ship " }, { text: "fast", bold: true }, { text: " and " }, { text: "clean", italic: true }, { text: "." }] }]);
  expect(app.value("id:input-summary")).toBe("Ship fast and clean.");
  expect(app.texts().some((read) => read.includes("*"))).toBe(false);
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", {
    text: "what the plain text says",
    html: '<h1>三年</h1><p><b>后端</b>经验，<span style="font-weight: bold">led</span> a team, <em>and</em> <u>still</u> <a href="https://example.com/a">more</a><span style="color: red; font-size: 24px"> red</span><img src="x.png"></p><table><tr><td>cell</td></tr></table>',
  });
  await settled(app, () =>
    holds(app, [
      { runs: [{ text: "三年" }] },
      { runs: [{ text: "后端", bold: true }, { text: "经验，" }, { text: "led", bold: true }, { text: " a team, " }, { text: "and", italic: true }, { text: " " }, { text: "still", underline: true }, { text: " " }, { text: "more", link: "https://example.com/a" }, { text: " red", size: 18 }] },
      { runs: [{ text: "cell" }] },
    ]),
  );
  expect(app.texts()).toContain("后端经验，led a team, and still more red");
});

test("a size and a place are given to the summary from its toolbar, each one step of its own to undo, and the words are the same", async () => {
  const app = await start();
  await openSample(app);
  await write(app, "id:input-summary", "Ship it.");
  await comesTo(app, plainRich("Ship it."));
  expect(app.layout("id:input-summary-toolbar")!.height).toBeLessThanOrEqual(34);
  expect(app.layout("id:input-summary-clear")!.x).toBeGreaterThanOrEqual(app.layout("id:input-summary-align")!.x + app.layout("id:input-summary-align")!.width);
  await app.keyboard.press("mod+a");
  await choose(app, "id:input-summary-size", "14");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 14 }] }]);
  expect(app.shows("id:input-summary-size")).toBe(true);
  await choose(app, "id:input-summary-align", "center");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 14 }], align: "center" }]);
  expect(app.accessibility("id:input-summary-align")?.label).toContain("居中");
  expect(app.accessibility("id:input-summary-align")?.selected).toBe(true);
  expect(app.shows("id:input-summary-align-icon-align-center")).toBe(true);
  await app.keyboard.press("shift+mod+j");
  await app.wait(300);
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 14 }], align: "center" }]);
  await choose(app, "id:input-summary-align", "default");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 14 }] }]);
  expect(app.accessibility("id:input-summary-align")?.label).not.toContain("居中");
  expect(app.accessibility("id:input-summary-align")?.selected).toBe(false);
  expect(app.shows("id:input-summary-align-icon-align-left")).toBe(true);
  await app.keyboard.press("mod+z");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 14 }], align: "center" }]);
  await app.keyboard.press("mod+z");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 14 }] }]);
  await app.keyboard.press("mod+z");
  await comesTo(app, plainRich("Ship it."));
  await app.keyboard.press("mod+a");
  await choose(app, "id:input-summary-size", "18");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 18 }] }]);
  await choose(app, "id:input-summary-align", "right");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 18 }], align: "right" }]);
  await choose(app, "id:input-summary-align", "justify");
  await comesTo(app, [{ runs: [{ text: "Ship it.", size: 18 }], align: "justify" }]);
  expect(app.accessibility("id:input-summary-align")?.label).toContain("两端对齐");
  expect(app.accessibility("id:input-summary-align")?.selected).toBe(true);
  expect(app.shows("id:input-summary-align-icon-align-justify")).toBe(true);
  if (await draws(app)) {
    await app.setColorScheme("light");
    await app.wait(400);
    await app.screenshot(".nsh/screenshots/rich-field-size-align.png");
  }
  await choose(app, "id:input-summary-size", "default");
  await comesTo(app, [{ runs: [{ text: "Ship it." }], align: "justify" }]);
});

test("the summary toolbar stays on one row without overlapping controls in the medium layout", async () => {
  const app = await start();
  await app.setViewport(1200, 900);
  await app.waitUntil(() => Math.abs((app.layout("id:app")?.width ?? 0) - 1200) < 1, { timeout: 3000 });
  await openSample(app);
  expect(app.layout("id:left-column")?.width).toBe(258);
  expect(app.layout("id:input-summary-toolbar")!.height).toBeLessThanOrEqual(34);
  const alignBox = app.layout("id:input-summary-align")!;
  const clearBox = app.layout("id:input-summary-clear")!;
  expect(clearBox.x).toBeGreaterThanOrEqual(alignBox.x + alignBox.width);
});

test("the summary field grows with its text, a line for each paragraph, and is no taller than its least height while its text is short", async () => {
  const app = await start();
  await openSample(app);
  const height = () => app.layout("id:input-summary")!.height;
  const paragraphs = (count: number) => Array.from({ length: count }, (_, line) => `Line ${line + 1} of the summary.`).join("\n");
  const put = async (count: number) => {
    await app.clear("id:input-summary");
    for (let line = 0; line < count; line++) {
      await app.type("id:input-summary", `Line ${line + 1} of the summary.`);
      if (line < count - 1) await app.keyboard.press("enter");
    }
    await comesTo(app, plainRich(paragraphs(count)));
  };
  await put(2);
  await app.waitUntil((): boolean => height() === 96, { timeout: 3000 });
  await put(20);
  await app.waitUntil((): boolean => height() > 96, { timeout: 3000 });
  const twenty = height();
  await put(21);
  await app.waitUntil((): boolean => height() > twenty, { timeout: 3000 });
  const ofLine = height() - twenty;
  expect(ofLine).toBeGreaterThanOrEqual(10);
  expect(ofLine).toBeLessThanOrEqual(30);
  const room = twenty - 20 * ofLine;
  expect(room >= 0 && room <= 60 && height() - 21 * ofLine === room ? "a line each" : `${twenty} and ${height()}, a line ${ofLine}`).toBe("a line each");
}, 90000);

test("skills is one text in the panel, with the list a description has, and no record a row", async () => {
  const app = await start();
  await openSample(app);
  expect(app.shows("id:input-skills")).toBe(true);
  expect(app.shows("id:add-skills")).toBe(false);
  expect(app.shows("id:section-skills-count")).toBe(false);
  expect(app.value("id:input-skills")).toContain("TypeScript, React, Node.js — frontend");
  expect(app.shows("id:input-skills-list")).toBe(true);
  await write(app, "id:input-skills", "Go, Rust — backend");
  await settled(app, () => JSON.stringify(saved(app)[0].skills) === JSON.stringify(plainRich("Go, Rust — backend")));
  await app.press("id:input-skills-list");
  await settled(app, () => JSON.stringify(saved(app)[0].skills) === JSON.stringify(bulletRich(["Go, Rust — backend"])));
  await app.keyboard.press("enter");
  await app.type("id:input-skills", "SQL — data");
  await settled(app, () => JSON.stringify(saved(app)[0].skills) === JSON.stringify(bulletRich(["Go, Rust — backend", "SQL — data"])));
  expect(app.texts()).toContain("SQL — data");
  if (await draws(app)) {
    await app.setColorScheme("dark");
    await app.wait(400);
    await app.screenshot(".nsh/screenshots/skills-field-points.png");
  }
});

test("what the summary makes of its words is written down and is there when the app opens next; a resume from before the summary was a rich text opens as it meant", async () => {
  const first = await start();
  await openSample(first);
  await first.clear("id:input-summary");
  await first.paste("id:input-summary", { text: "Ship **fast** and *clean*." });
  const made = [{ runs: [{ text: "Ship " }, { text: "fast", bold: true }, { text: " and " }, { text: "clean", italic: true }, { text: "." }] }];
  await settled(first, () => holds(first, made));
  const storage = first.storage();
  expect(JSON.parse(storage[LIBRARY_KEY]).resumes[0].summary).toEqual(made);
  first.dispose();
  const again = await start(storage);
  if (!again.shows("id:input-summary")) await openSample(again);
  await again.waitUntil(() => again.value("id:input-summary") === "Ship fast and clean.", { timeout: 8000 });
  expect(again.texts()).toContain("Ship fast and clean.");
  await again.wait(500);
  expect(summaryOnDevice(again)).toEqual(made);
  again.dispose();
  const sample = JSON.parse(JSON.stringify(createSampleResume())) as Resume & { summaryBold?: unknown };
  const { summaryBold } = sample;
  const words = textOf(createSampleResume().summary);
  const old = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [{ ...sample, summary: words, summaryBold: [[0, 3]] }] }) });
  void summaryBold;
  await openSample(old);
  expect(old.value("id:input-summary")).toBe(words);
  expect(old.texts()).toContain(words);
  expect(old.accessibility("id:block-summary-section")?.label).toBe("Summary");
  await write(old, "id:input-basics-name", "Sam Taylor II");
  await settled(old, () => saved(old)[0]?.basics.name === "Sam Taylor II");
  expect(saved(old)[0].summary).toEqual(legacyRich(words, [[0, 3]]));
});

test("cancelling temporary text leaves it out of the saved summary", async () => {
  const text = "Three years of experience.";
  const sample = { ...createSampleResume(), summary: plainRich(text) };
  const app = await start({
    "merit.settings.v1": BY_HAND,
    [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes: [sample] }),
  });
  await openSample(app);
  const native = app.shows("id:app-title-bar");
  if (native) await app.compose("id:input-summary", "zhong");
  else await app.type("id:input-summary", "zhong");
  await settled(app, () => app.texts().some((read) => read.includes("zhong")));
  expect(holds(app, plainRich(text))).toBe(true);
  if (native) {
    expect(app.value("id:input-summary")).toBe(text);
    await app.compose("id:input-summary", "");
  } else {
    await app.keyboard.press("mod+z");
  }
  await app.waitUntil(() => !app.texts().some((read) => read.includes("zhong")), { timeout: 3000 });
  expect(app.texts()).toContain(text);
  expect(holds(app, plainRich(text))).toBe(true);
});

test("Chinese text is committed at the caret and undone together with the following space", async () => {
  const app = await start();
  await openSample(app);
  const text = "one two three";
  await write(app, "id:input-summary", text);
  await comesTo(app, plainRich(text));
  await app.wait(1000);
  for (let n = 0; n < 9; n++) await app.keyboard.press("left");
  const native = app.shows("id:app-title-bar");
  if (native) await app.compose("id:input-summary", "中");
  if (native && await draws(app)) {
    await app.keyboard.press("space");
  } else {
    if (native) await app.compose("id:input-summary", "");
    await app.type("id:input-summary", "中 ");
  }
  const committed = plainRich("one 中 two three");
  await comesTo(app, committed);
  expect(app.value("id:input-summary")).toBe("one 中 two three");
  expect(app.texts()).toContain("one 中 two three");
  await app.keyboard.press("mod+z");
  await comesTo(app, plainRich(text));
  expect(app.value("id:input-summary")).toBe(text);
  await app.keyboard.press("shift+mod+z");
  await comesTo(app, committed);
});

test("a selection in the summary is set in bold, italic and underlined with the keys, linked through its tool, and each switch is one step to undo", async () => {
  const app = await start();
  await openSample(app);
  const text = "Led the team that rebuilt the platform.";
  await write(app, "id:input-summary", text);
  await comesTo(app, plainRich(text));
  for (const tool of ["bold", "italic", "underline", "link"]) expect(app.accessibility(`id:input-summary-${tool}`)?.selected).toBe(false);
  await app.keyboard.press("mod+a");
  await app.keyboard.press("mod+b");
  const bold = line(text, 0, text.length, { bold: true });
  await comesTo(app, bold);
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(true);
  expect(app.accessibility("id:input-summary-italic")?.selected).toBe(false);
  await app.keyboard.press("mod+i");
  const both = line(text, 0, text.length, { bold: true, italic: true });
  await comesTo(app, both);
  await app.keyboard.press("mod+u");
  const all = line(text, 0, text.length, { bold: true, italic: true, underline: true });
  await comesTo(app, all);
  expect(app.accessibility("id:input-summary-underline")?.selected).toBe(true);
  const shown = await draws(app);
  if (shown) {
    await app.setColorScheme("light");
    await app.wait(500);
    await app.screenshot(".nsh/screenshots/rich-field-all-marks.png");
  }
  await app.keyboard.press("mod+z");
  await comesTo(app, both);
  expect(app.accessibility("id:input-summary-underline")?.selected).toBe(false);
  await app.keyboard.press("mod+z");
  await comesTo(app, bold);
  await app.keyboard.press("mod+z");
  await comesTo(app, plainRich(text));
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(false);
  await app.keyboard.press("shift+mod+z");
  await comesTo(app, bold);
  await app.keyboard.press("shift+mod+z");
  await comesTo(app, both);
  await app.keyboard.press("shift+mod+z");
  await comesTo(app, all);
  await app.press("id:input-summary-link");
  await app.waitUntil(() => app.shows("id:link-dialog"), { timeout: 3000 });
  await app.type("id:link-input", "javascript:alert(1)");
  expect(app.enabled("id:link-ok")).toBe(false);
  expect(app.shows("id:link-problem")).toBe(true);
  await app.clear("id:link-input");
  await app.type("id:link-input", "example.com/post");
  await app.press("id:link-ok");
  const marks = { bold: true, italic: true, underline: true };
  await comesTo(app, [{ runs: [{ text, ...marks, link: "https://example.com/post" }] }]);
  expect(app.accessibility("id:input-summary-link")?.selected).toBe(true);
  await app.keyboard.press("right");
  await app.keyboard.press("space");
  await app.keyboard.press("x");
  const typed = [{ runs: [{ text, ...marks, link: "https://example.com/post" }, { text: " x", ...marks }] }];
  await comesTo(app, typed);
  await app.keyboard.press("mod+a");
  await app.press("id:input-summary-link");
  await app.waitUntil(() => app.shows("id:link-remove"), { timeout: 3000 });
  await app.press("id:link-remove");
  await comesTo(app, [{ runs: [{ text: `${text} x`, ...marks }] }]);
  expect(app.accessibility("id:input-summary-link")?.selected).toBe(false);
  await app.keyboard.press("mod+a");
  await app.press("id:input-summary-clear");
  await comesTo(app, plainRich(`${text} x`));
  for (const tool of ["bold", "italic", "underline", "link"]) expect(app.accessibility(`id:input-summary-${tool}`)?.selected).toBe(false);
  await app.keyboard.press("mod+a");
  await app.press("id:input-summary-italic");
  await comesTo(app, line(`${text} x`, 0, text.length + 2, { italic: true }));
  await app.press("id:undo");
  await comesTo(app, plainRich(`${text} x`));
  expect(app.enabled("id:redo")).toBe(true);
  await app.press("id:redo");
  await comesTo(app, line(`${text} x`, 0, text.length + 2, { italic: true }));
});

test("a link's address is changed for all of its words, with the caret in one of them; the tool shows the address it opens over", async () => {
  const app = await start();
  await openSample(app);
  const text = "Led the team that rebuilt the platform.";
  await write(app, "id:input-summary", text);
  await comesTo(app, plainRich(text));
  await app.keyboard.press("mod+a");
  await app.press("id:input-summary-link");
  await app.waitUntil(() => app.shows("id:link-dialog"), { timeout: 3000 });
  await app.type("id:link-input", "example.com/old");
  await app.press("id:link-ok");
  const old = line(text, 0, text.length, { link: "https://example.com/old" });
  await comesTo(app, old);
  await app.keyboard.press("left");
  await app.keyboard.press("right");
  await app.keyboard.press("right");
  expect(app.accessibility("id:input-summary-link")?.selected).toBe(true);
  await app.press("id:input-summary-link");
  await app.waitUntil(() => app.shows("id:link-dialog"), { timeout: 3000 });
  expect(app.value("id:link-input")).toBe("https://example.com/old");
  await app.clear("id:link-input");
  await app.type("id:link-input", "example.org/new");
  await app.press("id:link-ok");
  await comesTo(app, line(text, 0, text.length, { link: "https://example.org/new" }));
});

test("the link shortcut inserts display text at the caret as one undoable change", async () => {
  const app = await start();
  await openSample(app);
  const field = "id:input-summary";
  await write(app, field, "See ");
  await app.keyboard.press("mod+k");
  await app.waitUntil(() => app.shows("id:link-text"), { timeout: 3000 });
  expect(app.enabled("id:link-ok")).toBe(false);
  await app.type("id:link-input", "example.com/work");
  expect(app.enabled("id:link-ok")).toBe(true);
  await app.type("id:link-text", "my work");
  await app.press("id:link-ok");
  const linked = [{ runs: [{ text: "See " }, { text: "my work", link: "https://example.com/work" }] }];
  await comesTo(app, linked);
  await app.keyboard.press("space");
  await app.keyboard.press("x");
  await comesTo(app, [{ runs: [...linked[0].runs, { text: " x" }] }]);
  await app.keyboard.press("mod+z");
  await comesTo(app, linked);
  await app.keyboard.press("mod+z");
  await comesTo(app, plainRich("See "));
  await app.keyboard.press("mod+k");
  await app.type("id:link-input", "example.org");
  await app.submit("id:link-input");
  await comesTo(app, [{ runs: [{ text: "See " }, { text: "example.org", link: "https://example.org" }] }]);
});

test("the selection toolbar formats the selected text and goes away when the selection collapses", async () => {
  const app = await start();
  if (!(await draws(app))) return;
  await openSample(app);
  await app.setColorScheme("light");
  const field = "id:input-summary";
  const text = "Built a search engine";
  await write(app, field, text);
  const bubbleBold = `${field}-selection-bold`;
  expect(app.shows(bubbleBold)).toBe(false);
  await app.keyboard.press("shift+left");
  await app.waitUntil(() => app.shows(bubbleBold), { timeout: 3000 });
  await app.screenshot(".nsh/screenshots/rich-field-selection.png");
  await app.press(bubbleBold);
  await comesTo(app, line(text, text.length - 1, text.length, { bold: true }));
  await app.press(`${field}-selection-link`);
  await app.waitUntil(() => app.shows("id:link-dialog"), { timeout: 3000 });
  await app.press("id:link-cancel");
  await app.waitUntil(() => app.shows(`${field}-selection-clear`), { timeout: 3000 });
  await app.press(`${field}-selection-clear`);
  await comesTo(app, plainRich(text));
  await app.keyboard.press("right");
  await app.waitUntil(() => !app.shows(bubbleBold), { timeout: 3000 });
});

test("while the summary has the focus, save, settings and new resume still work, and ⌘I is italic", async () => {
  const app = await start({ "merit.settings.v1": BY_HAND });
  await openSample(app);
  const text = "Kept until saved.";
  await write(app, "id:input-summary", text);
  await app.waitUntil(() => app.texts().includes("未保存"), { timeout: 3000 });
  expect(app.value("id:input-summary")).toBe(text);
  await app.keyboard.press("mod+s");
  await settled(app, () => app.texts().includes("已保存"));
  await app.keyboard.press("mod+a");
  await app.keyboard.press("mod+i");
  expect(app.accessibility("id:input-summary-italic")?.selected).toBe(true);
  expect(app.shows("id:import-dialog")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.texts().includes("未保存") === false && app.texts().includes("已保存"), { timeout: 3000 });
  await comesTo(app, line(text, 0, text.length, { italic: true }));
  await app.keyboard.press("mod+,");
  await app.waitUntil(() => app.shows("id:settings-dialog"), { timeout: 3000 });
  await escapeCloses(app, "id:settings-dialog");
  await app.type("id:input-summary", "x");
  expect(app.value("id:input-summary")).toContain("x");
  await app.keyboard.press("mod+n");
  await settled(app,  () => saved(app).length === 2);
  await app.waitUntil(() => app.value("id:input-basics-name") === "", { timeout: 3000 });
  expect(saved(app).some((resume) => textOf(resume.summary) === text)).toBe(true);
});

test("text of the summary is selected with the mouse and set in bold with the key: undo takes that back, and the tool takes it off and puts it on again", async () => {
  const app = await start();
  await openSample(app);
  const text = Array.from({ length: 8 }, (_, line) => `Line ${line + 1} of a summary long enough to be dragged over.`).join(" ");
  await write(app, "id:input-summary", text);
  await comesTo(app, plainRich(text));
  if (!(await draws(app))) {
    app.dispose();
    return;
  }
  const box = app.layout("id:input-summary")!;
  await app.drag("id:input-summary", { x: -80 });
  await app.keyboard.press("mod+b");
  await settled(app, () => !holds(app, plainRich(text)));
  const runs = summaryOnDevice(app)![0].runs;
  const at = runs.findIndex((run) => run.bold);
  const chosen = runs[at]?.text ?? "";
  const from = runs.slice(0, at).reduce((n, run) => n + run.text.length, 0);
  expect(from > 0 && from + chosen.length < text.length ? "a part of it" : `"${chosen}" at ${from}`).toBe("a part of it");
  const partly = [{ runs: [{ text: text.slice(0, from) }, { text: chosen, bold: true }, { text: text.slice(from + chosen.length) }] }];
  expect(holds(app, partly)).toBe(true);
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(true);
  await app.keyboard.press("mod+z");
  await comesTo(app, plainRich(text));
  await app.keyboard.press("shift+mod+z");
  await comesTo(app, partly);
  await app.press("id:input-summary-bold");
  await comesTo(app, plainRich(text));
  await app.press("id:input-summary-bold");
  await comesTo(app, partly);
  expect(app.accessibility("id:input-summary-bold")?.selected).toBe(true);
  await app.keyboard.press("right");
  await app.setColorScheme("light");
  await app.wait(500);
  await app.screenshot(".nsh/screenshots/rich-field-dragged.png");
});

test("over a range of the text made in a mark in part, the tool for the mark is lit, as a press on it takes the mark off the whole range, and the key comes to the same", async () => {
  const app = await start();
  await openSample(app);
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: "Led the team", html: "<p>Led <b>the</b> <i>team</i></p>" });
  await comesTo(app, [{ runs: [{ text: "Led " }, { text: "the", bold: true }, { text: " " }, { text: "team", italic: true }] }]);
  const field = "id:input-summary";
  const lit = (tool: string) => app.accessibility(`${field}-${tool}`)?.selected;
  await app.keyboard.press("mod+a");
  await app.press(`${field}-underline`);
  const under = [{ runs: [{ text: "Led ", underline: true }, { text: "the", bold: true, underline: true }, { text: " ", underline: true }, { text: "team", italic: true, underline: true }] }];
  await comesTo(app, under);
  expect([lit("bold"), lit("italic"), lit("underline")]).toEqual([true, true, true]);
  await app.press(`${field}-bold`);
  const noBold = [{ runs: [{ text: "Led the ", underline: true }, { text: "team", italic: true, underline: true }] }];
  await comesTo(app, noBold);
  expect([lit("bold"), lit("italic"), lit("underline")]).toEqual([false, true, true]);
  await app.press(`${field}-italic`);
  await comesTo(app, line("Led the team", 0, 12, { underline: true }));
  expect([lit("bold"), lit("italic")]).toEqual([false, false]);
  await app.keyboard.press("mod+z");
  await comesTo(app, noBold);
  expect(lit("italic")).toBe(true);
  await app.keyboard.press("mod+z");
  await comesTo(app, under);
  expect(lit("bold")).toBe(true);
  await app.keyboard.press("mod+b");
  await comesTo(app, noBold);
  await app.keyboard.press("mod+b");
  await comesTo(app, [{ runs: [{ text: "Led the ", bold: true, underline: true }, { text: "team", bold: true, italic: true, underline: true }] }]);
  expect(lit("bold")).toBe(true);
});

test("in Chinese and English text, a selection made with the pointer is what the pointer swept, and a tool makes exactly that: the character before an English word, the word alone by a double press, and from it to the line's two ends", async () => {
  const app = await start();
  await openSample(app);
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: MIXED });
  await comesTo(app, plainRich(MIXED));
  if (!(await draws(app))) {
    app.dispose();
    return;
  }
  const field = "id:input-summary";
  const word = MIXED.indexOf("project");
  const before = word - 1;
  expect(MIXED.slice(before - 1, word + 16)).toBe("一个project里的session");
  const rest = () => app.wait(1300);
  await app.drag(field, { x: -13, y: 0 });
  await app.wait(200);
  await app.press(`${field}-bold`);
  await comesTo(app, made(MIXED, [["个", { bold: true }]]));
  await rest();
  await app.drag(field, { x: -25, y: 0 });
  await app.wait(200);
  expect(app.accessibility(`${field}-bold`)?.selected).toBe(true);
  await app.press(`${field}-italic`);
  await comesTo(app, made(MIXED, [["一", { italic: true }], ["个", { italic: true, bold: true }]]));
  await app.press(`${field}-bold`);
  await comesTo(app, made(MIXED, [["一个", { italic: true }]]));
  await rest();
  await app.drag(field, { x: -200, y: 0 });
  await app.wait(200);
  await app.press(`${field}-underline`);
  const toTheStart: Pieces = [["当时我在其中负责", { underline: true }], ["一个", { underline: true, italic: true }]];
  await comesTo(app, made(MIXED, toTheStart));
  await rest();
  await app.drag(field, { x: 200, y: 0 });
  await app.wait(200);
  await app.press(`${field}-bold`);
  const toTheEnd: Pieces = [...toTheStart, ["project里的session", { bold: true }]];
  await comesTo(app, made(MIXED, toTheEnd));
  await rest();
  await app.drag(field, { x: 0, y: 0 });
  await app.drag(field, { x: 0, y: 0 });
  await app.wait(200);
  await app.press(`${field}-italic`);
  const wordAlone = made(MIXED, [...toTheStart, ["project", { bold: true, italic: true }], ["里的session", { bold: true }]]);
  if (!(await becomes(app, wordAlone))) {
    expect(readsWindowState(app) ? `the word alone, not ${JSON.stringify(summaryOnDevice(app))}` : "no double press on this host").toBe("no double press on this host");
    expect(holds(app, made(MIXED, toTheEnd))).toBe(true);
  }
  await app.keyboard.press("right");
  await app.setColorScheme("light");
  await app.wait(500);
  await app.screenshot(".nsh/screenshots/rich-field-chinese-english.png");
}, 90000);

test("a Return at the start of the summary makes a paragraph the résumé does not keep; a selection under it, undone, is over the same words still", async () => {
  const app = await start();
  await openSample(app);
  await app.clear("id:input-summary");
  await app.paste("id:input-summary", { text: MIXED });
  await comesTo(app, plainRich(MIXED));
  await app.keyboard.press("mod+a");
  await app.keyboard.press("left");
  await app.keyboard.press("enter");
  expect(app.value("id:input-summary")).toBe(MIXED);
  expect(holds(app, plainRich(MIXED))).toBe(true);
  const comma = MIXED.indexOf("重构，把") + 2;
  await app.wait(1000);
  if (await draws(app)) {
    await app.drag("id:input-summary", { x: -13, y: 0 });
  } else {
    for (let i = 0; i < comma; i++) await app.keyboard.press("right");
    await app.keyboard.press("shift+right");
  }
  await app.press("id:input-summary-bold");
  const bold = line(MIXED, comma, comma + 1, { bold: true });
  await comesTo(app, bold);
  await app.keyboard.press("mod+z");
  await comesTo(app, plainRich(MIXED));
  await app.type("id:input-summary", "x");
  await comesTo(app, plainRich(`${MIXED.slice(0, comma)}x${MIXED.slice(comma + 1)}`));
}, 60000);

test("a record's points are written as a list: Return makes a point, a point goes a level in and out with the keys and the tools, Backspace takes one out of the list, and what is made of the words is a step of its own", async () => {
  const app = await start();
  await openSample(app);
  await app.press("id:add-work");
  const id = await settled(app, () => saved(app)[0].work.length === 3).then(() => saved(app)[0].work[2].id);
  const field = `id:points-${id}-description`;
  await app.waitUntil(() => app.shows(field), { timeout: 3000 });
  expect(app.layout(`${field}-toolbar`)!.height).toBeLessThanOrEqual(58);
  expect(app.layout(`${field}-size`)!.height).toBe(app.layout(`${field}-bold`)!.height);
  await app.type(field, "First point.");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(plainRich("First point.")));
  expect(app.accessibility(`${field}-list`)?.selected).toBe(false);
  await app.press(`${field}-list`);
  expect(app.accessibility(`${field}-list`)?.selected).toBe(true);
  await app.keyboard.press("enter");
  await app.type(field, "Second point.");
  await app.keyboard.press("enter");
  await app.type(field, "Third point.");
  const typed = bulletRich(["First point.", "Second point.", "Third point."]);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  expect(app.accessibility(`${field}-list`)?.selected).toBe(true);
  const deep = [{ ...typed[0] }, { ...typed[1] }, { ...typed[2], level: 1 }];
  await app.press(`${field}-indent`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(deep));
  await app.press(`${field}-outdent`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("tab");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(deep));
  if (await draws(app)) {
    await app.setColorScheme("light");
    await app.wait(400);
    await app.screenshot(".nsh/screenshots/rich-field-points.png");
  }
  await app.keyboard.press("shift+tab");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.press(`${field}-list`);
  const plain = [typed[0], typed[1], { runs: typed[2].runs }];
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(plain));
  await app.press(`${field}-list`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("enter");
  await app.keyboard.press("backspace");
  await app.type(field, "A line with no point.");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([...typed, { runs: [{ text: "A line with no point." }] }]));
  expect(app.accessibility(`${field}-list`)?.selected).toBe(false);
  await app.keyboard.press("mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("mod+a");
  await app.keyboard.press("mod+b");
  const bold = typed.map((block) => ({ ...block, runs: [{ text: block.runs[0].text, bold: true }] }));
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(bold));
  await app.press(`${field}-clear`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  expect(app.enabled(`${field}-clear`)).toBe(false);
  await app.keyboard.press("mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(bold));
  await app.keyboard.press("mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(plain));
});

test("a point goes no deeper than the résumé keeps: in a point of the second level Tab and its tool make no third, and a list three levels deep, pasted in, is two in the editor as on the page", async () => {
  const app = await start();
  await openSample(app);
  await app.press("id:add-work");
  const id = await settled(app, () => saved(app)[0].work.length === 3).then(() => saved(app)[0].work[2].id);
  const field = `id:points-${id}-description`;
  await app.waitUntil(() => app.shows(field), { timeout: 3000 });
  await app.type(field, "First point.");
  await app.press(`${field}-list`);
  await app.keyboard.press("enter");
  await app.type(field, "Second point.");
  const typed = bulletRich(["First point.", "Second point."]);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("tab");
  const deep = [typed[0], { ...typed[1], level: 1 }];
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(deep));
  expect(app.accessibility(`${field}-indent`)?.disabled).toBe(true);
  await app.keyboard.press("tab");
  await app.wait(400);
  expect(JSON.stringify(saved(app)[0].work[2].description)).toBe(JSON.stringify(deep));
  await app.keyboard.press("mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("shift+mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(deep));
  await app.keyboard.press("shift+tab");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(typed));
  await app.keyboard.press("enter");
  await app.paste(field, { html: "<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li></ul>", text: "a b c" });
  const pasted = [...typed, { runs: [{ text: "a" }], list: "bullet", level: 0 }, { runs: [{ text: "b" }], list: "bullet", level: 1 }, { runs: [{ text: "c" }], list: "bullet", level: 1 }];
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(pasted));
  await app.keyboard.press("shift+tab");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([...typed, pasted[2], pasted[3], { runs: [{ text: "c" }], list: "bullet", level: 0 }]));
});

test("a list numbers its items with its other tool: the page counts them, and the tool takes the numbers off in one step", async () => {
  const app = await start();
  await openSample(app);
  await app.press("id:add-work");
  const id = await settled(app, () => saved(app)[0].work.length === 3).then(() => saved(app)[0].work[2].id);
  const field = `id:points-${id}-description`;
  await app.waitUntil(() => app.shows(field), { timeout: 3000 });
  await app.type(field, "First point.");
  await app.press(`${field}-list`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([{ runs: [{ text: "First point." }], list: "bullet", level: 0 }]));
  await app.press(`${field}-ordered`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([{ runs: [{ text: "First point." }], list: "ordered", level: 0 }]));
  await app.keyboard.press("enter");
  await app.type(field, "Second point.");
  const numbered: RichText = [
    { runs: [{ text: "First point." }], list: "ordered", level: 0 },
    { runs: [{ text: "Second point." }], list: "ordered", level: 0 },
  ];
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(numbered));
  expect(app.accessibility(`${field}-list`)?.selected).toBe(false);
  expect(app.accessibility(`${field}-ordered`)?.selected).toBe(true);
  expect(app.texts().filter((text) => /^\d+\.$/.test(text.trim())).length).toBeGreaterThanOrEqual(2);
  await app.keyboard.press("tab");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([numbered[0], { ...numbered[1], level: 1 }]));
  await app.keyboard.press("shift+tab");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(numbered));
  await app.press(`${field}-ordered`);
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([numbered[0], { runs: numbered[1].runs }]));
  expect(app.accessibility(`${field}-ordered`)?.selected).toBe(false);
  await app.keyboard.press("mod+z");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify(numbered));
  await choose(app, `${field}-align`, "center");
  await settled(app, () => JSON.stringify(saved(app)[0].work[2].description) === JSON.stringify([numbered[0], { ...numbered[1], align: "center" }]));
});

test("a month is picked from the calendar beside its field, and its year moves with the picker", async () => {
  const app = await start();
  await openSample(app);
  const id = saved(app)[0].work[0].id;
  await app.press(`id:entry-${id}-toggle`);
  const field = `id:period-${id}-start`;
  await app.waitUntil(() => app.shows(field), { timeout: 3000 });
  await app.press(`${field}-picker`);
  await app.waitUntil(() => app.shows(`${field}-months`), { timeout: 3000 });
  await app.press(`${field}-month-5`);
  await settled(app, () => saved(app)[0].work[0].start === "2023-05");
  await app.press(`${field}-picker`);
  await app.press(`${field}-next`);
  await app.press(`${field}-month-2`);
  await settled(app, () => saved(app)[0].work[0].start === "2024-02");
  if (await draws(app)) {
    await app.press(`${field}-picker`);
    await app.wait(400);
    await app.setColorScheme("dark");
    await app.wait(300);
    await app.screenshot(".nsh/screenshots/month-picker.png");
  }
});

test("clicking an entry in the preview scrolls the fields panel to that entry", async () => {
  const app = await start();
  await openSample(app);
  await app.waitUntil(() => app.shows("id:sheet-0"), { timeout: 3000 });
  const resume = saved(app)[0];
  expect(resume.work.length).toBe(2);
  const firstEntryId = resume.work[0].id;
  const secondEntryId = resume.work[1].id;

  await app.press(`id:section-work-toggle`);
  await app.wait(300);

  expect(app.shows(`id:entry-${firstEntryId}`)).toBe(false);

  await app.press(`id:block-work-${secondEntryId}`);

  await app.waitUntil(() => app.shows(`id:entry-${secondEntryId}`), { timeout: 3000 });
  await app.waitUntil(() => app.shows(`id:input-${secondEntryId}-company`), { timeout: 3000 });
  await app.waitUntil(() => within(app, `entry-${secondEntryId}`, "fields-scroll"), { timeout: 3000 });
  await app.press("id:block-summary-section");
  await app.waitUntil(() => within(app, "section-summary", "fields-scroll"), { timeout: 3000 });
});

test("page status updates live, keeps the inspector uncluttered, shows a sparse-page banner below 30% fill, fits onto one page, and undoes in one step", async () => {
  const base = createSampleResume();
  const sparseTwoPage: Resume = {
    ...base,
    style: { ...base.style, ...densityPresets.standard },
    summary: plainRich("Product engineer focused on typography, fast interfaces, and clear structure. ".repeat(4)),
    work: [
      ...base.work,
      {
        id: uid(),
        company: "Northstar Labs",
        role: "Staff Frontend Engineer",
        location: "Remote",
        start: "2019-06",
        end: "2021-05",
        current: false,
        description: bulletRich([
          "Designed a deterministic A4 page preview and high-contrast PDF exporter.",
          "Cut initial document layout time by half with incremental text metric caching.",
        ]),
      },
    ],
  };
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [sparseTwoPage] }) });
  await app.press(`text:${sparseTwoPage.name}`);
  await app.waitUntil(() => app.shows("id:sheet-1"), { timeout: 5000 });

  expect(app.texts()).toContain("第 1 页，共 2 页");
  expect(app.shows("id:sparse-page-banner")).toBe(true);
  expect(app.texts()).toContain("第 2 页内容较少，可尝试收进一页");
  expect(app.shows("id:fit-one-page")).toBe(false);

  await app.press("id:sparse-page-dismiss");
  await app.waitUntil(() => !app.shows("id:sparse-page-banner"), { timeout: 3000 });
  await app.press("id:section-summary-eye");
  await settled(app, () => saved(app)[0].hidden.includes("summary"));
  await app.waitUntil(() => !app.shows("id:sheet-1") && app.texts().includes("第 1 页，共 1 页"), { timeout: 4000 });

  await app.press("id:section-summary-eye");
  await settled(app, () => !saved(app)[0].hidden.includes("summary"));
  await app.waitUntil(() => app.shows("id:sheet-1") && app.shows("id:sparse-page-banner"), { timeout: 4000 });
  expect(app.texts()).toContain("第 1 页，共 2 页");

  const before = { ...saved(app)[0].style };
  await app.press("id:sparse-page-fit");
  await app.waitUntil(() => !app.shows("id:sheet-1") && app.texts().includes("第 1 页，共 1 页"), { timeout: 4000 });
  expect(app.shows("id:sparse-page-banner")).toBe(false);
  expect(app.shows("id:one-page-limit-banner")).toBe(false);
  expect(app.texts()).toContain("已收进一页");
  const after = saved(app)[0].style;
  expect(after.margin).toBeLessThan(before.margin);
  expect(after.margin).toBeGreaterThanOrEqual(readabilityLimits.margin);
  expect(after.sectionGap).toBeGreaterThanOrEqual(readabilityLimits.sectionGap);
  expect(after.lineHeight).toBeGreaterThanOrEqual(readabilityLimits.lineHeight);
  expect(after.fontSize).toBeGreaterThanOrEqual(readabilityLimits.fontSize);

  await app.press("id:undo");
  await settled(app, () => JSON.stringify(saved(app)[0].style) === JSON.stringify(before));
  await app.waitUntil(() => app.shows("id:sheet-1") && app.shows("id:sparse-page-banner"), { timeout: 4000 });
  expect(app.texts()).toContain("第 1 页，共 2 页");
});

test("when readable limits still leave lines on page 2, fitting tightens down to the floor with a live overflow banner and supports one-step undo", async () => {
  const base = createSampleResume();
  const nearLimitSparse: Resume = {
    ...base,
    style: { ...base.style, fontSize: 9.5, lineHeight: 1.25, sectionGap: 9, margin: 38 },
    summary: plainRich("Product engineer focused on typography, layout precision, and reliable desktop tooling across Chinese and English resumes. ".repeat(3)),
    work: [
      ...base.work,
      {
        id: uid(),
        company: "Northstar Labs",
        role: "Staff Frontend Engineer",
        location: "Remote",
        start: "2019-06",
        end: "2021-05",
        current: false,
        description: bulletRich([
          "Designed a deterministic A4 page preview and high-contrast PDF exporter.",
          "Cut initial document layout time by half with incremental text metric caching.",
        ]),
      },
      {
        id: uid(),
        company: "Helios Systems",
        role: "Senior Software Engineer",
        location: "Seattle, USA",
        start: "2017-05",
        end: "2019-05",
        current: false,
        description: bulletRich([
          "Led cross-team component architecture for multi-page document editing.",
          "Eliminated typography drift between editor preview and printable files.",
        ]),
      },
      {
        id: uid(),
        company: "Aperture Systems",
        role: "Software Engineer",
        location: "Austin, USA",
        start: "2016-01",
        end: "2017-04",
        current: false,
        description: bulletRich([
          "Built fast canvas previewers and keyboard-accessible inspector panels.",
          "Maintained offline storage migrations and automated layout tests.",
        ]),
      },
    ],
    projects: [
      {
        id: uid(),
        name: "Merit Layout Engine",
        role: "Lead Author",
        link: "",
        start: "2024-01",
        end: "2024-12",
        description: bulletRich([
          "Unified text measurement and A4 column breaking across headless QuickJS tests, CoreText macOS views, and Web canvases.",
          "Built live section reordering, bold and italic rich formatting, and subset OpenType font embedding.",
          "Verified zero overlap and strict printable margin bounds across six résumé templates.",
          "Maintained instant layout previews under 2ms per edit using deterministic glyph metric caching.",
          "Added one-step atomic undo and redo across inline edits, formatting toggles, and style changes.",
          "Exported single-file JSON backups, GitHub-flavored Markdown, PNG images, and selectable text PDFs.",
        ]),
      },
    ],
  };
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [nearLimitSparse] }) });
  await app.press(`text:${nearLimitSparse.name}`);
  await app.waitUntil(() => app.shows("id:sheet-1") && app.shows("id:sparse-page-banner"), { timeout: 5000 });
  const before = { ...saved(app)[0].style };

  await app.press("id:sparse-page-fit");
  await settled(app, () => saved(app)[0].style.fontSize === readabilityLimits.fontSize);
  expect(saved(app)[0].style).toEqual({ ...before, ...readabilityLimits });
  await app.waitUntil(() => app.shows("id:one-page-limit-banner") && !app.shows("id:sparse-page-banner"), { timeout: 4000 });
  const limitMsg = app.texts().find((t) => t.includes("已收紧至可读下限") && t.includes("仍超出约"));
  expect(limitMsg).toBeDefined();

  await app.press("id:section-summary-eye");
  await app.waitUntil(() => !app.shows("id:sheet-1") && !app.shows("id:one-page-limit-banner"), { timeout: 4000 });
  expect(app.texts()).toContain("第 1 页，共 1 页");

  await app.press("id:section-summary-eye");
  await settled(app, () => !saved(app)[0].hidden.includes("summary"));
  await app.waitUntil(() => app.shows("id:sheet-1"), { timeout: 4000 });
  expect(app.shows("id:sparse-page-banner")).toBe(false);

  await app.press("id:undo");
  await settled(app, () => saved(app)[0].hidden.includes("summary"));
  await app.press("id:undo");
  await settled(app, () => !saved(app)[0].hidden.includes("summary"));
  await app.press("id:undo");
  await settled(app, () => saved(app)[0].style.fontSize === before.fontSize && saved(app)[0].style.margin === before.margin);
  expect(saved(app)[0].style).toEqual(before);
  await app.waitUntil(() => app.shows("id:sparse-page-banner"), { timeout: 4000 });
});

test("heavy multi-page or dense resumes hide both one-page banners and leave style decisions to density presets", async () => {
  const base = createSampleResume();
  const heavyJobs = Array.from({ length: 5 }, (_, index) => ({
    id: uid(),
    company: `Contoso Systems ${index + 1}`,
    role: "Principal Engineer",
    location: "Remote",
    start: "2016-01",
    end: "2018-01",
    current: false,
    description: bulletRich(
      Array.from({ length: 5 }, (__, line) => `Delivered milestone ${line + 1} across distributed editors, vector PDF font subsets, and cross-platform UI kits.`),
    ),
  }));
  const heavy: Resume = {
    ...base,
    style: { ...base.style, ...densityPresets.loose },
    work: [...base.work, ...heavyJobs],
  };
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [heavy] }) });
  await app.press(`text:${heavy.name}`);
  await app.waitUntil(() => app.shows("id:sheet-1"), { timeout: 5000 });

  expect(app.shows("id:sparse-page-banner")).toBe(false);
  expect(app.shows("id:one-page-limit-banner")).toBe(false);
  expect(app.shows("id:fit-one-page")).toBe(false);
  expect(app.texts().some((t) => /^第 1 页，共 \d+ 页$/.test(t))).toBe(true);
});

test("the sparse-page banner fits inside the narrow medium English layout without clipping", async () => {
  const base = createSampleResume();
  const sparseTwoPage: Resume = {
    ...base,
    style: { ...base.style, ...densityPresets.standard },
    summary: plainRich("Product engineer focused on typography, fast interfaces, and clear structure. ".repeat(4)),
    work: [
      ...base.work,
      {
        id: uid(),
        company: "Northstar Labs",
        role: "Staff Frontend Engineer",
        location: "Remote",
        start: "2019-06",
        end: "2021-05",
        current: false,
        description: bulletRich([
          "Designed a deterministic A4 page preview and high-contrast PDF exporter.",
          "Cut initial document layout time by half with incremental text metric caching.",
        ]),
      },
    ],
  };
  const app = await start({
    "merit.settings.v1": JSON.stringify({ language: "en", appearance: "system", autoSave: true }),
    "merit.library.v1": JSON.stringify({ version: 1, resumes: [sparseTwoPage] }),
  });
  await app.setViewport(1024, 900);
  await app.waitUntil(() => Math.abs((app.layout("id:app")?.width ?? 0) - 1024) < 1, { timeout: 3000 });
  await app.press(`text:${sparseTwoPage.name}`);
  await app.waitUntil(() => app.shows("id:sparse-page-banner"), { timeout: 5000 });

  const banner = app.layout("id:sparse-page-banner")!;
  const bannerFit = app.layout("id:sparse-page-fit")!;
  const bannerClose = app.layout("id:sparse-page-dismiss")!;
  expect(bannerFit.x + bannerFit.width).toBeLessThan(bannerClose.x);
  expect(bannerClose.x + bannerClose.width).toBeLessThanOrEqual(banner.x + banner.width);
  expect(bannerFit.clipped).toBe(false);
});

const ownText = { id: "own-about", kind: "text" as const, title: "自我评价", content: [{ runs: [{ text: "做事认真，上手快。" }] }], records: [] };

const ownList = {
  id: "own-awards",
  kind: "list" as const,
  title: "获奖荣誉",
  content: [{ runs: [] }],
  records: [{ id: "award-1", name: "国奖", role: "一等奖", start: "2023-09", end: "", current: false, description: [{ runs: [{ text: "全国一等奖" }], list: "bullet", level: 0 }] }],
};

function resumeWithOwnModules() {
  const sample = createSampleResume();
  return { ...sample, custom: [ownText, ownList], sectionOrder: [ownText.id, "summary", "own-awards", "work", "education", "projects", "skills", "certificates", "languages"] } as Resume;
}

async function openSeeded(app: App, name: string) {
  await app.press(`text:${name}`);
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
}

test("a module of the user's own is added from the panel, of either kind, and one undo takes it back", async () => {
  const app = await start();
  await openSample(app);
  await app.press("id:add-module");
  await app.waitUntil(() => app.shows("id:add-module-dialog"), { timeout: 3000 });
  expect(app.value("id:add-module-name")).toBe("");
  await app.press("id:add-module-ok").catch(() => undefined);
  await app.waitUntil(() => !app.shows("id:add-module-dialog"), { timeout: 1500 }).catch(() => undefined);
  expect(app.shows("id:add-module-dialog")).toBe(true);
  expect(saved(app)[0].custom).toEqual([]);
  await app.press("id:add-module-preset-awards");
  expect(app.value("id:add-module-name")).toBe("获奖荣誉");
  await app.press("id:add-module-kind-list");
  await app.press("id:add-module-ok");
  await settled(app, () => saved(app)[0].custom.length === 1);
  await app.waitUntil(() => !app.shows("id:add-module-dialog"), { timeout: 3000 });
  const made = saved(app)[0];
  expect(made.custom).toEqual([{ id: made.sectionOrder.at(-1), kind: "list", title: "获奖荣誉", content: [{ runs: [] }], records: [] }]);
  await app.waitUntil(() => app.shows("id:section-" + made.sectionOrder.at(-1)), { timeout: 3000 });
  await app.press("id:undo");
  await settled(app, () => saved(app)[0].custom.length === 0);
  await app.press("id:add-module");
  await app.waitUntil(() => app.shows("id:add-module-dialog"), { timeout: 3000 });
  await write(app, "id:add-module-name", "校园经历");
  await app.press("id:add-module-ok");
  await settled(app, () => saved(app)[0].custom.length === 1);
  expect(saved(app)[0].custom).toEqual([{ id: saved(app)[0].sectionOrder.at(-1), kind: "text", title: "校园经历", content: [{ runs: [] }], records: [] }]);
});

test("a module of the user's own is taken away from its title row, and the toast puts it back where it was", async () => {
  const seeded = resumeWithOwnModules();
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [seeded] }) });
  await openSeeded(app, seeded.name);
  const before = saved(app)[0];
  await app.press("id:section-own-about-remove");
  await app.waitUntil(() => !app.shows("id:block-own-about-section"), { timeout: 3000 });
  expect(app.shows("id:confirm")).toBe(false);
  expect(app.texts().some((line) => line.includes("已删除「自我评价」"))).toBe(true);
  await write(app, "id:input-basics-name", "汪小明");
  await app.press("text:撤销");
  await settled(app, () => saved(app)[0].custom.length === 2);
  const after = saved(app)[0];
  expect(after.custom[0].id).toBe("own-about");
  expect(after.custom[0].content).toEqual(before.custom[0].content);
  expect(after.sectionOrder[0]).toBe("own-about");
  expect(after.basics.name).toBe("汪小明");
  await app.waitUntil(() => app.shows("id:block-own-about-section"), { timeout: 3000 });
});

test("a module of the user's own is hidden from its title and shown again, whatever it holds", async () => {
  const seeded = resumeWithOwnModules();
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [seeded] }) });
  await openSeeded(app, seeded.name);
  expect(app.shows("id:block-own-about-section")).toBe(true);
  await app.press("id:section-own-about-eye");
  await settled(app, () => saved(app)[0].hidden.includes("own-about"));
  await app.waitUntil(() => !app.shows("id:block-own-about-section"), { timeout: 3000 });
  expect(app.texts()).toContain("已隐藏");
  expect(saved(app)[0].custom[0].content).toEqual(ownText.content);
  await app.press("id:section-own-about-eye");
  await settled(app, () => saved(app)[0].hidden.length === 0);
  await app.waitUntil(() => app.shows("id:block-own-about-section"), { timeout: 3000 });
});

test("a module of the user's own is named again on its title, and an empty name keeps the one it has", async () => {
  const seeded = resumeWithOwnModules();
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [seeded] }) });
  await openSeeded(app, seeded.name);
  await app.press("id:section-own-about-rename");
  await app.waitUntil(() => app.shows("id:section-own-about-name"), { timeout: 3000 });
  expect(app.value("id:section-own-about-name")).toBe("自我评价");
  await write(app, "id:section-own-about-name", "社团经历");
  await app.keyboard.press("enter");
  await settled(app, () => saved(app)[0].custom[0].title === "社团经历");
  await app.waitUntil(() => !app.shows("id:section-own-about-name"), { timeout: 3000 });
  await app.waitUntil(() => app.texts().filter((text) => text === "社团经历").length >= 2, { timeout: 3000 });
  expect(app.accessibility("id:block-own-about-section")?.label).toBe("社团经历");
  expect(toMarkdown(saved(app)[0], "zh")).toContain("## 社团经历");
  await app.press("id:section-own-about-rename");
  await app.waitUntil(() => app.shows("id:section-own-about-name"), { timeout: 3000 });
  await write(app, "id:section-own-about-name", "");
  await app.keyboard.press("enter");
  await settled(app, () => saved(app)[0].custom[0].title === "社团经历");
  await app.waitUntil(() => !app.shows("id:section-own-about-name"), { timeout: 3000 });
});

test("a module of the user's own is dragged among the built-in sections, and one undo puts it back", async () => {
  const seeded = resumeWithOwnModules();
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [seeded] }) });
  await openSeeded(app, seeded.name);
  const order = () => saved(app)[0].sectionOrder;
  expect(order()).toEqual(["own-about", "summary", "own-awards", "work", "education", "projects", "skills", "certificates", "languages"]);
  expect(above(app, "block-own-awards-section", "block-work-section")).toBe(true);
  const grip = app.layout("id:section-own-awards-grip")!;
  const work = app.layout("id:section-work")!;
  await app.drag("id:section-own-awards-grip", { y: work.y + work.height / 2 + 6 - (grip.y + grip.height / 2) });
  await settled(app, () => order()[3] === "own-awards");
  expect(order()).toEqual(["own-about", "summary", "work", "own-awards", "education", "projects", "skills", "certificates", "languages"]);
  await app.waitUntil(() => above(app, "block-work-section", "block-own-awards-section"), { timeout: 3000 });
  await app.press("id:undo");
  await settled(app, () => order()[2] === "own-awards");
  await app.waitUntil(() => above(app, "block-own-awards-section", "block-work-section"), { timeout: 3000 });
});

test("a list module of the user's own keeps records like a work section's: added, written, dated with a 至今, moved and taken out", async () => {
  const seeded = resumeWithOwnModules();
  const app = await start({ "merit.library.v1": JSON.stringify({ version: 1, resumes: [seeded] }) });
  await openSeeded(app, seeded.name);
  const records = () => saved(app)[0].custom.find((module) => module.id === "own-awards")!.records;
  expect(records().length).toBe(1);
  await app.press("id:add-own-awards");
  await settled(app, () => records().length === 2);
  const made = records()[1].id;
  await app.type(`id:input-${made}-name`, "挑战杯");
  await settled(app, () => records()[1].name === "挑战杯");
  await app.press(`id:period-${made}-current`);
  await settled(app, () => records()[1].current === true);
  await dragEntryBefore(app, made, records()[0].id);
  await settled(app, () => records()[0].id === made);
  await app.press(`id:entry-${made}-remove`);
  await settled(app, () => records().length === 1);
  expect(records()[0].name).toBe("国奖");
});

test("saving or closing one draft leaves the other draft untouched", async () => {
  const resumes = ["one", "two"].map((id) => ({ ...createSampleResume(), id, name: id }));
  const app = await start({
    "merit.settings.v1": BY_HAND,
    [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes }),
    "merit.session.v1": JSON.stringify({ open: ["one", "two"], active: "one" }),
  });
  await write(app, "id:input-basics-name", "Sam A");
  await app.press("id:tab-two");
  expect(app.accessibility("id:save-state")?.label).toBe("已保存");
  await write(app, "id:input-basics-name", "Sam B");
  await app.keyboard.press("mod+s");
  await settled(app, () => saved(app)[1].basics.name === "Sam B");
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  expect(app.shows("id:tab-one-unsaved")).toBe(true);
  expect(app.shows("id:tab-two-unsaved")).toBe(false);
  expect(app.accessibility("id:save-state")?.label).toBe("已保存");
  await write(app, "id:input-basics-name", "Sam C");
  await app.press("id:tab-two-close");
  await app.press("id:confirm-ok");
  await settled(app, () => !app.shows("id:tab-two"));
  expect(saved(app).map((resume) => resume.basics.name)).toEqual(["Sam Taylor", "Sam C"]);
  expect(app.value("id:input-basics-name")).toBe("Sam A");
  expect(app.accessibility("id:save-current")?.label).toBe("保存");
  expect(app.layout("id:save-current")!.height).toBeGreaterThanOrEqual(20);
  await app.press("id:save-current");
  await settled(app, () => saved(app)[0].basics.name === "Sam A");
  expect(app.accessibility("id:save-state")?.label).toBe("已保存");
});

test("clearing a library search restores the input, list and templates together", async () => {
  const app = await start();
  await app.press("id:view-list");
  await app.type("id:library-search-input", "nobody");
  await app.press("id:library-search-clear");
  expect(app.value("id:library-search-input")).toBe("");
  expect(app.shows("id:resume-list")).toBe(true);
  expect(app.shows("id:templates")).toBe(true);
  await app.type("id:library-search-input", "taylor");
  await app.keyboard.press("enter");
  expect(app.shows("id:export")).toBe(true);
  await app.press("id:tab-library");
  expect(app.value("id:library-search-input")).toBe("taylor");
  await app.type("id:library-search-input", "x");
  await app.keyboard.press("escape");
  expect(app.value("id:library-search-input")).toBe("");
});

test("the library and template picker fit narrow and short windows in both languages", async () => {
  for (const language of ["en", "zh"]) {
    const app = await start({ "merit.settings.v1": JSON.stringify({ language }) }, "web");
    await app.setViewport(390, 844);
    const inside = (id: string, width: number) => {
      const box = app.layout(`id:${id}`)!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    };
    for (const id of ["library-new", "library-search", "library-sort", "view-grid", "view-list"]) inside(id, 390);
    expect(app.layout("id:template-classic")!.width).toBeGreaterThanOrEqual(168);
    await choose(app, "id:library-new", "template");
    inside("choose-classic", 390);
    expect(app.layout("id:choose-classic")!.width).toBeGreaterThanOrEqual(200);
    await app.setViewport(1024, 680);
    const scroll = app.layout("id:template-chooser-scroll")!;
    expect(scroll.y + scroll.height).toBeLessThanOrEqual(680);
    await escapeCloses(app, "id:template-chooser");
    await app.setViewport(360, 680);
    await app.press("text:Sam Taylor — Resume");
    await settled(app, () => app.shows("id:export"));
    inside("settings", 360);
    await app.press("id:export");
    inside("export-row-json", 360);
    await app.press("id:export-close");
    await app.press("id:settings");
    inside("setting-language", 360);
    await app.press("id:settings-dialog-close");
    expect(app.shows("id:settings-dialog")).toBe(false);
    app.dispose();
  }
});

async function withRefusedWrites() {
  const sample = { ...createSampleResume(), id: "sample" };
  return open("./testing/RefusedWrites.tsx", {
    platform: "macos",
    width: 1024,
    height: 680,
    storage: { "merit.settings.v1": BY_HAND, [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes: [sample] }) },
  });
}

test("a refused clipboard write retries copying the chosen format without exporting a file", async () => {
  const app = await withRefusedWrites();
  await settled(app, () => app.shows("id:library"));
  await openSample(app);
  await app.press("id:export");
  await app.press("id:export-copy-json");
  expect(app.shows("id:export-failed")).toBe(true);
  expect(app.texts()).toContain("复制失败");
  expect(app.texts()).not.toContain("已复制到剪贴板");
  await app.press("id:export-retry");
  await settled(app, () => !app.shows("id:export-dialog"));
  expect(JSON.parse(app.storage()["clipboard"])).toEqual({ format: "merit-resume", version: 1, resume: saved(app)[0] });
});

test("a failed save keeps the window and the draft open for retry", async () => {
  const app = await withRefusedWrites();
  await settled(app, () => app.shows("id:library"));
  await openSample(app);
  await write(app, "id:input-basics-name", "Sam A");
  const window = app.shows("id:app-title-bar") ? app.window("main") : null;
  if (window) await window.pressClose();
  else await app.keyboard.press("f5");
  await settled(app, () => app.shows("id:save-retry"));
  expect(app.storage()["window-state"]).toBeUndefined();
  if (window) expect(window.state()?.visible).toBe(true);
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  expect(app.value("id:input-basics-name")).toBe("Sam A");
  await app.press("id:save-retry");
  await settled(app, () => saved(app)[0].basics.name === "Sam A");
  expect(app.accessibility("id:save-state")?.label).toBe("已保存");
});

test("when tabs overflow, the current draft can still be closed and the others reached by name", async () => {
  const resumes = ["one", "two", "three", "four", "five", "six", "seven", "eight"].map((id) => ({ ...createSampleResume(), id, name: id }));
  resumes[0].name = "Sam Taylor — Senior Engineer, Product and Infrastructure — 2026 — Northridge Finance";
  const app = await start({
    "merit.settings.v1": JSON.stringify({ language: "en" }),
    [LIBRARY_KEY]: JSON.stringify({ version: 1, resumes }),
    "merit.session.v1": JSON.stringify({ open: resumes.map((resume) => resume.id), active: "three" }),
  }, "web");
  const widths = app.shows("id:app-title-bar") ? [1024] : [390, 320];
  for (const width of widths) {
    await app.setViewport(width, 680);
    const close = app.layout("id:tab-three-close")!;
    expect(close.x + close.width).toBeLessThanOrEqual(app.layout("id:more-tabs")!.x);
    expect(app.layout("id:settings")!.x + app.layout("id:settings")!.width).toBeLessThanOrEqual(width);
  }
  await app.press("id:more-tabs");
  await settled(app, () => app.shows("id:more-tabs-one"));
  expect(app.layout("id:more-tabs-one")!.height).toBeGreaterThan(app.layout("id:more-tabs-two")!.height);
  expect(app.accessibility("id:more-tabs-one")?.label).toBe(resumes[0].name);
  await app.press("id:more-tabs-one");
  expect(app.shows("id:tab-one-close")).toBe(true);
  await app.press("id:tab-one-close");
  expect(app.shows("id:tab-two-close")).toBe(true);
  await app.setViewport(1440, 900);
  expect(app.shows("id:more-tabs")).toBe(false);
  expect(app.shows("id:tab-three")).toBe(true);
});

test("a failed quit from the library keeps a visible way to save the draft again", async () => {
  const app = await withRefusedWrites();
  await settled(app, () => app.shows("id:library"));
  await openSample(app);
  await write(app, "id:input-basics-name", "Sam A");
  await app.press("id:tab-library");
  const graphical = await draws(app);
  if (graphical) await app.keyboard.press("f7");
  else await app.quitRequest();
  await settled(app, () => app.texts().includes("保存失败"));
  if (graphical) await settled(app, () => app.storage()["desktop-quit"] === "cancelled");
  else expect(app.quit()).toBe(false);
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  await app.press("id:library-save-all");
  await settled(app, () => !app.shows("id:library-unsaved"));
  expect(saved(app)[0].basics.name).toBe("Sam A");
});

test("leaving the web editor with a draft asks before exit, a saved resume can leave directly", async () => {
  const app = await open("./testing/ExitCases.tsx", {
    platform: "web",
    width: 1440,
    height: 900,
    storage: { "merit.settings.v1": BY_HAND },
  });
  await settled(app, () => saved(app).length === 1);
  await openSample(app);
  await write(app, "id:input-basics-name", "Sam A");
  const graphical = await draws(app);
  if (graphical) {
    await app.keyboard.press("f8");
    await settled(app, () => app.storage()["browser-quit"] === "blocked");
  } else {
    await app.quitRequest();
    expect(app.storage()["browser-quit"]).toBeUndefined();
  }
  expect(saved(app)[0].basics.name).toBe("Sam Taylor");
  await app.press("id:save-current");
  await settled(app, () => saved(app)[0].basics.name === "Sam A");
  if (graphical) await app.keyboard.press("f8");
  else await app.quitRequest();
  await settled(app, () => app.storage()["browser-quit"] === "allowed");
});
