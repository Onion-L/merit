import type { MotionOptions } from "nsh";

export const motion = {
  fast: 120,
  base: 200,
  slow: 300,
  spring: { stiffness: 520, damping: 44, mass: 1 },
  fold: { stiffness: 1000, damping: 63, mass: 1 },
  layoutSpring: { type: "spring", stiffness: 520, damping: 44, mass: 1 } as const,
} as const;

export const easeOutCurve = "cubic-bezier(0.23, 1, 0.32, 1)" as const;
export const easeDrawerCurve = "cubic-bezier(0.32, 0.72, 0, 1)" as const;

export const feedback = "transition duration-[120ms] ease-out";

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

const cardEnter = "fadeInUp" as const;

const stagger = (index: number) => Math.min(index, 8) * 35;

export function claimCardEntrance(entered: Set<string>, id: string, index: number): MotionOptions {
  if (entered.has(id)) return { initial: { opacity: 1 } };
  entered.add(id);
  return { enter: cardEnter, delay: stagger(index) };
}
