// The drag of a section on its own: from where the pointer is, among places
// measured for it, what the drag marks and the one move letting go makes.
import { expect, test } from "nsh/test";
import type { PanEvent, ViewRef } from "nsh";
import { orderedModules } from "../domain/resume";
import type { SectionKey } from "../domain/resume";
import { listDrag, recordLine } from "./reorder";

/** A view of `height` points at `top` of the page, as `measure` says of it. */
const ref = (top: number, height: number): ViewRef =>
  ({ measure: async () => ({ bounds: { origin: { x: 12, y: top }, size: { width: 260, height } }, pagePosition: { x: 12, y: top } }) }) as unknown as ViewRef;

/** The middle of each section's title in the list below, in the page's points. */
const middle = (at: number): number => 66 + 36 * at;

/** The panel's top and bottom in the page's points. */
const TOP = 48;
const BOTTOM = 888;

/** A pan event that began at `y` and moved `by`. */
const pan = (y: number, by: number, cancelled = false): PanEvent => ({ cancelled, origin: { x: 256, y }, translation: { x: 0, y: by }, velocity: { x: 0, y: 0 } });

/** Lets what a drag has to measure be measured. */
const laid = () => new Promise<void>((done) => setTimeout(done, 0));

/** The list of the seven sections stacked, and what the drag in it does. */
function listed() {
  const moves: [SectionKey, SectionKey | null][] = [];
  const scrolls: number[] = [];
  const drag = listDrag({
    order: () => [...orderedModules],
    move: (module, before) => moves.push([module, before]),
    scrollBy: (by) => scrolls.push(by),
  });
  drag.panel(ref(TOP, BOTTOM - TOP));
  orderedModules.forEach((module, at) => drag.row(module)(ref(TOP + 36 * at, 36)));
  return { drag, moves, scrolls };
}

test("as a drag begins the section is over its own place: nothing is marked, and letting go there moves nothing", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  // The floating title sits over the title it came from, and has not travelled.
  expect(drag.key()).toBe("work");
  expect(drag.top()).toBe(36);
  expect(drag.travel()).toBe(0);
  expect(drag.before()).toBe("education");
  expect(drag.landsAfter()).toBe(null);
  expect(drag.moves()).toBe(false);
  grip.onPanEnd(pan(middle(1), 0));
  expect(moves).toEqual([]);
  expect(drag.key()).toBe(null);
});

test("dragged past the middle of the next title, the section comes after that one, whose block is ringed, and the line is before the one after it", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  // Still over the work's own records: nothing is said to move.
  drag.move(middle(2) - 1);
  expect(drag.before()).toBe("education");
  expect(drag.landsAfter()).toBe(null);
  expect(drag.moves()).toBe(false);
  // Ten points under the middle of the education's title: the work comes after the education.
  drag.move(middle(2) + 10);
  expect(drag.travel()).toBe(middle(2) + 10 - middle(1));
  expect(drag.before()).toBe("projects");
  expect(drag.landsAfter()).toBe("education");
  expect(drag.moves()).toBe(true);
  grip.onPanEnd(pan(middle(1), middle(2) + 10 - middle(1)));
  expect(moves).toEqual([["work", "projects"]]);
  expect(drag.landsAfter()).toBe(null);
  expect(drag.before()).toBe(null);
});

test("dragged to the end of the list, the section comes after the last one, which is ringed, and the line is below it", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("skills");
  grip.onPanStart(pan(middle(4), 0));
  await laid();
  await laid();
  drag.move(400);
  expect(drag.before()).toBe(null);
  expect(drag.landsAfter()).toBe("languages");
  expect(drag.moves()).toBe(true);
  grip.onPanEnd(pan(middle(4), 400 - middle(4)));
  expect(moves).toEqual([["skills", null]]);
});

test("a second drag starts at its own row, and release uses the pan even without a pointer move", async () => {
  const { drag, moves } = listed();
  const first = drag.grip("work");
  first.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  drag.move(middle(3) + 10);
  expect(drag.travel()).toBe(82);
  first.onPanEnd(pan(middle(1), 82));
  expect(moves).toEqual([["work", "skills"]]);

  const second = drag.grip("education");
  second.onPanStart(pan(middle(2), 0));
  await laid();
  await laid();
  expect(drag.key()).toBe("education");
  expect(drag.top()).toBe(72);
  expect(drag.travel()).toBe(0);
  expect(drag.moves()).toBe(false);
  second.onPanEnd(pan(middle(2), -46));
  expect(moves).toEqual([["work", "skills"], ["education", "work"]]);
});

