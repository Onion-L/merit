import { expect, test } from "nsh/test";
import { Storage } from "nsh";
import { orderedModules } from "../domain/resume";
import { createSampleResume } from "../domain/sample";
import { bulletRich, plainRich } from "../domain/rich";
import type { RichText } from "../domain/rich";
import { installTranslations } from "../i18n";
import { chooseAutoSave } from "./settings";
import { addResume, discardChanges, duplicateResume, historyOf, library, librarySaveState, loadLibrary, redo, removeResume, renameResume, restoreResume, saveNow, undo, uniqueName, unsavedResumes, updateResume } from "./library";

installTranslations();

const KEY = "merit.library.v1";

const named = (names: string[]) => names.map((name, at) => ({ ...createSampleResume(1000 + at), id: `resume-${at}`, name }));

async function device(resumes: unknown[]): Promise<void> {
  await Storage.clear();
  chooseAutoSave(true);
  await Storage.setItem(KEY, JSON.stringify({ version: 1, resumes }));
  await loadLibrary();
}

const onDevice = async (): Promise<{ id: string; name: string; summary: RichText }[]> => (JSON.parse((await Storage.getItem(KEY)) ?? "{}").resumes ?? []);

async function untilWritten(): Promise<void> {
  for (let waited = 0; waited < 5000 && (librarySaveState() === "pending" || librarySaveState() === "saving"); waited += 20) await new Promise((done) => setTimeout(done, 20));
}

