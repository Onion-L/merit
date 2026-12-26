const sizeOf = (font: string): number => Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
const measuring = {
  font: "",
  measureText: (text: string): { width: number } => ({ width: [...text].length * sizeOf(measuring.font) * 0.5 }),
};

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

export function standInForThePage(): void {
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => (tag === "canvas" ? { getContext: () => measuring } : element()),
    body: { appendChild: () => undefined },
  };
}
