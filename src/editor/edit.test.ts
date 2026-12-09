// The edits of a resume on their own: which of them undo together, and which each undo alone.
import { expect, test } from "nsh/test";
import { Storage } from "nsh";
import { createSampleResume } from "../domain/sample";
import { densityPresets, EXTRAS_LIMIT } from "../domain/resume";
import { bulletRich, emptyRich, plainRich, textOf } from "../domain/rich";
import type { RichRun, RichText } from "../domain/rich";
import { installTranslations } from "../i18n";
import { chooseAutoSave } from "../store/settings";
import { historyOf, library, loadLibrary, redo, undo } from "../store/library";
import editWith from "./edit";

installTranslations();

const KEY = "merit.library.v1";

/** One paragraph whose words from `from` to `to` are made as `marks` says. */
const line = (text: string, from: number, to: number, marks: Pick<RichRun, "bold" | "italic" | "underline" | "link"> = {}): RichText => [
  { runs: [{ text: text.slice(0, from) }, { text: text.slice(from, to), ...marks }, { text: text.slice(to) }].filter((run) => run.text !== "") },
];

/** A device that holds one resume with nothing in its summary, with the library read from it. The resume's id is the test's own: what a test leaves of its steps is not there for the next. */
async function device(id: string): Promise<void> {
  await Storage.clear();
  chooseAutoSave(true);
  await Storage.setItem(KEY, JSON.stringify({ version: 1, resumes: [{ ...createSampleResume(), id, summary: emptyRich() }] }));
  await loadLibrary();
}

test("typing in the summary undoes together, and every switch of format is a step of its own", async () => {
  await device("typed");
  const edit = editWith("typed");
  const resume = () => library().find((one) => one.id === "typed")!;
  // Typed a letter at a time: one step, which takes the whole word back.
  for (const text of ["L", "Le", "Led", "Led ", "Led the"]) edit.summary(plainRich(text));
  undo("typed");
  expect(resume().summary).toEqual(emptyRich());
  expect(historyOf("typed")).toEqual({ canUndo: false, canRedo: true });
  redo("typed");
  expect(resume().summary).toEqual(plainRich("Led the"));
  // Three switches of format, one after the other: three steps, and the words stay through them.
  edit.summary(line("Led the", 0, 3, { bold: true }), true);
  edit.summary(line("Led the", 0, 3, { bold: true, italic: true }), true);
  edit.summary(line("Led the", 0, 7, { bold: true, italic: true }), true);
  expect(resume().summary).toEqual(line("Led the", 0, 7, { bold: true, italic: true }));
  undo("typed");
  expect(resume().summary).toEqual(line("Led the", 0, 3, { bold: true, italic: true }));
  undo("typed");
  expect(resume().summary).toEqual(line("Led the", 0, 3, { bold: true }));
  undo("typed");
  expect(resume().summary).toEqual(plainRich("Led the"));
  // Forward again, one switch at a time.
  redo("typed");
  expect(resume().summary).toEqual(line("Led the", 0, 3, { bold: true }));
  redo("typed");
  redo("typed");
  expect(resume().summary).toEqual(line("Led the", 0, 7, { bold: true, italic: true }));
  expect(historyOf("typed").canRedo).toBe(false);
});

test("a switch of format is a step apart from the typing before it and the typing after it", async () => {
  await device("mixed");
  const edit = editWith("mixed");
  const resume = () => library().find((one) => one.id === "mixed")!;
  edit.summary(plainRich("Led the team"));
  edit.summary(line("Led the team", 4, 7, { bold: true }), true);
  // Typed on after the switch, in the same moment: the typing is its own step, and what was made of the words is made of them still.
  edit.summary(line("I led the team", 6, 9, { bold: true }));
  expect(resume().summary).toEqual(line("I led the team", 6, 9, { bold: true }));
  undo("mixed");
  expect(resume().summary).toEqual(line("Led the team", 4, 7, { bold: true }));
  undo("mixed");
  expect(resume().summary).toEqual(plainRich("Led the team"));
  undo("mixed");
  expect(resume().summary).toEqual(emptyRich());
  expect(historyOf("mixed").canUndo).toBe(false);
});

