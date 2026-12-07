// The edits of a resume on their own: which of them undo together, and which each undo alone.
import { expect, test } from "nsh/test";
import { Storage } from "nsh";
import { createSampleResume } from "../domain/sample";
import { densityPresets } from "../domain/resume";
import { emptyRich, plainRich, textOf } from "../domain/rich";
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
