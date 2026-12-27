import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import theme from "../../../theme.json";
import { standInForThePage } from "./testing";

standInForThePage();
const { meritEngine } = await import("./engine");
const { fieldsPanelHTML } = await import("./render");

test("the demo matches the editor's light text colors and keeps controls separate", () => {
  const css = readFileSync(new URL("./window.css", import.meta.url), "utf8");
  const colors = Object.fromEntries(Array.from(css.matchAll(/--([\w-]+):\s*(#[\da-f]+)/gi), ([, key, value]) => [key, value]));
  const light = theme.cssVars.light;
  expect(colors["muted-text"]).toBe(light["muted-foreground"]);
  expect(colors.faint).toBe(light["faint-foreground"]);
  expect(colors.muted).toBe(light["muted-control"]);
});

describe("the fields panel's foot", () => {
  const engine = meritEngine();
  const atEnd = engine.seek(engine.duration);
  const row = '<div class="add" data-testid="add-module">';

  test("the row that adds a module stands at its foot, after the last section, in each language the window speaks", () => {
    const zh = fieldsPanelHTML(atEnd, "zh");
    expect(zh.includes(row)).toBe(true);
    expect(zh.indexOf(row)).toBeGreaterThan(zh.lastIndexOf('data-testid="section-wrap-'));
    expect(zh.includes("添加模块")).toBe(true);
    const en = fieldsPanelHTML(atEnd, "en");
    expect(en.includes(row)).toBe(true);
    expect(en.includes("添加模块")).toBe(false);
    expect(en.includes("Add module")).toBe(true);
  });
});

test("the demo follows the body size and shows the editor's alignment and list tools", () => {
  const engine = meritEngine();
  const frame = engine.seek(engine.duration, { style: { fontSize: 12 } });
  const html = fieldsPanelHTML(frame, "zh");
  expect(html).toContain('data-testid="input-summary-size"');
  expect(html).toContain("12 pt");
  expect(html).toContain('data-testid="input-summary-align"');
  expect(html).toContain('data-testid="input-skills-ordered"');
  expect(html).not.toContain('data-testid="input-summary-undo"');
  expect(frame.sig.left).not.toBe(engine.seek(engine.duration).sig.left);
});

test("the demo updates the photo switch when a portrait first appears", () => {
  const engine = meritEngine();
  const blank = engine.seek(0);
  const sample = engine.seek(engine.duration);
  expect(blank.resume.basics.avatar).toBeNull();
  expect(sample.resume.basics.avatar).not.toBeNull();
  expect(sample.sig.insp).not.toBe(blank.sig.insp);
});
