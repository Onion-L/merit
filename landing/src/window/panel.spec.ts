import { describe, expect, test } from "bun:test";
import { standInForThePage } from "./testing";

standInForThePage();
const { meritEngine } = await import("./engine");
const { fieldsPanelHTML } = await import("./render");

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
