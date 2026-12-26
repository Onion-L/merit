// The library's card entrance: a first arrival can move, a remount cannot.
import { expect, test } from "nsh/test";
import { claimCardEntrance, easeOutCurve, popupMotion } from "./motion";

test("a library card can claim its entrance only once", () => {
  const entered = new Set<string>();
  expect(claimCardEntrance(entered, "one", 2)).toEqual({ enter: "fadeInUp", delay: 70 });
  // A different index represents the same card returning after a filter, sort or view change.
  expect(claimCardEntrance(entered, "one", 0)).toEqual({ initial: { opacity: 1 } });
  // A new résumé still arrives; the existing stagger cap remains 8 * 35 = 280ms.
  expect(claimCardEntrance(entered, "two", 9)).toEqual({ enter: "fadeInUp", delay: 280 });
  // Registry lifetime is one Library, not the whole JavaScript module.
  expect(claimCardEntrance(new Set<string>(), "one", 0)).toEqual({ enter: "fadeInUp", delay: 0 });
});

test("popupMotion anchors origin to alignment with strong ease-out and faster exit", () => {
  const start = popupMotion("start");
  expect(start.popupStyle.transformOrigin).toBe("top left");
  expect(start.popupStyle.transitionProperty).toBe("transform, opacity");
  expect(start.popupStyle.transitionDuration).toBe(150);
  expect(start.popupStyle.transitionTimingFunction).toBe(easeOutCurve);
  expect(start.popupEndingStyle.transitionDuration).toBe(110);

  const end = popupMotion("end");
  expect(end.popupStyle.transformOrigin).toBe("top right");
  expect(end.popupStyle.transitionDuration).toBe(150);
  expect(end.popupEndingStyle.transitionDuration).toBe(110);
});
