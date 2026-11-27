import { expect, open, test } from "nsh/test";
import { snapshot } from "../testing/screenshots";

const texts = (app: Awaited<ReturnType<typeof open>>) => app.texts().join(" | ");

/** Opens the app on the document `tab`. */
async function openEditor(tab: string) {
  const app = await open("../../App.tsx");
  await app.setViewport(1600, 1000);
  await app.press(`id:tab-${tab}`);
  return app;
}

test("a document tab opens the editor", async () => {
  const app = await openEditor("sam-taylor");
  expect(app.shows("id:editor")).toBe(true);
  expect(app.shows("id:home")).toBe(false);
  const text = texts(app);
  for (const label of ["Back", "Fields", "Outline", "Page Layout", "Avatar", "Basic Fields", "Custom Fields", "Text", "Theme Color", "Page", "Margins", "Columns", "Edited"]) {
    expect(text).toContain(label);
  }
  expect(text).toContain("LLM & Agent Development");
  expect(text).toContain("Fabrikam Labs");

  await app.press("id:back");
  expect(app.shows("id:home")).toBe(true);
  expect(app.shows("id:editor")).toBe(false);
});

test("the editor keeps the design's layout", async () => {
  const app = await openEditor("sam-taylor");
  const sidebar = app.layout("id:fields-sidebar");
  const inspector = app.layout("id:inspector");
  const paper = app.layout("id:paper");
  const toolbar = app.layout("id:float-toolbar");
  const status = app.layout("id:status-bar");
  // the window the test host opens may differ from the viewport asked of it
  const window = app.layout("id:app");
  const width = window?.width ?? 0;
  const height = window?.height ?? 0;
  expect(width).toBeGreaterThanOrEqual(1280);
  expect(sidebar?.width).toBe(260);
  expect(inspector?.x).toBe(width - 300);
  expect(inspector?.width).toBe(300);
  expect(paper?.width).toBe(740);
  expect(paper?.x).toBe(260 + (width - 260 - 300 - 740) / 2);
  expect(toolbar?.x).toBe(260 + 12);
  expect(status?.y).toBe(height - 28);
  // the paper's bottom is cut by the preview, as a page longer than the window
  expect(status?.y).toBeLessThan((paper?.y ?? 0) + (paper?.height ?? 0));
});

test("the editor follows the window's width", async () => {
  const app = await openEditor("sam-taylor");

  await app.setViewport(1200, 800);
  expect(app.layout("id:fields-sidebar")?.width).toBe(232);
  expect(app.layout("id:inspector")?.width).toBe(264);
  const narrow = app.layout("id:paper-box");
  expect(narrow?.width).toBeLessThan(740);
  expect(narrow?.x).toBeGreaterThan(232);
  await snapshot(app, "editor-1200-dark");

  await app.setViewport(900, 700);
  expect(app.layout("id:fields-sidebar")).toBeNull();
  expect(app.layout("id:inspector")).toBeNull();
  expect(app.layout("id:paper-box")?.x).toBeGreaterThan(0);
  await snapshot(app, "editor-900-dark");
});

test("the editor follows the appearance", async () => {
  const app = await openEditor("backend");
  await app.setColorScheme("light");
  expect(app.viewStyle("id:paper")?.backgroundColor).toBe("#ffffffff");
  await snapshot(app, "editor-1600-light");
  await app.setColorScheme("dark");
  expect(app.viewStyle("id:paper")?.backgroundColor).toBe("#242424ff");
  await snapshot(app, "editor-1600-dark");
});

test("the editor fits the window sizes the desktop app allows", async () => {
  const app = await openEditor("sam-taylor");
  for (const [width, height] of [
    [1440, 900],
    [1024, 680],
  ]) {
    await app.setViewport(width, height);
    const window = app.layout("id:app");
    expect(window?.height).toBe(height);
    // the status line is the window's last row, under the preview
    const status = app.layout("id:status-bar");
    expect((status?.y ?? 0) + (status?.height ?? 0)).toBe(height);
    const preview = app.layout("id:preview");
    expect(preview?.y).toBe((app.layout("id:app-title-bar")?.height ?? 0));
    expect((preview?.y ?? 0) + (preview?.height ?? 0)).toBe(status?.y ?? 0);
    // the paper, scaled, is inside the preview
    const paper = app.layout("id:paper-box");
    expect(paper?.x ?? 0).toBeGreaterThanOrEqual(preview?.x ?? 0);
    expect((paper?.x ?? 0) + (paper?.width ?? 0)).toBeLessThanOrEqual((preview?.x ?? 0) + (preview?.width ?? 0) + 0.5);
    // the toolbar is in the preview, over its margin or above the paper: never over the paper
    const toolbar = app.layout("id:float-toolbar");
    expect(toolbar).not.toBeNull();
    const beside = (toolbar?.x ?? 0) + (toolbar?.width ?? 0) <= (paper?.x ?? 0) || (toolbar?.x ?? 0) >= (paper?.x ?? 0) + (paper?.width ?? 0);
    const above = (toolbar?.y ?? 0) + (toolbar?.height ?? 0) <= (paper?.y ?? 0);
    expect(beside || above).toBe(true);
    await snapshot(app, `editor-${width}x${height}-dark`);
  }
});
