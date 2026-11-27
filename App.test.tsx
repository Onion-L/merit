import { expect, open, test } from "nsh/test";

const texts = (app: Awaited<ReturnType<typeof open>>) => app.texts().join(" | ");

/** The header has a title row where the platform has window controls (the desktops); the web has none. */
const titleRows = (app: Awaited<ReturnType<typeof open>>) => (app.shows("id:app-title-bar") ? 28 : 0);

test("the header is a slim title bar over a strip of tabs", async () => {
  const app = await open("./App.tsx");
  await app.setViewport(1600, 1000);
  const withTitle = titleRows(app) === 28;
  // the title bar names what is shown, centered in the window
  expect(app.shows("id:app-title-bar")).toBe(withTitle);
  if (withTitle) {
    expect(app.texts()[0]).toBe("merit");
    const title = app.layout("id:window-title");
    expect(Math.abs((title?.x ?? 0) + (title?.width ?? 0) / 2 - 800)).toBeLessThan(1);
    expect(app.layout("id:app-title-bar")?.height).toBe(28);
  }
  expect(app.layout("id:app-tab-strip")?.height).toBe(28);
  expect(app.layout("id:app-header")?.height).toBe(28 + titleRows(app));
  // the page starts right under the header
  expect(app.layout("id:home")?.y).toBe(28 + titleRows(app));

  // the strip holds the tabs, the way to add one, and the actions every screen has
  const text = texts(app);
  for (const label of ["主页", "Sam Taylor — Resume", "Backend Intern CV", "导出"]) expect(text).toContain(label);
  for (const id of ["tab-home", "tab-sam-taylor", "tab-backend", "new-tab", "undo", "redo", "export", "settings", "all-tabs"]) {
    expect(app.shows(`id:${id}`)).toBe(true);
  }
  // only a document's tab can be closed
  expect(app.shows("id:tab-home-close")).toBe(false);
  expect(app.shows("id:tab-sam-taylor-close")).toBe(true);
});

test("a tab's close button closes that document only", async () => {
  const app = await open("./App.tsx");
  await app.setViewport(1600, 1000);
  await app.press("id:tab-sam-taylor");
  expect(app.shows("id:editor")).toBe(true);
  // the header names the document shown: its tab, and the title bar where there is one
  expect(texts(app)).toContain("Sam Taylor — Resume");
  if (titleRows(app)) expect(app.texts()[0]).toBe("Sam Taylor — Resume");

  // closing a tab in the background neither selects it nor closes the one shown
  await app.press("id:tab-backend-close");
  expect(app.shows("id:tab-backend")).toBe(false);
  expect(app.shows("id:editor")).toBe(true);
  expect(app.shows("id:tab-sam-taylor")).toBe(true);

  // closing the shown document's tab leaves its screen for Home
  await app.press("id:tab-sam-taylor-close");
  expect(app.shows("id:tab-sam-taylor")).toBe(false);
  expect(app.shows("id:home")).toBe(true);
  if (titleRows(app)) expect(app.texts()[0]).toBe("merit");
});

test("the header follows the appearance", async () => {
  const app = await open("./App.tsx");
  await app.setViewport(1600, 1000);
  // the title row and the current tab are one surface
  await app.setColorScheme("light");
  if (titleRows(app)) expect(app.viewStyle("id:app-title-bar")?.backgroundColor).toBe("#ededecff");
  expect(app.viewStyle("id:tab-home")?.backgroundColor).toBe("#ededecff");
  expect(app.viewStyle("id:export")?.backgroundColor).toBe("#1b1b1aff");
  await app.setColorScheme("dark");
  if (titleRows(app)) expect(app.viewStyle("id:app-title-bar")?.backgroundColor).toBe("#202020ff");
  expect(app.viewStyle("id:tab-home")?.backgroundColor).toBe("#202020ff");
  expect(app.viewStyle("id:export")?.backgroundColor).toBe("#e4e4e4ff");
});
