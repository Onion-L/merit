import { expect, open, test } from "nsh/test";

const texts = (app: Awaited<ReturnType<typeof open>>) => app.texts().join(" | ");

test("the title bar shows the brand, the tabs and the actions", async () => {
  const app = await open("./App.tsx");
  await app.setViewport(1600, 1000);
  expect(app.texts()[0]).toBe("merit");
  for (const label of ["主页", "Sam Taylor — Resume", "Backend Intern CV", "导出"]) expect(texts(app)).toContain(label);
  for (const id of ["new-tab", "undo", "redo", "export", "settings"]) expect(app.shows(`id:${id}`)).toBe(true);
  expect(app.layout("id:app-title-bar")?.height).toBe(48);
});

test("the title bar follows the appearance", async () => {
  const app = await open("./App.tsx");
  await app.setViewport(1600, 1000);
  await app.setColorScheme("light");
  expect(app.viewStyle("id:app-title-bar")?.backgroundColor).toBe("#f4f3f0ff");
  expect(app.viewStyle("id:export")?.backgroundColor).toBe("#1b1b1aff");
  await app.setColorScheme("dark");
  expect(app.viewStyle("id:app-title-bar")?.backgroundColor).toBe("#202020ff");
  expect(app.viewStyle("id:export")?.backgroundColor).toBe("#e4e4e4ff");
});
