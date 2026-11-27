// What the window shows: which resumes are open as tabs, and which of them
// (or the library) is in front. Kept on the device, so the app reopens where
// the user left off.
import { Storage, signal } from "nsh";

const KEY = "merit.session.v1";
const SAVE_DELAY = 200;

const openIds = signal<string[]>([]);
const activeId = signal<string | null>(null);
let timer: number | undefined;

/** The resumes open as tabs, in the order of the tabs (tracked where it is read). */
export const openTabs = () => openIds();
/** The resume in front, or `null` for the library (tracked where it is read). */
export const activeResumeId = () => activeId();

function persist() {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    void Storage.setItem(KEY, JSON.stringify({ open: openIds(), active: activeId() })).catch(() => undefined);
  }, SAVE_DELAY);
}

/** Reads the session back; tabs whose resume is gone are dropped once the library is read. */
export async function loadSession(): Promise<{ open: string[]; active: string | null }> {
  const raw = await Storage.getItem(KEY).catch(() => null);
  let session = { open: [] as string[], active: null as string | null };
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw) as { open?: unknown; active?: unknown };
      session = {
        open: Array.isArray(parsed.open) ? parsed.open.filter((id): id is string => typeof id === "string") : [],
        active: typeof parsed.active === "string" ? parsed.active : null,
      };
    } catch {
      // No session to restore.
    }
  }
  return session;
}

/** Restores the session, keeping only the resumes the library still has. */
export function restoreSession(session: { open: string[]; active: string | null }, existing: (id: string) => boolean): void {
  const open = session.open.filter(existing);
  openIds.set(open);
  activeId.set(session.active !== null && existing(session.active) ? session.active : null);
}

/** Shows a resume, opening its tab if it is not open. */
export function openResume(id: string): void {
  if (!openIds().includes(id)) openIds.set([...openIds(), id]);
  activeId.set(id);
  persist();
}

/** Closes a resume's tab. The tab in front changes only if it was that one. */
export function closeResume(id: string): void {
  const open = openIds();
  const at = open.indexOf(id);
  if (at === -1) return;
  const next = open.filter((other) => other !== id);
  openIds.set(next);
  if (activeId() === id) activeId.set(next[Math.min(at, next.length - 1)] ?? null);
  persist();
}

/** Shows the library, with its list of resumes. */
export function goToLibrary(): void {
  activeId.set(null);
  persist();
}
