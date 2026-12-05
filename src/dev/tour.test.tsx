// A tour of the app for review: opens each screen as a user reaches it and
// keeps a picture under `.nsh/screenshots/` where a run draws (on a target).
import { open, test } from "nsh/test";
import type { App } from "nsh/test";
import { createSampleResume } from "../domain/sample";
import { snapshot } from "../testing/screenshots";

const ready = (app: App, word: string) => app.waitUntil(() => app.texts().includes(word), { timeout: 10000 });

/** Lets the entrance motion finish before a picture is taken. */
const settle = (ms = 800) => new Promise((done) => setTimeout(done, ms));

interface Options {
  width: number;
  height: number;
  /** The app's own choice of appearance, as it keeps it; the device's is dark here. */
  appearance: "light" | "dark";
  language: "zh" | "en";
}

/** The app as a user has it who chose this language and appearance, over whatever else the device holds. */
async function launch(options: Options, storage: Record<string, string> = {}) {
  const app = await open("../../App.tsx", {
    ...options,
    platform: "macos",
    storage: { ...storage, "merit.settings.v1": JSON.stringify({ language: options.language, appearance: options.appearance }) },
  });
  await ready(app, options.language === "zh" ? "新建简历" : "New resume");
  // A desktop's window opens at the app's size; the viewport is set after.
  await app.setViewport(options.width, options.height);
  await settle(400);
  return app;
}

test("the library", async () => {
  for (const [name, options] of [
    ["library-light", { width: 1440, height: 900, appearance: "light", language: "zh" }],
    ["library-dark", { width: 1440, height: 900, appearance: "dark", language: "zh" }],
    ["library-light-en", { width: 1440, height: 900, appearance: "light", language: "en" }],
    ["library-light-min", { width: 1024, height: 680, appearance: "light", language: "zh" }],
    ["library-light-wide", { width: 1600, height: 1000, appearance: "light", language: "zh" }],
  ] as const) {
    const app = await launch(options);
    await app.waitUntil(() => app.texts().length > 12, { timeout: 8000 });
    await settle();
    await snapshot(app, `tour-${name}`);
  }
});

test("the editor and what opens over it", async () => {
  const app = await launch({ width: 1440, height: 900, appearance: "light", language: "zh" });
  await app.press("text:Sam Taylor — Resume");
  await ready(app, "导出");
  await settle(1000);
  await snapshot(app, "tour-editor-light");
  await app.press("id:export");
  await settle(500);
  await snapshot(app, "tour-export-light");
  await app.press("id:export-close");
  await settle(400);
  await app.press("id:settings");
  await settle(500);
  await snapshot(app, "tour-settings-light");
  await app.press("id:settings");
  await app.setViewport(1024, 680);
  await settle(600);
  await snapshot(app, "tour-editor-min");
  await app.setViewport(1440, 900);
  await app.press("id:settings");
  await settle(300);
  await app.press("id:appearance-dark");
  await settle(500);
  await app.press("id:settings-dialog-close").catch(() => undefined);
  await settle(600);
  await snapshot(app, "tour-editor-dark");
});

test("a section's title under the pointer, hidden, named again and dragged", async () => {
  const app = await launch({ width: 1440, height: 900, appearance: "light", language: "zh" });
  await app.press("text:Sam Taylor — Resume");
  await ready(app, "导出");
  await settle(1000);
  // What a title does comes out from under the pointer: to hide it, to name it again, to drag it.
  await app.hover("id:section-work");
  await settle(300);
  await snapshot(app, "tour-section-pointer");
  // A hidden section stays in the list, dimmed and saying so, and is off the page.
  await app.press("id:section-skills-eye");
  await app.waitUntil(() => app.texts().includes("已隐藏") && !app.shows("id:block-skills-section"), { timeout: 4000 });
  await app.hover("id:section-skills");
  await settle(700);
  await snapshot(app, "tour-section-hidden");
  // A name is written on the title, and the page takes it as it is written.
  await app.press("id:section-work-rename");
  await app.waitUntil(() => app.shows("id:section-work-name"), { timeout: 4000 });
  await app.type("id:section-work-name", "实习经历");
  await settle(600);
  await snapshot(app, "tour-section-rename");
  await app.keyboard.press("enter");
  await app.waitUntil(() => !app.shows("id:section-work-name"), { timeout: 4000 });
  await settle(600);
  // The grip is dragged past the middle of the education's title, which lies under the work's own records: the page and the list follow.
  // No host that draws holds a drag half-way, so what the drag looks like as it moves is not in the tour.
  const grip = app.layout("id:section-work-grip")!;
  const education = app.layout("id:section-education-grip")!;
  await app.drag("id:section-work-grip", { y: education.y + education.height / 2 + 24 - (grip.y + grip.height / 2) });
  await settle(900);
  await snapshot(app, "tour-section-dropped");
});

