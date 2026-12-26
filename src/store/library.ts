import { Storage, signal } from "nsh";
import { coerceResume } from "../domain/backup";
import { createSampleResume } from "../domain/sample";
import type { Resume } from "../domain/resume";
import { uid } from "../domain/resume";
import { tx } from "../i18n";
import { autoSaveChoice } from "./settings";

const KEY = "merit.library.v1";
const SAVE_DELAY = 350;
const UNDO_GROUP_MS = 900;
const UNDO_LIMIT = 100;

export type SaveState = "saved" | "dirty" | "pending" | "saving" | "error";

export interface ResumeHistory {
  canUndo: boolean;
  canRedo: boolean;
}

interface Steps {
  past: Resume[];
  future: Resume[];
  key: string | null;
  at: number;
}

const resumes = signal<Resume[]>([]);
const loaded = signal(false);
const saveState = signal<SaveState>("saved");
const unsaved = signal<string[]>([]);
const historyVersion = signal(0);

const histories = new Map<string, Steps>();
const waiting = new Map<string, number>();
const written = new Map<string, Resume>();
let thrown: { resume: Resume; onDevice: Resume | undefined } | null = null;
let changes = 0;

let saveTimer: number | undefined;
let saveWaited = true;
let writes: Promise<unknown> = Promise.resolve();

export const library = () => resumes();
export const libraryLoaded = () => loaded();
export const librarySaveState = () => saveState();
export const unsavedResumes = () => unsaved();
export const historyOf = (id: string): ResumeHistory => {
  void historyVersion();
  const steps = histories.get(id);
  return { canUndo: (steps?.past.length ?? 0) > 0, canRedo: (steps?.future.length ?? 0) > 0 };
};

export function findResume(id: string): Resume | undefined {
  return resumes().find((resume) => resume.id === id);
}

export function uniqueName(base: string): string {
  const names = new Set(resumes().map((resume) => resume.name));
  if (!names.has(base)) return base;
  for (let n = 2; ; n++) {
    if (!names.has(`${base} ${n}`)) return `${base} ${n}`;
  }
}

export async function loadLibrary(): Promise<void> {
  let saved: Resume[] = [];
  let kept = false;
  const raw = await Storage.getItem(KEY).catch(() => null);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray((parsed as { resumes?: unknown })?.resumes) ? (parsed as { resumes: unknown[] }).resumes : null;
      const ids = new Set<string>();
      for (const resume of (list ?? []).map(coerceResume)) {
        if (!resume) continue;
        if (ids.has(resume.id)) resume.id = uid();
        ids.add(resume.id);
        saved.push(resume);
      }
      kept = list !== null && (saved.length > 0 || list.length === 0);
      if (list && !kept) await Storage.setItem(`${KEY}.damaged`, raw).catch(() => undefined);
    } catch {
      await Storage.setItem(`${KEY}.damaged`, raw).catch(() => undefined);
    }
  }
  resumes.set(kept ? saved : [createSampleResume()]);
  written.clear();
  for (const resume of resumes()) written.set(resume.id, resume);
  loaded.set(true);
  if (!kept) scheduleSave(false);
}

function scheduleSave(save: boolean) {
  saveWaited = saveTimer === undefined ? save : saveWaited || save;
  saveState.set("pending");
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    void write(saveWaited);
  }, SAVE_DELAY);
}

export async function saveNow(): Promise<boolean> {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = undefined;
  return write(true);
}

async function write(save: boolean): Promise<boolean> {
  saveState.set("saving");
  const writing = new Map(waiting);
  const held = resumes().map((resume) => (save || !waiting.has(resume.id) ? resume : (written.get(resume.id) ?? resume)));
  const snapshot = JSON.stringify({ version: 1, resumes: held });
  const done = writes.then(() => Storage.setItem(KEY, snapshot));
  writes = done.catch(() => undefined);
  try {
    await done;
    const present = new Set(resumes().map((resume) => resume.id));
    for (const resume of held) written.set(resume.id, resume);
    for (const id of written.keys()) if (!present.has(id)) written.delete(id);
    if (save) for (const [id, at] of writing) if (waiting.get(id) === at) waiting.delete(id);
    unsaved.set([...waiting.keys()]);
    saveState.set(saveTimer !== undefined ? "pending" : waiting.size > 0 ? "dirty" : "saved");
    return true;
  } catch {
    saveState.set("error");
    return false;
  }
}

function stepsChanged(): void {
  historyVersion.set(historyVersion() + 1);
}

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

function replace(next: Resume[], by: string | null = null) {
  resumes.set(next);
  changes++;
  if (by === null || autoSaveChoice()) {
    scheduleSave(by !== null);
  } else {
    waiting.set(by, changes);
    unsaved.set([...waiting.keys()]);
    saveState.set("dirty");
  }
  stepsChanged();
}

export function addResume(resume: Resume): void {
  written.set(resume.id, resume);
  replace([resume, ...resumes().filter((other) => other.id !== resume.id)]);
}

export function removeResume(id: string): Resume | null {
  const removed = findResume(id);
  if (!removed) return null;
  histories.delete(id);
  waiting.delete(id);
  thrown = { resume: removed, onDevice: written.get(id) };
  replace(resumes().filter((resume) => resume.id !== id));
  return removed;
}

export function restoreResume(resume: Resume, at = 0): void {
  const others = resumes().filter((other) => other.id !== resume.id);
  const index = Math.min(Math.max(at, 0), others.length);
  const onDevice = thrown?.resume === resume ? thrown.onDevice : written.get(resume.id);
  if (!autoSaveChoice() && onDevice && onDevice !== resume) {
    written.set(resume.id, onDevice);
    waiting.set(resume.id, changes);
    unsaved.set([...waiting.keys()]);
  }
  replace([...others.slice(0, index), resume, ...others.slice(index)]);
}

export function renameResume(id: string, name: string): boolean {
  const next = name.trim();
  const current = findResume(id);
  if (!current || !next || next === current.name) return false;
  const onDevice = written.get(id);
  if (onDevice && onDevice !== current) written.set(id, { ...onDevice, name: next, updatedAt: Date.now() });
  replace(resumes().map((resume) => (resume.id === id ? { ...resume, name: next, updatedAt: Date.now() } : resume)));
  return true;
}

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

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function updateResume(id: string, change: (resume: Resume) => Resume, options?: { coalesceKey?: string; touch?: boolean }): void {
  const current = findResume(id);
  if (!current) return;
  let next = change(current);
  if (next === current) return;
  if (options?.touch !== false) next = { ...next, updatedAt: Date.now() };
  remember(current, options?.coalesceKey);
  replace(resumes().map((resume) => (resume.id === id ? next : resume)), id);
}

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

export function forgetHistory(id: string): void {
  histories.delete(id);
  stepsChanged();
}
