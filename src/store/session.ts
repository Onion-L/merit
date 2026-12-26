import { Storage, signal } from "nsh";

const KEY = "merit.session.v1";
const SAVE_DELAY = 200;

const openIds = signal<string[]>([]);
const activeId = signal<string | null>(null);
let timer: number | undefined;

export const openTabs = () => openIds();
export const activeResumeId = () => activeId();

function persist() {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    void Storage.setItem(KEY, JSON.stringify({ open: openIds(), active: activeId() })).catch(() => undefined);
  }, SAVE_DELAY);
}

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
    }
  }
  return session;
}

export function restoreSession(session: { open: string[]; active: string | null }, existing: (id: string) => boolean): void {
  const open = session.open.filter(existing);
  openIds.set(open);
  activeId.set(session.active !== null && existing(session.active) ? session.active : null);
}

export function openResume(id: string): void {
  if (!openIds().includes(id)) openIds.set([...openIds(), id]);
  activeId.set(id);
  persist();
}

export function closeResume(id: string): void {
  const open = openIds();
  const at = open.indexOf(id);
  if (at === -1) return;
  const next = open.filter((other) => other !== id);
  openIds.set(next);
  if (activeId() === id) activeId.set(next[Math.min(at, next.length - 1)] ?? null);
  persist();
}

export function goToLibrary(): void {
  activeId.set(null);
  persist();
}
