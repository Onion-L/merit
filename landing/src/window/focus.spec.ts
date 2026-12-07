// Where the keyboard focus stands once the inspector is drawn again: the rule alone, as a run without a page can check it. The drawing is
// looked at in a browser (see AGENTS.md).
import { describe, expect, test } from "bun:test";
import { FONT_ROW, controlOf, focusAfterRedraw } from "./focus";
import type { Named } from "./focus";

/** An element as far as the rule reads it: what its attributes say. */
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
    // Opened with Enter: the row goes on holding the focus, so that Escape and Enter reach the inspector and not the page.
    expect(focusAfterRedraw(FONT_ROW, true)).toBe(FONT_ROW);
    expect(focusAfterRedraw(FONT_ROW, false)).toBe(FONT_ROW);
    expect(focusAfterRedraw('[data-font="georgia"]', true)).toBe('[data-font="georgia"]');
    // Chosen with Enter, or left with Escape: the option is gone, and the focus goes back to what the menu was opened from.
    expect(focusAfterRedraw('[data-font="georgia"]', false)).toBe(FONT_ROW);
    // Another control is where it was, with the menu open or closed; where nothing had the focus, nothing does.
    expect(focusAfterRedraw(controlOf(thumb), true)).toBe('[data-testid="template-option-swiss"]');
    expect(focusAfterRedraw(null, true)).toBeNull();
    expect(focusAfterRedraw(null, false)).toBeNull();
  });
});
