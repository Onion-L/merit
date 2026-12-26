import { computed, windowSize } from "nsh";

export type Viewport = "compact" | "medium" | "wide";

export const VIEWPORT_MEDIUM = 1024;
export const VIEWPORT_WIDE = 1280;

export const viewport = computed<Viewport>(() => {
  const width = windowSize().width;
  return width >= VIEWPORT_WIDE ? "wide" : width >= VIEWPORT_MEDIUM ? "medium" : "compact";
});

export function responsive(wide: number, medium: number, compact: number): number {
  const current = viewport();
  return current === "wide" ? wide : current === "medium" ? medium : compact;
}
