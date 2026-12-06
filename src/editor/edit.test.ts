// The edits of a resume on their own: which of them undo together, and which each undo alone.
import { expect, test } from "nsh/test";
import { Storage } from "nsh";
import { createSampleResume } from "../domain/sample";
import { installTranslations } from "../i18n";
import { chooseAutoSave } from "../store/settings";
import { historyOf, library, loadLibrary, redo, undo } from "../store/library";
import editWith from "./edit";

installTranslations();

const KEY = "merit.library.v1";

/** A device that holds one resume with nothing in its summary, with the library read from it. The resume's id is the test's own: what a test leaves of its steps is not there for the next. */
async function device(id: string): Promise<void> {
  await Storage.clear();
  chooseAutoSave(true);
  await Storage.setItem(KEY, JSON.stringify({ version: 1, resumes: [{ ...createSampleResume(), id, summary: "", summaryBold: [] }] }));
  await loadLibrary();
}

test("typing in the summary undoes together, and every switch of bold is a step of its own", async () => {
  await device("typed");
  const edit = editWith("typed");
  const resume = () => library().find((one) => one.id === "typed")!;
  // Typed a letter at a time: one step, which takes the whole word back.
  for (const text of ["L", "Le", "Led", "Led ", "Led the"]) edit.summary(text);
  undo("typed");
  expect(resume().summary).toBe("");
  expect(historyOf("typed")).toEqual({ canUndo: false, canRedo: true });
  redo("typed");
  expect(resume().summary).toBe("Led the");
  // Three switches of bold, one after the other: three steps, and the text stays through them.
  edit.summaryBold([[0, 3]]);
  edit.summaryBold([[0, 3], [4, 7]]);
  edit.summaryBold([[0, 7]]);
  expect(resume().summaryBold).toEqual([[0, 7]]);
  undo("typed");
  expect(resume().summaryBold).toEqual([[0, 3], [4, 7]]);
  undo("typed");
  expect(resume().summaryBold).toEqual([[0, 3]]);
  undo("typed");
  expect(resume().summaryBold).toEqual([]);
  expect(resume().summary).toBe("Led the");
  // Forward again, one switch at a time.
  redo("typed");
  expect(resume().summaryBold).toEqual([[0, 3]]);
  redo("typed");
  redo("typed");
  expect(resume().summaryBold).toEqual([[0, 7]]);
  expect(historyOf("typed").canRedo).toBe(false);
});

test("a switch of bold is a step apart from the typing before it and the typing after it", async () => {
  await device("mixed");
  const edit = editWith("mixed");
  const resume = () => library().find((one) => one.id === "mixed")!;
  edit.summary("Led the team");
  edit.summaryBold([[4, 7]]);
  // Typed on after the switch, in the same moment: the typing is its own step, and the bold moves with the words it is on.
  edit.summary("I led the team");
  expect(resume().summaryBold).toEqual([[6, 9]]);
  undo("mixed");
  expect(resume().summary).toBe("Led the team");
  expect(resume().summaryBold).toEqual([[4, 7]]);
  undo("mixed");
  expect(resume().summary).toBe("Led the team");
  expect(resume().summaryBold).toEqual([]);
  undo("mixed");
  expect(resume().summary).toBe("");
  expect(historyOf("mixed").canUndo).toBe(false);
});