test("a paragraph is a change of the words, and so undoes with the typing", async () => {
  await device("lines");
  const edit = editWith("lines");
  const resume = () => library().find((one) => one.id === "lines")!;
  edit.summary(plainRich("One"));
  edit.summary(plainRich("One\nTwo"));
  edit.summary(line("One\nTwo", 0, 3, { underline: true }), true);
  expect(textOf(resume().summary)).toBe("One\nTwo");
  undo("lines");
  expect(resume().summary).toEqual(plainRich("One\nTwo"));
  undo("lines");
  expect(resume().summary).toEqual(emptyRich());
});

test("a density sets its four numbers in one step of the history, apart from a number typed before it and one typed after it, and one undo takes the four back", async () => {
  await device("dense");
  const edit = editWith("dense");
  const resume = () => library().find((one) => one.id === "dense")!;
  const before = resume().style;
  // A number typed, and the density in the same moment: two steps, as a number and a density are not one run of typing.
  edit.style({ fontSize: 11.5 }, "fontSize");
  edit.style(densityPresets.loose);
  // The font and the accent stay the resume's.
  expect(resume().style).toEqual({ ...before, ...densityPresets.loose });
  undo("dense");
  expect(resume().style).toEqual({ ...before, fontSize: 11.5 });
  redo("dense");
  expect(resume().style).toEqual({ ...before, ...densityPresets.loose });
  // A number typed after it, in the same moment, is a step of its own: one undo takes back the number alone.
  edit.style({ lineHeight: 1.7 }, "lineHeight");
  undo("dense");
  expect(resume().style).toEqual({ ...before, ...densityPresets.loose });
});

test("a module of the user's own is made at the end of the sections, and named again and said of in steps like a field's", async () => {
  await device("own");
  const edit = editWith("own");
  const resume = () => library().find((one) => one.id === "own")!;
  const id = edit.addCustom("text", " 校园经历 ");
  // Made whole: named what its user typed, empty of words, at the end of the sections.
  expect(resume().custom).toEqual([{ id, kind: "text", title: "校园经历", content: emptyRich(), records: [] }]);
  expect(resume().sectionOrder.at(-1)).toBe(id);
  expect(historyOf("own")).toEqual({ canUndo: true, canRedo: false });
  // Named again twice in a breath: one step, which takes both back.
  edit.customTitle(id, "校园");
  edit.customTitle(id, "社团经历");
  undo("own");
  expect(resume().custom[0].title).toBe("校园经历");
  // Said of itself: typing coalesces, a switch of what is made of the words is a step of its own.
  edit.customContent(id, plainRich("Led the photography club"), false);
  edit.customContent(id, plainRich("Led the photography club for two years"), false);
  edit.customContent(id, plainRich("Led the photography club for two years."), true);
  undo("own");
  expect(textOf(resume().custom[0].content)).toBe("Led the photography club for two years");
  undo("own");
  expect(textOf(resume().custom[0].content)).toBe("");
  redo("own");
  expect(textOf(resume().custom[0].content)).toBe("Led the photography club for two years");
});

