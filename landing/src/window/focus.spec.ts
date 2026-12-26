import { describe, expect, test } from "bun:test";
import { FONT_ROW, controlOf, focusAfterRedraw } from "./focus";
import type { Named } from "./focus";

const element = (attributes: Record<string, string>): Named => ({ getAttribute: (name: string) => attributes[name] ?? null });

describe("the inspector's focus across a drawing", () => {
  const row = element({ "data-testid": "row-font", "data-font-trigger": "1" });
  const option = element({ "data-font": "georgia" });
  const thumb = element({ "data-testid": "template-option-swiss", "data-template": "swiss" });

  test("a control is named by what finds it again: its test id, or the font an option of the menu stands for; what is neither is no control", () => {
    expect(controlOf(row)).toBe(FONT_ROW);
    expect(controlOf(option)).toBe('[data-font="georgia"]');
    expect(controlOf(thumb)).toBe('[data-testid="template-option-swiss"]');
    expect(controlOf(element({ class: "fopt" }))).toBeNull();
    expect(controlOf(null)).toBeNull();
  });

  test("the focus stands on the control it stood on, and, where that was an option of a font menu that closed, on the row that opens the menu", () => {
    expect(focusAfterRedraw(FONT_ROW, true)).toBe(FONT_ROW);
    expect(focusAfterRedraw(FONT_ROW, false)).toBe(FONT_ROW);
    expect(focusAfterRedraw('[data-font="georgia"]', true)).toBe('[data-font="georgia"]');
    expect(focusAfterRedraw('[data-font="georgia"]', false)).toBe(FONT_ROW);
    expect(focusAfterRedraw(controlOf(thumb), true)).toBe('[data-testid="template-option-swiss"]');
    expect(focusAfterRedraw(null, true)).toBeNull();
    expect(focusAfterRedraw(null, false)).toBeNull();
  });
});