test("dragged up past the middle of the title above it, the section goes before that one: the line is above it, and the ring is around the block before that", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("education");
  grip.onPanStart(pan(middle(2), 0));
  await laid();
  await laid();
  drag.move(middle(1) - 10);
  expect(drag.travel()).toBe(-46);
  expect(drag.before()).toBe("work");
  expect(drag.landsAfter()).toBe("summary");
  expect(drag.moves()).toBe(true);
  grip.onPanEnd(pan(middle(2), -46));
  expect(moves).toEqual([["education", "work"]]);
});

test("dragged above the first title, the section goes first, and nothing is ringed: there is none it comes after", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  drag.move(middle(0) - 10);
  expect(drag.before()).toBe("summary");
  expect(drag.landsAfter()).toBe(null);
  expect(drag.moves()).toBe(true);
  grip.onPanEnd(pan(middle(1), -56));
  expect(moves).toEqual([["work", "summary"]]);
});

test("a drag the system cancelled moves nothing, and what it marked is dropped", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  drag.move(middle(2) + 10);
  expect(drag.landsAfter()).toBe("education");
  grip.onPanEnd(pan(middle(1), 46, true));
  expect(moves).toEqual([]);
  expect(drag.key()).toBe(null);
  expect(drag.landsAfter()).toBe(null);
  expect(drag.moves()).toBe(false);
});

test("letting go before the places are measured leaves the section where it is, rather than sending it to the end", async () => {
  const { drag, moves } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  grip.onPanEnd(pan(middle(1), 300));
  expect(moves).toEqual([]);
  // What the drag had not measured yet is dropped with it: nothing is left marked.
  await laid();
  await laid();
  expect(drag.landsAfter()).toBe(null);
  expect(drag.moves()).toBe(false);
});

test("while the pointer rests at an edge of the list, the list scrolls by itself: down at the bottom, up at the top", async () => {
  const { drag, scrolls } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  // In the middle of the list nothing scrolls.
  await new Promise<void>((done) => setTimeout(done, 80));
  expect(scrolls).toEqual([]);
  drag.move(BOTTOM - 10);
  await new Promise<void>((done) => setTimeout(done, 120));
  expect(scrolls.length).toBeGreaterThan(0);
  expect(scrolls.every((by) => by === 8)).toBe(true);
  drag.move(TOP + 10);
  await new Promise<void>((done) => setTimeout(done, 120));
  expect(scrolls.filter((by) => by === -8).length).toBeGreaterThan(0);
  grip.onPanEnd(pan(middle(1), 0));
  // Once the drag is over the list stops scrolling by itself.
  const count = scrolls.length;
  await new Promise<void>((done) => setTimeout(done, 80));
  expect(scrolls.length).toBe(count);
});

test("cancel stops an active drag and its edge auto-scroll without moving anything", async () => {
  const { drag, moves, scrolls } = listed();
  const grip = drag.grip("work");
  grip.onPanStart(pan(middle(1), 0));
  await laid();
  await laid();
  drag.move(BOTTOM - 10);
  await new Promise<void>((done) => setTimeout(done, 80));
  expect(scrolls.length).toBeGreaterThan(0);
  expect(drag.key()).toBe("work");
  expect(drag.moves()).toBe(true);

  drag.cancel();
  expect(drag.key()).toBe(null);
  expect(drag.before()).toBe(null);
  expect(drag.landsAfter()).toBe(null);
  expect(drag.moves()).toBe(false);
  expect(drag.travel()).toBe(0);
  expect(moves).toEqual([]);

  const count = scrolls.length;
  await new Promise<void>((done) => setTimeout(done, 80));
  expect(scrolls.length).toBe(count);
});

test("a record's line is drawn in the section being dragged alone, under its last row at the end", () => {
  const work = ["first", "second"];
  // Over its own place, the record marks nothing.
  expect(recordLine(work, "work", "work", "first", "second", "second")).toBe(null);
  // At the end, the line is below the last row that is not the dragged one.
  expect(recordLine(work, "work", "work", "first", null, "second")).toBe("below");
  // Before the one above it, the line is above that row.
  expect(recordLine(work, "work", "work", "second", "first", "first")).toBe("above");
  // Every section's last row hears no `before` at the end: only the section being dragged shows the line.
  expect(recordLine(["first", "second"], "education", "work", "first", null, "second")).toBe(null);
  // With nothing dragged, nothing is marked.
  expect(recordLine(work, "work", null, null, null, "second")).toBe(null);
});