test("a module of the user's own is taken away and put back where it was, and the way back takes back only the taking away", async () => {
  await device("own");
  const edit = editWith("own");
  const resume = () => library().find((one) => one.id === "own")!;
  const id = edit.addCustom("list", "获奖荣誉");
  edit.hideSection(id, true);
  // What the toast captures before the removal: the module itself, and where it stood.
  const captured = JSON.parse(JSON.stringify(resume().custom[0]));
  const placeInOrder = resume().sectionOrder.indexOf(id);
  edit.removeCustom(id);
  expect(resume().custom).toEqual([]);
  expect(resume().sectionOrder).not.toContain(id);
  expect(resume().hidden).not.toContain(id);
  // While the toast stands the user writes on: the way back must not take that back with it.
  edit.basics("name", "Sam Interleaved");
  edit.restoreCustom(captured, 0, placeInOrder, true);
  expect(resume().custom).toEqual([captured]);
  expect(resume().sectionOrder[placeInOrder]).toBe(id);
  expect(resume().hidden).toContain(id);
  expect(resume().basics.name).toBe("Sam Interleaved");
  // One undo steps the way back, not the typing.
  undo("own");
  expect(resume().custom).toEqual([]);
  expect(resume().basics.name).toBe("Sam Interleaved");
  undo("own");
  expect(resume().basics.name).toBe("Sam Taylor");
});

test("the records of a module of the user's own are added, written, moved and taken out like a work record's, each a step of its own", async () => {
  await device("own");
  const edit = editWith("own");
  const resume = () => library().find((one) => one.id === "own")!;
  const records = () => resume().custom[0].records;
  const id = edit.addCustom("list", "获奖荣誉");
  // An empty record at the end of the card, like a section's 添加.
  const first = edit.add(id);
  expect(records()).toEqual([{ id: first, name: "", role: "", start: "", end: "", current: false, description: emptyRich() }]);
  // One inserted before it.
  const second = edit.insert(id, first);
  expect(records().map((record) => record.id)).toEqual([second, first]);
  // Its fields are written like any record's: the line, then the points.
  edit.field(id, second, "name", "国奖");
  edit.points(id, second, "description", bulletRich(["全国一等奖"]), false);
  expect(records()[0]).toEqual({ id: second, name: "国奖", role: "", start: "", end: "", current: false, description: bulletRich(["全国一等奖"]) });
  // Moved to the end, the two swap; taken out, one is left.
  edit.moveBefore(id, second);
  expect(records().map((record) => record.id)).toEqual([first, second]);
  edit.remove(id, first);
  expect(records().map((record) => record.id)).toEqual([second]);
  // Back one step at a time: the removal, the move, the points, the name — the typing coalesced, the rest did not.
  undo("own");
  expect(records().map((record) => record.id)).toEqual([first, second]);
  undo("own");
  expect(records().map((record) => record.id)).toEqual([second, first]);
  undo("own");
  expect(records()[0].description).toEqual(emptyRich());
  undo("own");
  expect(records()[0].name).toBe("");
  // The built-ins are not routed through: a work record goes to resume.work, and the module's records stay as they were.
  const job = edit.add("work");
  expect(resume().work.at(-1)?.id).toBe(job);
  expect(records().map((record) => record.id)).toEqual([second, first]);
});

test("a record moved before another, or to the end, takes that place in one step, and a place beside its own is no step", async () => {
  await device("moved");
  const edit = editWith("moved");
  const resume = () => library().find((one) => one.id === "moved")!;
  const ids = () => resume().work.map((entry) => entry.id);
  const [first, second] = ids();
  const third = edit.add("work");
  expect(ids()).toEqual([first, second, third]);
  // Before the second, the third comes between the two, in one step.
  edit.moveBefore("work", third, second);
  expect(ids()).toEqual([first, third, second]);
  undo("moved");
  expect(ids()).toEqual([first, second, third]);
  // Beside the place it already has, nothing moves and no step is taken: the last undo is the one that added it.
  edit.moveBefore("work", first, second);
  expect(ids()).toEqual([first, second, third]);
  undo("moved");
  expect(ids()).toEqual([first, second]);
  // Given none, it goes to the end.
  edit.moveBefore("work", first);
  expect(ids()).toEqual([second, first]);
});

