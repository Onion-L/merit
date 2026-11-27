import { expect, open, test } from "nsh/test";
import { snapshot } from "../testing/screenshots";

const texts = (app: Awaited<ReturnType<typeof open>>) => app.texts().join(" | ");

test("Home lists the recent files, the files and the templates", async () => {
  const app = await open("../../App.tsx");
  await app.setViewport(1600, 1000);
  const text = texts(app);
  for (const label of ["最近使用", "新建", "今天", "更早", "文件", "草稿", "模板库", "模板", "浏览全部"]) {
    expect(text).toContain(label);
  }
  expect(text).toContain("2 小时前 · 1 页");
  expect(text).toContain("3 天前 · A4 · 1 页");
  for (const id of ["file-sam-taylor", "file-backend", "file-english"]) expect(app.shows(`id:${id}`)).toBe(true);
  for (const id of ["template-classic", "template-serif", "template-two-column"]) expect(app.shows(`id:${id}`)).toBe(true);
  for (const id of ["recent-sam-taylor", "recent-referral", "recent-portfolio"]) expect(app.shows(`id:${id}`)).toBe(true);
});

test("Home follows the window's width", async () => {
  const app = await open("../../App.tsx");

  // wide: the recent column at 272 points, three cards in a row
  await app.setViewport(1600, 1000);
  await snapshot(app, "home-1600-dark");
  expect(app.layout("id:recent")?.width).toBe(272);
  const first = app.layout("id:file-sam-taylor");
  const second = app.layout("id:file-backend");
  const third = app.layout("id:file-english");
  expect(second?.x).toBeGreaterThan((first?.x ?? 0) + (first?.width ?? 0));
  expect(Math.abs((first?.width ?? 0) - (second?.width ?? 0))).toBeLessThanOrEqual(1);
  expect(third?.y).toBe(first?.y);

  // medium: a narrower recent column, two cards in a row
  await app.setViewport(1200, 800);
  expect(app.layout("id:recent")?.width).toBe(232);
  expect(app.layout("id:file-english")?.y).toBeGreaterThan(first?.y ?? 0);
  await snapshot(app, "home-1200-dark");

  // compact: no recent column, the cards take the whole width
  await app.setViewport(900, 700);
  expect(app.layout("id:recent")).toBeNull();
  expect(app.layout("id:file-sam-taylor")).not.toBeNull();
  await snapshot(app, "home-900-dark");
});

test("Home follows the appearance", async () => {
  const app = await open("../../App.tsx");
  await app.setViewport(1600, 1000);
  await app.setColorScheme("light");
  expect(app.viewStyle("id:file-sam-taylor")?.backgroundColor).toBe("#ffffffff");
  await snapshot(app, "home-1600-light");
  await app.setColorScheme("dark");
  expect(app.viewStyle("id:file-sam-taylor")?.backgroundColor).toBe("#1c1c1eff");
});

test("Home fits the window sizes the desktop app allows", async () => {
  const app = await open("../../App.tsx");
  for (const [width, height] of [
    [1440, 900],
    [1024, 680],
  ]) {
    await app.setViewport(width, height);
    const window = app.layout("id:app");
    expect(window?.height).toBe(height);
    // everything laid out stays inside the window: no sideways scrolling
    for (const id of ["app-title-bar", "files-head", "file-sam-taylor", "template-two-column"]) {
      const box = app.layout(`id:${id}`);
      expect(box).not.toBeNull();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width + 0.5);
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    }
    await snapshot(app, `home-${width}x${height}-dark`);
  }
});
