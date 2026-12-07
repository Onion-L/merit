/* What the layout and the animation ask of a page, for a run without one: a text engine that sets each character as
   wide as half its size, and an element as the window's drawing probes a line with. Enough to check what the script
   writes and when; how the page truly measures and sets its text is read off the app itself (see AGENTS.md). */
const sizeOf = (font: string): number => Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
const measuring = {
  font: "",
  measureText: (text: string): { width: number } => ({ width: [...text].length * sizeOf(measuring.font) * 0.5 }),
};

/** An element as the drawing's line probe uses one: its style takes what is written to it, its box is as high as the font's size makes a line. */
const element = () => {
  const style = { cssText: "" };
  return {
    style,
    textContent: "",
    appendChild: () => undefined,
    remove: () => undefined,
    getBoundingClientRect: () => ({ height: sizeOf(style.cssText) * 1.15 }),
  };
};

/** Stands in for the page. Called before the modules that measure are loaded. */
export function standInForThePage(): void {
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => (tag === "canvas" ? { getContext: () => measuring } : element()),
    body: { appendChild: () => undefined },
  };
}
