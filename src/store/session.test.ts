// The open tabs and the screen in front, as used and then read back.
import { Storage } from "nsh";
import { expect, test } from "nsh/test";
import { activeResumeId, closeResume, loadSession, openResume, openTabs, restoreSession } from "./session";

const KEY = "merit.session.v1";

test("reopening a tab brings it forward once, and closing it selects its neighbor or the library", async () => {
  await Storage.removeItem(KEY);
  restoreSession({ open: [], active: null }, () => true);
  openResume("one");
  openResume("two");
  openResume("three");
  openResume("two");
  expect(openTabs()).toEqual(["one", "two", "three"]);
  expect(activeResumeId()).toBe("two");

  closeResume("two");
  expect(activeResumeId()).toBe("three");
  closeResume("three");
  expect(activeResumeId()).toBe("one");
  closeResume("one");
  expect(openTabs()).toEqual([]);
  expect(activeResumeId()).toBe(null);
  for (let waited = 0; waited < 2000 && (await Storage.getItem(KEY)) === null; waited += 20) {
    await new Promise((done) => setTimeout(done, 20));
  }
  expect(await Storage.getItem(KEY)).toBe(JSON.stringify({ open: [], active: null }));
});

test("restoring a saved session drops deleted tabs and opens the library if the active resume is gone", async () => {
  await Storage.setItem(KEY, JSON.stringify({ open: ["one", "deleted", "two"], active: "deleted" }));
  const session = await loadSession();
  const exists = (id: string) => id === "one" || id === "two";
  restoreSession(session, exists);
  expect(openTabs()).toEqual(["one", "two"]);
  expect(activeResumeId()).toBe(null);

  await Storage.setItem(KEY, JSON.stringify({ open: ["one", "deleted", "two"], active: "two" }));
  restoreSession(await loadSession(), exists);
  expect(openTabs()).toEqual(["one", "two"]);
  expect(activeResumeId()).toBe("two");
});