test("a library the user emptied stays empty, where a device with none starts with the sample", async () => {
  await device([]);
  expect(library()).toEqual([]);
  await Storage.clear();
  await loadLibrary();
  expect(library().map((resume) => resume.name)).toEqual(["Sam Taylor — Resume"]);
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
  expect(historyOf(one.id).canRedo).toBe(true);
  redo(one.id);
  expect(library().find((resume) => resume.id === one.id)?.name).toBe("One, changed");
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

test("a change to the library reaches the device without the changes of a resume that wait to be saved", async () => {
  await device(named(["One", "Two"]));
  const [one, two] = library();
  chooseAutoSave(false);
  updateResume(one.id, (resume) => ({ ...resume, summary: plainRich("Kept in memory") }));
  expect(unsavedResumes()).toEqual([one.id]);
  renameResume(two.id, "Two, named again");
  await untilWritten();
  expect((await onDevice()).map((resume) => [resume.name, resume.summary])).toEqual([
    ["One", createSampleResume(1000).summary],
    ["Two, named again", createSampleResume(1001).summary],
  ]);
  expect(unsavedResumes()).toEqual([one.id]);
  expect(librarySaveState()).toBe("dirty");
  renameResume(one.id, "One, named again");
  await untilWritten();
  expect((await onDevice())[0]).toMatchObject({ name: "One, named again", summary: createSampleResume(1000).summary });
  expect(library()[0].summary).toEqual(plainRich("Kept in memory"));
  expect(unsavedResumes()).toEqual([one.id]);
  expect(historyOf(one.id).canUndo).toBe(true);
  expect(discardChanges(one.id)).toBe(true);
  expect(library()[0]).toMatchObject({ name: "One, named again", summary: createSampleResume(1000).summary });
  expect(unsavedResumes()).toEqual([]);
  expect(librarySaveState()).toBe("saved");
  expect(historyOf(one.id).canUndo).toBe(false);
  expect(discardChanges(one.id)).toBe(false);
  await saveNow();
});

test("a resume thrown away with changes not written, and taken back, waits to be saved as before", async () => {
  await device(named(["One", "Two"]));
  const [one] = library();
  chooseAutoSave(false);
  updateResume(one.id, (resume) => ({ ...resume, summary: plainRich("Kept in memory") }));
  const removed = removeResume(one.id)!;
  await untilWritten();
  expect((await onDevice()).map((resume) => resume.name)).toEqual(["Two"]);
  restoreResume(removed, 0);
  await untilWritten();
  expect(library().map((resume) => [resume.name, resume.summary])).toEqual([
    ["One", plainRich("Kept in memory")],
    ["Two", createSampleResume(1001).summary],
  ]);
  expect((await onDevice())[0].summary).toEqual(createSampleResume(1000).summary);
  expect(unsavedResumes()).toEqual([one.id]);
  expect(librarySaveState()).toBe("dirty");
  await saveNow();
  expect((await onDevice())[0].summary).toEqual(plainRich("Kept in memory"));
  expect(unsavedResumes()).toEqual([]);
});

test("a resume changed before its first write reaches the device as it was added", async () => {
  await device(named(["One"]));
  chooseAutoSave(false);
  const added = { ...createSampleResume(1005), id: "resume-added", name: "Added" };
  addResume(added);
  updateResume(added.id, (resume) => ({ ...resume, summary: plainRich("Changed at once") }));
  for (let waited = 0; waited < 5000 && (await onDevice()).length < 2; waited += 20) await new Promise((done) => setTimeout(done, 20));
  expect((await onDevice()).find((resume) => resume.id === added.id)?.summary).toEqual(createSampleResume(1005).summary);
  expect(unsavedResumes()).toEqual([added.id]);
  expect(librarySaveState()).toBe("dirty");
  await saveNow();
  expect((await onDevice()).find((resume) => resume.id === added.id)?.summary).toEqual(plainRich("Changed at once"));
});

test("a library kept by the first version reads back with the fields of today", async () => {
  const v1 = {
    id: "r1",
    name: "旧简历",
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    template: "twocolumn",
    style: { font: "inter", fontSize: 10.5, accent: "#2563EB", lineHeight: 1.4, sectionGap: 14, margin: 48 },
    basics: { name: "张小三", title: "前端工程师", email: "zhang.san@example.com", phone: "+1 212 555 0147", location: "北京", website: "example.com/zhang-san", avatar: "data:image/png;base64,x" },
    summary: "认真做事。\n团队协作。",
    summaryBold: [[0, 2]],
    work: [{ id: "w1", company: "示例公司", role: "实习生", location: "北京", start: "2023-07", end: "2024-06", current: false, description: ["做过一些事", "学过一些东西"] }],
    education: [{ id: "e1", school: "南山学院", degree: "学士", field: "软件工程", start: "2019-09", end: "2023-06", notes: "光荣榜\n2023届" }],
    projects: [{ id: "p1", name: "示例项目", role: "", link: "", start: "2024-01", end: "2024-05", description: ["一个人做的"] }],
    skills: [{ id: "s1", name: "TypeScript", level: "熟练" }],
    certificates: [{ id: "c1", name: "示例证书", issuer: "示例机构", date: "2024-06" }],
    languages: [{ id: "l1", name: "中文", proficiency: "native" }],
  };
  await device([v1]);
  const back = library()[0];
  expect(back.basics).toEqual({ ...v1.basics, showAvatar: true, extras: [] });
  expect(back.summary).toEqual([{ runs: [{ text: "认真", bold: true }, { text: "做事。" }] }, { runs: [{ text: "团队协作。" }] }]);
  expect(back.work[0].description).toEqual(bulletRich(["做过一些事", "学过一些东西"]));
  expect(back.education[0].notes).toEqual([{ runs: [{ text: "光荣榜\n2023届" }], list: "bullet", level: 0 }]);
  expect(back.custom).toEqual([]);
  expect(back.sectionOrder).toEqual([...orderedModules]);
  expect(back.hidden).toEqual([]);
  expect(back.sectionTitles).toEqual({});
});

test("consecutive per-document saves keep both snapshots and leave later edits pending", async () => {
  await device(named(["One", "Two"]));
  chooseAutoSave(false);
  const [one, two] = library();
  updateResume(one.id, (resume) => ({ ...resume, summary: plainRich("First") }));
  updateResume(two.id, (resume) => ({ ...resume, summary: plainRich("Second") }));
  const first = saveNow(one.id);
  updateResume(one.id, (resume) => ({ ...resume, summary: plainRich("Later") }));
  const second = saveNow(two.id);
  await Promise.all([first, second]);
  expect((await onDevice()).map((resume) => resume.summary)).toEqual([plainRich("First"), plainRich("Second")]);
  expect(unsavedResumes()).toEqual([one.id]);
  expect(librarySaveState()).toBe("dirty");
  await saveNow();
});

test("deleting a draft immediately clears its save indicator and undo restores the draft", async () => {
  await device(named(["One"]));
  chooseAutoSave(false);
  const [one] = library();
  updateResume(one.id, (resume) => ({ ...resume, summary: plainRich("Draft") }));
  const deleted = removeResume(one.id)!;
  expect(unsavedResumes()).toEqual([]);
  restoreResume(deleted);
  expect(unsavedResumes()).toEqual([one.id]);
  await saveNow();
});

test("undoing consecutive deletions keeps each unsaved draft separate from its saved version", async () => {
  await device(named(["One", "Two"]));
  chooseAutoSave(false);
  const [one, two] = library();
  for (const resume of [one, two]) {
    updateResume(resume.id, (current) => ({ ...current, summary: plainRich(current.name) }));
  }
  const first = removeResume(one.id)!;
  const second = removeResume(two.id)!;
  await untilWritten();
  restoreResume(first);
  restoreResume(second, 1);
  await untilWritten();
  expect(unsavedResumes()).toEqual([one.id, two.id]);
  expect((await onDevice()).map((resume) => resume.summary)).toEqual([one.summary, two.summary]);
  expect(library().map((resume) => resume.summary)).toEqual([plainRich("One"), plainRich("Two")]);
  await saveNow();
});
