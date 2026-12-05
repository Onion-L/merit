// The user's resumes: every change to them, the saving of those changes to
// the device, and the step back and forth through the changes of one resume.
import { Storage, signal } from "nsh";
import { coerceResume } from "../domain/backup";
import { createSampleResume } from "../domain/sample";
import type { Resume } from "../domain/resume";
import { uid } from "../domain/resume";
import { tx } from "../i18n";
import { autoSaveChoice } from "./settings";

const KEY = "merit.library.v1";
/** How long after the last change the library is written, in milliseconds. */
const SAVE_DELAY = 350;
/** Changes to one field made this close together are one step to undo. */
const UNDO_GROUP_MS = 900;
const UNDO_LIMIT = 100;

/** Where saving stands: `dirty` is changes kept in memory, waiting for the user to save them. */
export type SaveState = "saved" | "dirty" | "pending" | "saving" | "error";

/** Whether a resume can step back or forward through its changes. */
export interface ResumeHistory {
  canUndo: boolean;
  canRedo: boolean;
}

interface Steps {
  past: Resume[];
  future: Resume[];
  /** The field changed last, to group a run of keystrokes into one step. */
  key: string | null;
  at: number;
}

const resumes = signal<Resume[]>([]);
const loaded = signal(false);
const saveState = signal<SaveState>("saved");
const unsaved = signal<string[]>([]);
/** Changes when any resume's steps do, so that a reader of one resume's is told: the steps themselves are kept out of signals. */
const historyVersion = signal(0);

/** Each resume's steps back and forward, by id, for as long as it is open. */
const histories = new Map<string, Steps>();
/** The resumes with changes not written yet, each stamped with the change that last touched it: a write that began before does not clear it. */
const waiting = new Map<string, number>();
/** What the device holds of each resume, as it was read and as each write left it. A change to the library writes a resume that waits as this, not as it is; giving up its changes puts it back to this. */
const written = new Map<string, Resume>();
/** The resume thrown away last, and what the device held of it: taken back, it waits to be saved again if its changes were not written. */
let thrown: { resume: Resume; onDevice: Resume | undefined } | null = null;
/** Counts the changes made in memory, to stamp each with its own. */
let changes = 0;

let saveTimer: number | undefined;
/** Whether the write waited for is a save. A change to the library alone waits for one that is not; any save on the way makes it one. */
let saveWaited = true;
let writes: Promise<unknown> = Promise.resolve();

/** Every resume, in no particular order (tracked where it is read). */
export const library = () => resumes();
/** Whether the library was read from the device. */
export const libraryLoaded = () => loaded();
/** Where saving stands (tracked where it is read). */
export const librarySaveState = () => saveState();
/** The resumes with changes not written yet (tracked where it is read). */
export const unsavedResumes = () => unsaved();
/** Whether the resume `id` can step back or forward through its changes (tracked where it is read). */
export const historyOf = (id: string): ResumeHistory => {
  void historyVersion();
  const steps = histories.get(id);
  return { canUndo: (steps?.past.length ?? 0) > 0, canRedo: (steps?.future.length ?? 0) > 0 };
};

/** Whether `id` is a resume the user has. */
export function findResume(id: string): Resume | undefined {
  return resumes().find((resume) => resume.id === id);
}

/** A name no other resume has: `base`, then `base 2`, `base 3`, ... */
export function uniqueName(base: string): string {
  const names = new Set(resumes().map((resume) => resume.name));
  if (!names.has(base)) return base;
  for (let n = 2; ; n++) {
    if (!names.has(`${base} ${n}`)) return `${base} ${n}`;
  }
}

/**
 * Reads the library from the device. A device with none starts with the
 * sample; a library the user emptied is a library, and stays empty.
 */
export async function loadLibrary(): Promise<void> {
  let saved: Resume[] = [];
  // Whether what the device has is a library to show as it is.
  let kept = false;
  const raw = await Storage.getItem(KEY).catch(() => null);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray((parsed as { resumes?: unknown })?.resumes) ? (parsed as { resumes: unknown[] }).resumes : null;
      const ids = new Set<string>();
      for (const resume of (list ?? []).map(coerceResume)) {
        if (!resume) continue;
        // Two resumes written with one id are two: the second takes an id of its own.
        if (ids.has(resume.id)) resume.id = uid();
        ids.add(resume.id);
        saved.push(resume);
      }
      kept = list !== null && (saved.length > 0 || list.length === 0);
      if (list && !kept) await Storage.setItem(`${KEY}.damaged`, raw).catch(() => undefined);
    } catch {
      // Damaged beyond reading: keep what was there under another name and start over, rather than write over it.
      await Storage.setItem(`${KEY}.damaged`, raw).catch(() => undefined);
    }
  }
  resumes.set(kept ? saved : [createSampleResume()]);
  written.clear();
  for (const resume of resumes()) written.set(resume.id, resume);
  loaded.set(true);
  // A library that starts with the sample is written at once too, so what the app shows is what it has.
  if (!kept) scheduleSave(false);
}

