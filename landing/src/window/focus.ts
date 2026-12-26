export const FONT_ROW = '[data-testid="row-font"]';
const OPTION = '[data-font="';

export interface Named {
  getAttribute(name: string): string | null;
}

export function controlOf(element: Named | null): string | null {
  if (element === null) return null;
  const id = element.getAttribute("data-testid");
  if (id !== null) return `[data-testid="${id}"]`;
  const font = element.getAttribute("data-font");
  return font === null ? null : `[data-font="${font}"]`;
}

export function focusAfterRedraw(control: string | null, fontMenuOpen: boolean): string | null {
  if (control === null) return null;
  return !fontMenuOpen && control.startsWith(OPTION) ? FONT_ROW : control;
}
