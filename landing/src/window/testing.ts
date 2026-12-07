/* What the layout and the animation ask of a page, for a run without one: a text engine that sets each character as
   wide as half its size. It is enough to check what the script writes and when; how the page truly measures and sets
   its text is read off the app itself (see AGENTS.md). */
const sizeOf = (font: string): number => Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
const measuring = {
  font: "",
  measureText: (text: string): { width: number } => ({ width: [...text].length * sizeOf(measuring.font) * 0.5 }),
};

/** Stands in for the page the layout measures its text in. Called before the modules that measure are loaded. */
export function standInForThePage(): void {
  (globalThis as { document?: unknown }).document = { createElement: () => ({ getContext: () => measuring }) };
}
