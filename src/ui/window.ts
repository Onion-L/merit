// The window's size as the layout reads it. NSH's breakpoint classes follow
// the window on the web but not on macOS (0.7.2), so the layout asks here.
import { computed, windowSize } from "nsh";

/** `wide` from 1280 points, `medium` from 1024, `compact` below. */
export type Viewport = "compact" | "medium" | "wide";

export const VIEWPORT_MEDIUM = 1024;
export const VIEWPORT_WIDE = 1280;

/** The window's width class (reactive). */
export const viewport = computed<Viewport>(() => {
  const width = windowSize().width;
  return width >= VIEWPORT_WIDE ? "wide" : width >= VIEWPORT_MEDIUM ? "medium" : "compact";
});

/** A length that follows the window: its value in each width class. */
export function responsive(wide: number, medium: number, compact: number): number {
  const current = viewport();
  return current === "wide" ? wide : current === "medium" ? medium : compact;
}
