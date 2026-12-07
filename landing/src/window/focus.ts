/* Where the keyboard focus stands in the inspector once the inspector is drawn again. Its controls are new elements each time the inspector is
   (it is set whole), so without this the focus fell to the page, where no key of the inspector is heard: a font menu opened with Enter could
   not be closed with Escape. The rule is apart from the drawing, that a run without a page may check it.

   It runs in a page only, beside `render.ts`. */

/** The row that opens the font menu, as a selector finds it. */
export const FONT_ROW = '[data-testid="row-font"]';
/** How an option of the font menu is named: the selector starts with this and ends with the font's name. */
const OPTION = '[data-font="';

/** What names a control of the inspector: the attribute it reads its name by. */
export interface Named {
  getAttribute(name: string): string | null;
}

/** The control an element of the inspector is, as a selector finds it again: by its test id, or by the font an option of the menu stands for. `null` for what is none of its controls. */
export function controlOf(element: Named | null): string | null {
  if (element === null) return null;
  const id = element.getAttribute("data-testid");
  if (id !== null) return `[data-testid="${id}"]`;
  const font = element.getAttribute("data-font");
  return font === null ? null : `[data-font="${font}"]`;
}

/** Where the focus stands once the inspector is drawn again: on the control it stood on, where that is still drawn. An option of the font menu is drawn only while the menu is open: where the focus stood on one and the menu closed, it stands on the row that opens the menu. */
export function focusAfterRedraw(control: string | null, fontMenuOpen: boolean): string | null {
  if (control === null) return null;
  return !fontMenuOpen && control.startsWith(OPTION) ? FONT_ROW : control;
}
