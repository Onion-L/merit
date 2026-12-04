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

const resumes = signal<Resume[]>([]);
const loaded = signal(false);
const saveState = signal<SaveState>("saved");
const unsaved = signal<string[]>([]);
const historyState = signal<{ id: string | null; canUndo: boolean; canRedo: boolean }>({ id: null, canUndo: false, canRedo: false });

interface History {
  past: Resume[];
  future: Resume[];
  /** The field changed last, to group a run of keystrokes into one step. */
  key: string | null;
  at: number;
}
const histories = new Map<string, History>();

let saveTimer: number | undefined;
let writes: Promise<unknown> = Promise.resolve();

/** Every resume, in no particular order (tracked where it is read). */
export const library = () => resumes();
/** Whether the library was read from the device. */
export const libraryLoaded = () => loaded();
/** Where saving stands (tracked where it is read). */
export const librarySaveState = () => saveState();
/** The resumes with changes not written yet (tracked where it is read). */
export const unsavedResumes = () => unsaved();
/** Whether the resume shown can step back or forward, for the header's buttons. */
export const historyOf = () => historyState();

export function findResume(id: string): Resume | undefined {
  return resumes().find((resume) => resume.id === id);
}

/** Reads the library from the device. A device with none starts with the sample. */
export async function loadLibrary(): Promise<void> {
  let saved: Resume[] = [];
  const raw = await Storage.getItem(KEY).catch(() => null);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray((parsed as { resumes?: unknown })?.resumes) ? (parsed as { resumes: unknown[] }).resumes : [];
      saved = list.map(coerceResume).filter((resume): resume is Resume => resume !== null);
    } catch {
      // Damaged beyond reading: keep what was there under another name and start over, rather than write over it.
      await Storage.setItem(`${KEY}.damaged`, raw).catch(() => undefined);
    }
  }
  resumes.set(saved.length > 0 ? saved : [createSampleResume()]);
  loaded.set(true);
  // A library that starts with the sample is written at once too, so what the app shows is what it has.
  if (saved.length === 0) scheduleSave();
}

function scheduleSave() {
  saveState.set("pending");
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void saveNow(), SAVE_DELAY);
}

/** Writes the library now, whether or not a save was due. Resolves with whether it was written. */
export async function saveNow(): Promise<boolean> {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = undefined;
  saveState.set("saving");
  const snapshot = JSON.stringify({ version: 1, resumes: resumes() });
  // Each write waits for the one before, so an older state never lands after a newer one.
  const write = writes.then(() => Storage.setItem(KEY, snapshot));
  writes = write.catch(() => undefined);
  try {
    await write;
    unsaved.set([]);
    saveState.set("saved");
    return true;
  } catch {
    // What was last saved is still there; say so and try again at the next change or on leaving.
    saveState.set("error");
    return false;
  }
}

function announceHistory(id: string | null) {
  const history = id ? histories.get(id) : undefined;
  historyState.set({ id, canUndo: (history?.past.length ?? 0) > 0, canRedo: (history?.future.length ?? 0) > 0 });
}

/** Notes what a resume was before a change, for undo. */
function remember(previous: Resume, key: string | undefined) {
  const history = histories.get(previous.id) ?? { past: [], future: [], key: null, at: 0 };
  const now = Date.now();
  const sameRun = key !== undefined && history.key === key && now - history.at < UNDO_GROUP_MS && history.past.length > 0;
  if (!sameRun) {
    history.past.push(previous);
    if (history.past.length > UNDO_LIMIT) history.past.shift();
    history.future = [];
  }
  history.key = key ?? null;
  history.at = now;
  histories.set(previous.id, history);
  announceHistory(previous.id);
}

/**
 * Puts a new list in place. With `by` (the resume a change was made to), the saving setting says when it is
 * written; a change to the library itself is written at once, as the library has no key of its own to save with.
 */
function replace(next: Resume[], by: string | null = null) {
  resumes.set(next);
  if (by === null || autoSaveChoice()) {
    scheduleSave();
  } else {
    // Kept in memory until the user saves: the resume's tab says so.
    saveState.set("dirty");
    if (!unsaved().includes(by)) unsaved.set([...unsaved(), by]);
  }
  announceHistory(by);
}

/** Adds a resume to the library. */
export function addResume(resume: Resume): void {
  replace([resume, ...resumes().filter((other) => other.id !== resume.id)]);
}

/** Removes a resume and gives it back, for the message that can undo it. */
export function removeResume(id: string): Resume | null {
  const removed = findResume(id);
  if (!removed) return null;
  histories.delete(id);
  replace(resumes().filter((resume) => resume.id !== id));
  return removed;
}

/** Puts a removed resume back where the list had it. */
export function restoreResume(resume: Resume): void {
  replace([resume, ...resumes().filter((other) => other.id !== resume.id)]);
}

/** Gives a resume its new name, trimmed, if that changed anything. */
export function renameResume(id: string, name: string): boolean {
  const next = name.trim();
  const current = findResume(id);
  if (!current || !next || next === current.name) return false;
  replace(resumes().map((resume) => (resume.id === id ? { ...resume, name: next, updatedAt: Date.now() } : resume)));
  return true;
}

/** A copy of a resume with a history of its own: independent of the original from the first change. */
export function duplicateResume(id: string, now = Date.now()): Resume | null {
  const source = findResume(id);
  if (!source) return null;
  const copy: Resume = {
    ...structuredCloneSafe(source),
    id: uid(),
    name: `${source.name} (${tx("library.copySuffix")})`,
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
  const history = histories.get(id);
  const current = findResume(id);
  const previous = history?.past.pop();
  if (!history || !current || !previous) {
    announceHistory(id);
    return false;
  }
  history.future.push(current);
  history.key = null;
  replace(resumes().map((resume) => (resume.id === id ? { ...previous, updatedAt: Date.now() } : resume)), id);
  return true;
}

/** Steps a resume forward again after a step back. */
export function redo(id: string): boolean {
  const history = histories.get(id);
  const current = findResume(id);
  const next = history?.future.pop();
  if (!history || !current || !next) {
    announceHistory(id);
    return false;
  }
  history.past.push(current);
  history.key = null;
  replace(resumes().map((resume) => (resume.id === id ? { ...next, updatedAt: Date.now() } : resume)), id);
  return true;
}

/** Forgets the changes of a resume no longer open. */
export function forgetHistory(id: string): void {
  histories.delete(id);
  announceHistory(null);
}
