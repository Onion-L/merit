// The library store on its own: what it reads from the device, when it says
// a change is written, and what each resume can step back to.
import { expect, test } from "nsh/test";
import { Storage } from "nsh";
import { createSampleResume } from "../domain/sample";
import { installTranslations } from "../i18n";
import { chooseAutoSave } from "./settings";
import { duplicateResume, historyOf, library, librarySaveState, loadLibrary, redo, removeResume, restoreResume, saveNow, undo, uniqueName, unsavedResumes, updateResume } from "./library";

installTranslations();

const KEY = "merit.library.v1";

/** Three resumes with ids and names of their own, as a device may hold them. */
const named = (names: string[]) => names.map((name, at) => ({ ...createSampleResume(1000 + at), id: `resume-${at}`, name }));

/** The app's storage as a device that has these resumes saved, with the library read from it. */
async function device(resumes: unknown[]): Promise<void> {
  await Storage.clear();
  chooseAutoSave(true);
  await Storage.setItem(KEY, JSON.stringify({ version: 1, resumes }));
  await loadLibrary();
}

test("a library the user emptied stays empty, where a device with none starts with the sample", async () => {
  await device([]);
  expect(library()).toEqual([]);
  await Storage.clear();
  await loadLibrary();
  expect(library().map((resume) => resume.name)).toEqual(["Sam Taylor — Resume"]);
  // A library in which nothing can be read is kept under another name before the sample goes over its place.
  await Storage.setItem(KEY, JSON.stringify({ version: 1, resumes: [5, "nothing"] }));
  await loadLibrary();
  expect(library().map((resume) => resume.name)).toEqual(["Sam Taylor — Resume"]);
  expect(await Storage.getItem(`${KEY}.damaged`)).toBe(JSON.stringify({ version: 1, resumes: [5, "nothing"] }));
  await saveNow();
});

test("two resumes saved with one id are two when they are read", async () => {
  await device([{ ...createSampleResume(), id: "twice", name: "One" }, { ...createSampleResume(), id: "twice", name: "Two" }]);
  expect(library().map((resume) => resume.name)).toEqual(["One", "Two"]);
  expect(new Set(library().map((resume) => resume.id)).size).toBe(2);
});

test("each resume's steps back and forward are its own, whichever changed last", async () => {
  await device(named(["One", "Two"]));
  const [one, two] = library();
  updateResume(one.id, (resume) => ({ ...resume, name: "One, changed" }));
  expect(historyOf(one.id).canUndo).toBe(true);
  expect(historyOf(two.id)).toEqual({ canUndo: false, canRedo: false });
  undo(one.id);
  expect(historyOf(one.id)).toEqual({ canUndo: false, canRedo: true });
  updateResume(two.id, (resume) => ({ ...resume, name: "Two, changed" }));
  // What was done to the second says nothing about the first's way forward.
  expect(historyOf(one.id).canRedo).toBe(true);
  redo(one.id);
  expect(library().find((resume) => resume.id === one.id)?.name).toBe("One, changed");
  // A step taken back too far is refused, and says so.
  undo(two.id);
  undo(two.id);
  expect(historyOf(two.id).canUndo).toBe(false);
  await saveNow();
});

test("a change made while the library is being written is not said to be saved by that write", async () => {
  await device(named(["One"]));
  const [one] = library();
  chooseAutoSave(false);
  updateResume(one.id, (resume) => ({ ...resume, name: "First" }));
  expect(librarySaveState()).toBe("dirty");
  const writing = saveNow();
  updateResume(one.id, (resume) => ({ ...resume, name: "Second" }));
  await writing;
  // The first change is on the device; the second is not, and the resume still says so.
  expect(librarySaveState()).toBe("dirty");
  expect(unsavedResumes()).toEqual([one.id]);
  await saveNow();
  expect(librarySaveState()).toBe("saved");
  expect(unsavedResumes()).toEqual([]);
  const written = JSON.parse((await Storage.getItem(KEY)) ?? "{}").resumes as { name: string }[];
  expect(written.map((resume) => resume.name)).toEqual(["Second"]);
});

test("a copy is named apart, and a deletion taken back puts the resume where it was", async () => {
  await device(named(["One", "Two", "Three"]));
  const [, two] = library();
  const first = duplicateResume(two.id)!;
  const second = duplicateResume(two.id)!;
  expect(new Set(library().map((resume) => resume.name)).size).toBe(5);
  expect(first.name).not.toBe(two.name);
  expect(second.name).toBe(`${first.name} 2`);
  // The copy is the source's and no more: a change to one is not a change to the other.
  updateResume(two.id, (resume) => ({ ...resume, name: "Two, changed" }));
  expect(library().find((resume) => resume.id === first.id)?.name).toBe(first.name);
  const order = library().map((resume) => resume.id);
  const place = order.indexOf(two.id);
  removeResume(two.id);
  restoreResume(two, place);
  expect(library().map((resume) => resume.id)).toEqual(order);
  expect(uniqueName("One")).toBe("One 2");
  expect(uniqueName("Four")).toBe("Four");
  await saveNow();
});