test("the head's extras are added, written, moved and taken out like a record's, each a step of its own, and the head carries no more than four", async () => {
  await device("extras");
  const edit = editWith("extras");
  const resume = () => library().find((one) => one.id === "extras")!;
  const extras = () => resume().basics.extras;
  // Made whole: an empty pair with its id, one step of the history.
  const first = edit.addExtra();
  expect(first !== null).toBe(true);
  if (first === null) return;
  expect(extras()).toEqual([{ id: first, label: "", value: "" }]);
  expect(historyOf("extras")).toEqual({ canUndo: true, canRedo: false });
  // Both sides of a label written a breath apart are one step; the value is a step apart from the label.
  edit.setExtra(first, "label", "微信");
  edit.setExtra(first, "label", "微信号");
  edit.setExtra(first, "value", "wx_12345");
  expect(extras()).toEqual([{ id: first, label: "微信号", value: "wx_12345" }]);
  undo("extras");
  expect(extras()[0].value).toBe("");
  undo("extras");
  expect(extras()[0]).toEqual({ id: first, label: "", value: "" });
  redo("extras");
  redo("extras");
  expect(extras()).toEqual([{ id: first, label: "微信号", value: "wx_12345" }]);
  // Moved up, then taken out: steps of their own, one undo each.
  const second = edit.addExtra();
  expect(second !== null).toBe(true);
  if (second === null) return;
  edit.moveExtra(second, -1);
  expect(extras().map((extra) => extra.id)).toEqual([second, first]);
  edit.removeExtra(second);
  expect(extras().map((extra) => extra.id)).toEqual([first]);
  undo("extras");
  expect(extras().map((extra) => extra.id)).toEqual([second, first]);
  undo("extras");
  expect(extras().map((extra) => extra.id)).toEqual([first, second]);
  redo("extras");
  redo("extras");
  expect(extras().map((extra) => extra.id)).toEqual([first]);
  // The head carries no more than four: the fifth add changes nothing at all — no step, no save, the same resume still in the library.
  while (extras().length < EXTRAS_LIMIT) edit.addExtra();
  expect(extras().length).toBe(EXTRAS_LIMIT);
  const before = resume();
  expect(edit.addExtra()).toBeNull();
  expect(resume()).toBe(before);
  expect(historyOf("extras")).toEqual({ canUndo: true, canRedo: false });
});

test("the photo's switch is a step of its own each press, and a press that reads no change writes nothing", async () => {
  await device("shown");
  const edit = editWith("shown");
  const resume = () => library().find((one) => one.id === "shown")!;
  // A resume starts with its photo shown.
  expect(resume().basics.showAvatar).toBe(true);
  // Pressed when it already reads so, nothing is written and no step is taken.
  edit.showAvatar(true);
  expect(historyOf("shown")).toEqual({ canUndo: false, canRedo: false });
  // Two presses are two steps of their own: one undo takes one press back.
  edit.showAvatar(false);
  expect(resume().basics.showAvatar).toBe(false);
  edit.showAvatar(true);
  expect(resume().basics.showAvatar).toBe(true);
  undo("shown");
  expect(resume().basics.showAvatar).toBe(false);
  undo("shown");
  expect(resume().basics.showAvatar).toBe(true);
  expect(historyOf("shown")).toEqual({ canUndo: false, canRedo: true });
});

test("a photo picked comes in shown, and one undo takes the pick whole back", async () => {
  await device("picked");
  const edit = editWith("picked");
  const resume = () => library().find((one) => one.id === "picked")!;
  // Hidden first, so the test proves the pick brings its showing with it.
  edit.showAvatar(false);
  const was = resume().basics.avatar;
  edit.pickAvatar("data:image/png;base64,AQID");
  expect(resume().basics.avatar).toBe("data:image/png;base64,AQID");
  expect(resume().basics.showAvatar).toBe(true);
  // One undo, not two: the photo and its showing came in as one action.
  undo("picked");
  expect(resume().basics.avatar).toBe(was);
  expect(resume().basics.showAvatar).toBe(false);
});
