// The app's motion: how long things take and how they move, in one place, so
// that every transition in the app feels like the same hand. Motions follow
// the user's reduced-motion setting on their own.
import type { MotionOptions } from "nsh";

export const motion = {
  /** Hover and press feedback. */
  fast: 120,
  /** Popups, a panel opening. */
  base: 200,
  /** A screen changing. */
  slow: 300,
  /** Popups and sheets: out a little past where they stop, and settle. */
  spring: { stiffness: 520, damping: 34 },
  /** A section folding: quick and firm, stopping where it goes. */
  fold: { stiffness: 1000, damping: 63, mass: 1 },
  /** Layout: views moving to new places. */
  layoutSpring: { type: "spring", stiffness: 520, damping: 36, mass: 1 } as const,
} as const;

/** The transition classes for feedback on a control. */
export const feedback = "transition duration-100 ease-out";
/** The transition classes for something that opens. */
export const opening = "transition duration-200 ease-out";

/** A screen coming to the front: already there, and settling into place. */
export const screenEnter: { opacity: number[]; translateY: ({ value: number; easing: "easeOut" } | number)[] } = {
  opacity: [0.35, 1],
  translateY: [{ value: 6, easing: "easeOut" }, 0],
};

/** A card arriving with the ones beside it, one after another. */
const cardEnter = "fadeInUp" as const;

/** How far apart cards arrive, in milliseconds, and the most a card waits. */
const stagger = (index: number) => Math.min(index, 8) * 35;

/** Claims a résumé card's one entrance in this library, or gives its resting style on a later mount. */
export function claimCardEntrance(entered: Set<string>, id: string, index: number): MotionOptions {
  if (entered.has(id)) return { initial: { opacity: 1 } };
  entered.add(id);
  return { enter: cardEnter, delay: stagger(index) };
}