/** Waits to write the library. A save, which `save` says this is, writes every change; a change to the library alone writes none that waits for the user. */
function scheduleSave(save: boolean) {
  // A write waited for is a save if any change on its way to it asked for one.
  saveWaited = saveTimer === undefined ? save : saveWaited || save;
  saveState.set("pending");
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    void write(saveWaited);
  }, SAVE_DELAY);
}

/** Writes the library now, every change in it, whether or not a save was due. Resolves with whether it was written. */
export async function saveNow(): Promise<boolean> {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = undefined;
  return write(true);
}

/**
 * A save writes every resume as it is. A change to the library — a resume added, named again, thrown away or taken back — is written at once too, but
 * writes a resume whose changes wait for the user as the device already holds it: they reach the device by a save and by nothing else.
 */
async function write(save: boolean): Promise<boolean> {
  saveState.set("saving");
  const writing = new Map(waiting);
  const held = resumes().map((resume) => (save || !waiting.has(resume.id) ? resume : (written.get(resume.id) ?? resume)));
  const snapshot = JSON.stringify({ version: 1, resumes: held });
  // Each write waits for the one before, so an older state never lands after a newer one.
  const done = writes.then(() => Storage.setItem(KEY, snapshot));
  writes = done.catch(() => undefined);
  try {
    await done;
    // The device holds what was written, and nothing of a resume thrown away since the write began.
    const present = new Set(resumes().map((resume) => resume.id));
    for (const resume of held) written.set(resume.id, resume);
    for (const id of written.keys()) if (!present.has(id)) written.delete(id);
    // Only a save wrote what waited: a change to the library leaves it waiting.
    if (save) for (const [id, at] of writing) if (waiting.get(id) === at) waiting.delete(id);
    unsaved.set([...waiting.keys()]);
    // Another write is on its way, or a change is waiting for the user to save it: this one did not save everything.
    saveState.set(saveTimer !== undefined ? "pending" : waiting.size > 0 ? "dirty" : "saved");
    return true;
  } catch {
    // What was last saved is still there; say so and try again at the next change or on leaving.
    saveState.set("error");
    return false;
  }
}

/** Says that a resume's steps changed, to whoever reads them. */
function stepsChanged(): void {
  historyVersion.set(historyVersion() + 1);
}

/** Notes what a resume was before a change, for undo. */
function remember(previous: Resume, key: string | undefined) {
  const steps = histories.get(previous.id) ?? { past: [], future: [], key: null, at: 0 };
  const now = Date.now();
  const sameRun = key !== undefined && steps.key === key && now - steps.at < UNDO_GROUP_MS && steps.past.length > 0;
  if (!sameRun) {
    steps.past.push(previous);
    if (steps.past.length > UNDO_LIMIT) steps.past.shift();
    steps.future = [];
  }
  steps.key = key ?? null;
  steps.at = now;
  histories.set(previous.id, steps);
  stepsChanged();
}

/**
 * Puts a new list in place. With `by` (the resume a change was made to), the saving setting says when it is
 * written; a change to the library itself is written at once, as the library has no key of its own to save with.
 */
function replace(next: Resume[], by: string | null = null) {
  resumes.set(next);
  changes++;
  if (by === null || autoSaveChoice()) {
    // A change to the library is written at once, and is no save: what waits for the user stays off the device.
    scheduleSave(by !== null);
  } else {
    // Kept in memory until the user saves: the resume's tab says so.
    waiting.set(by, changes);
    unsaved.set([...waiting.keys()]);
    saveState.set("dirty");
  }
  stepsChanged();
}

/** Adds a resume to the library. */
export function addResume(resume: Resume): void {
  // As it was added is what the device is to hold of it, should a change come before the write.
  written.set(resume.id, resume);
  replace([resume, ...resumes().filter((other) => other.id !== resume.id)]);
}

