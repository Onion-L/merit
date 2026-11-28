// A tour of the app for review: opens each screen as a user reaches it and
// keeps a picture under `.nsh/screenshots/` where a run draws (on a target).
import { open, test } from "nsh/test";
import type { App } from "nsh/test";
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

/** The app as a user has it who chose this language and appearance. */
async function launch(options: Options) {
  const app = await open("../../App.tsx", {
    ...options,
    platform: "macos",
    storage: { "merit.settings.v1": JSON.stringify({ language: options.language, appearance: options.appearance }) },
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
});

test("the editor's outline, a record's menu, and the compact layout", async () => {
  const app = await launch({ width: 1440, height: 900, appearance: "light", language: "zh" });
  await app.press("text:Sam Taylor — Resume");
  await app.waitUntil(() => app.texts().includes("导出"), { timeout: 5000 });
  await settle(900);
  await app.press("id:panel-view-outline");
  await settle(500);
  await snapshot(app, "tour-editor-outline");
  await app.press("id:panel-view-fields");
  await settle(300);
  await app.setViewport(900, 700);
  await settle(800);
  await snapshot(app, "tour-editor-compact");
  await app.press("id:toggle-fields");
  await settle(700);
  await snapshot(app, "tour-compact-fields");
});
