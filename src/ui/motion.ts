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
  /** Popups and sheets: near-critically damped, settling cleanly without bounce. */
  spring: { stiffness: 520, damping: 44, mass: 1 },
  /** A section folding: quick and firm, stopping where it goes. */
  fold: { stiffness: 1000, damping: 63, mass: 1 },
  /** Layout: views moving to new places. */
  layoutSpring: { type: "spring", stiffness: 520, damping: 44, mass: 1 } as const,
} as const;

/** Strong ease-out curve for crisp entrances and interactive transitions. */
export const easeOutCurve = "cubic-bezier(0.23, 1, 0.32, 1)" as const;
/** Drawer slide curve for compact sheets entering and exiting from an edge. */
export const easeDrawerCurve = "cubic-bezier(0.32, 0.72, 0, 1)" as const;

/** The transition classes for feedback on a control. */
export const feedback = "transition duration-[120ms] ease-out";

/** Transition properties and origin for trigger-anchored popups: strong ease-out on enter, faster exit. */
export function popupMotion(align: "start" | "end" = "start") {
  return {
    popupStyle: {
      transformOrigin: align === "end" ? "top right" : "top left",
      transitionProperty: "transform, opacity",
      transitionDuration: 150,
      transitionTimingFunction: easeOutCurve,
    },
    popupStartingClass: "scale-95 opacity-0",
    popupEndingClass: "scale-[0.97] opacity-0",
    popupEndingStyle: {
      transitionDuration: 110,
    },
  };
}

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