/** Removes a resume and gives it back, for the message that can undo it. Its place in the list is where it was. */
export function removeResume(id: string): Resume | null {
  const removed = findResume(id);
  if (!removed) return null;
  histories.delete(id);
  waiting.delete(id);
  // What the device holds of it, for if the deletion is taken back.
  thrown = { resume: removed, onDevice: written.get(id) };
  replace(resumes().filter((resume) => resume.id !== id));
  return removed;
}

/** Puts a removed resume back in the list, at `at`, where the list had it. */
export function restoreResume(resume: Resume, at = 0): void {
  const others = resumes().filter((other) => other.id !== resume.id);
  const index = Math.min(Math.max(at, 0), others.length);
  // Taken back as it was thrown away: with changes that were not written, it waits for the user to save them still.
  const onDevice = thrown?.resume === resume ? thrown.onDevice : written.get(resume.id);
  if (!autoSaveChoice() && onDevice && onDevice !== resume) {
    written.set(resume.id, onDevice);
    waiting.set(resume.id, changes);
    unsaved.set([...waiting.keys()]);
  }
  replace([...others.slice(0, index), resume, ...others.slice(index)]);
}

/** Gives a resume its new name, trimmed, if that changed anything. */
export function renameResume(id: string, name: string): boolean {
  const next = name.trim();
  const current = findResume(id);
  if (!current || !next || next === current.name) return false;
  // The name is the library's change and is written at once; the resume's own changes, if they wait to be saved, are not in what is written.
  const onDevice = written.get(id);
  if (onDevice && onDevice !== current) written.set(id, { ...onDevice, name: next, updatedAt: Date.now() });
  replace(resumes().map((resume) => (resume.id === id ? { ...resume, name: next, updatedAt: Date.now() } : resume)));
  return true;
}

/** A copy of a resume with a history of its own: independent of the original from the first change, and named apart from it. */
export function duplicateResume(id: string, now = Date.now()): Resume | null {
  const source = findResume(id);
  if (!source) return null;
  const copy: Resume = {
    ...structuredCloneSafe(source),
    id: uid(),
    name: uniqueName(`${source.name} (${tx("library.copySuffix")})`),
    createdAt: now,
    updatedAt: now,
  };
  addResume(copy);
  return copy;
}

/** A copy with no reference into the original: the runtime may clone, or not. */
function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Changes a resume. `change` returns the resume as it should be; the one it
 * was is kept for undo. `coalesceKey` names the field being changed, so that
 * typing in it is one step to undo rather than one a keystroke. `touch` says
 * whether the change counts as an edit of the resume (its date moves).
 */
export function updateResume(id: string, change: (resume: Resume) => Resume, options?: { coalesceKey?: string; touch?: boolean }): void {
  const current = findResume(id);
  if (!current) return;
  let next = change(current);
  if (next === current) return;
  if (options?.touch !== false) next = { ...next, updatedAt: Date.now() };
  remember(current, options?.coalesceKey);
  replace(resumes().map((resume) => (resume.id === id ? next : resume)), id);
}

/** Steps a resume back to how it was before its last change. */
export function undo(id: string): boolean {
  const steps = histories.get(id);
  const current = findResume(id);
  const previous = steps?.past.pop();
  if (!steps || !current || !previous) {
    stepsChanged();
    return false;
  }
  steps.future.push(current);
  steps.key = null;
  replace(resumes().map((resume) => (resume.id === id ? { ...previous, updatedAt: Date.now() } : resume)), id);
  return true;
}

/** Steps a resume forward again after a step back. */
export function redo(id: string): boolean {
  const steps = histories.get(id);
  const current = findResume(id);
  const next = steps?.future.pop();
  if (!steps || !current || !next) {
    stepsChanged();
    return false;
  }
  steps.past.push(current);
  steps.key = null;
  replace(resumes().map((resume) => (resume.id === id ? { ...next, updatedAt: Date.now() } : resume)), id);
  return true;
}

/** Puts a resume back as the device holds it: its changes that waited for the user to save them are given up, with the steps back to them. Whether there were any. */
export function discardChanges(id: string): boolean {
  const onDevice = written.get(id);
  if (!onDevice || !waiting.has(id)) return false;
  histories.delete(id);
  waiting.delete(id);
  unsaved.set([...waiting.keys()]);
  saveState.set(saveTimer !== undefined ? "pending" : waiting.size > 0 ? "dirty" : "saved");
  resumes.set(resumes().map((resume) => (resume.id === id ? onDevice : resume)));
  stepsChanged();
  return true;
}

/** Forgets the changes of a resume no longer open. */
export function forgetHistory(id: string): void {
  histories.delete(id);
  stepsChanged();
}