// Six pictures and the waits that let each motion finish before one is taken, which come to half a test's usual budget before anything is slow: this one has more.
test("the library's menus, dialogs and list", async () => {
  const app = await launch({ width: 1440, height: 900, appearance: "light", language: "zh" });
  await settle();
  await app.press("id:library-new");
  await settle(450);
  await snapshot(app, "tour-library-new-menu");
  await app.press("id:library-new-template");
  await settle(700);
  await snapshot(app, "tour-template-chooser");
  // A choice starts a resume in it; the library is gone back to once the word of it has gone.
  await app.press("id:choose-classic");
  await settle(600);
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 4000 });
  await settle(5500);
  await app.press("id:import");
  await settle(500);
  await snapshot(app, "tour-import");
  await app.press("id:import-cancel");
  await settle(400);
  await app.press("id:view-list");
  await settle(500);
  await snapshot(app, "tour-library-list");
  await app.press("id:view-grid");
  await settle(300);
  const id = JSON.parse(app.storage()["merit.library.v1"]).resumes[0].id;
  await app.press(`id:resume-${id}-menu`);
  await settle(450);
  await snapshot(app, "tour-card-menu");
  await app.press(`id:resume-${id}-menu-rename`);
  await settle(500);
  await snapshot(app, "tour-rename");
  await app.press("id:rename-cancel");
  await settle(300);
  await app.press(`id:resume-${id}-menu`);
  await settle(300);
  await app.press(`id:resume-${id}-menu-duplicate`);
  await settle(700);
  await snapshot(app, "tour-toast");
  await app.press(`id:resume-${id}-menu`);
  await settle(300);
  await app.press(`id:resume-${id}-menu-delete`);
  await settle(600);
  await snapshot(app, "tour-delete-confirm");
  await app.press("id:confirm-cancel");
}, 60000);

test("the compact layout, with the fields forward", async () => {
  const app = await launch({ width: 1440, height: 900, appearance: "light", language: "zh" });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await settle(900);
  await app.setViewport(900, 700);
  await settle(800);
  await snapshot(app, "tour-editor-compact");
  await app.press("id:toggle-fields");
  await settle(700);
  await snapshot(app, "tour-compact-fields");
});

test("the header: several tabs, a long name, and the pointer at rest", async () => {
  const sample = createSampleResume();
  // The same resume three times over, one under a name too long for its tab, all open at once.
  const long = { ...sample, id: "long", name: "Alexandra Montgomery — Senior Product Designer — Resume (Copy) 3" };
  const other = { ...sample, id: "other", name: "王小明" };
  const app = await launch(
    { width: 1440, height: 900, appearance: "dark", language: "zh" },
    {
      "merit.library.v1": JSON.stringify({ version: 1, resumes: [sample, long, other] }),
      "merit.session.v1": JSON.stringify({ open: ["long", sample, "other"], active: null }),
    },
  );
  // The library is in front, as the app starts when it left it there; the tabs wait above it.
  await settle(600);
  await snapshot(app, "tour-header-tabs-library");
  await app.press("id:tab-other");
  await ready(app, "导出");
  await settle(600);
  await snapshot(app, "tour-header-tabs");
  await app.hover("id:new-tab");
  await settle(300);
  await snapshot(app, "tour-header-hover-new");
  await app.hover("id:tab-library");
  await settle(300);
  await snapshot(app, "tour-header-hover-tab");
  // The current tab under the pointer keeps its fill.
  await app.hover("id:tab-other");
  await settle(300);
  await snapshot(app, "tour-header-hover-selected");
  await app.press("id:tab-library");
  await app.waitUntil(() => app.shows("id:library-search"), { timeout: 4000 });
  await settle(400);
  await app.hover("id:import");
  await settle(300);
  await snapshot(app, "tour-header-hover-import");
});

test("the header with more tabs than it has room for", async () => {
  const sample = createSampleResume();
  const names = ["Sam Taylor — Resume", "Alexandra Montgomery — Resume", "王小明 — 产品设计师", "Grace Hopper — Resume (Copy)", "Ada — Resume", "Linus — Resume", "Margaret — Resume"];
  const resumes = names.map((name, at) => ({ ...sample, id: `tab-${at}`, name }));
  const app = await launch(
    { width: 1440, height: 900, appearance: "dark", language: "zh" },
    {
      "merit.library.v1": JSON.stringify({ version: 1, resumes }),
      "merit.session.v1": JSON.stringify({ open: resumes.map((resume) => resume.id), active: null }),
    },
  );
  await settle(600);
  await snapshot(app, "tour-header-many-library");
  // The editor's actions are the wider: the tabs have less room beside them.
  await app.press("id:tab-tab-2");
  await ready(app, "导出");
  await app.setViewport(1024, 680);
  await settle(600);
  // The pointer rests where the press left it; a tab that moved under it would be lit in the picture. The strip's middle is its empty room, on every target.
  await app.hover("id:app-tab-strip");
  await settle(300);
  await snapshot(app, "tour-header-many-min");
});
