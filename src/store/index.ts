// The app's state lives in three modules, each with what it keeps and how it
// changes: the resumes (`./library`), what the window shows (`./session`)
// and the user's choices (`./settings`). This is the one start-up that reads
// all of them from the device before the first screen shows.
import { signal } from "nsh";
import { installTranslations } from "../i18n";
import { settleFonts } from "../layout/measure";
import { loadLibrary, findResume } from "./library";
import { loadSession, restoreSession } from "./session";
import { loadSettings } from "./settings";

const ready = signal(false);

/** Whether the app's state was read and the screens can show it (tracked where it is read). */
export const appReady = () => ready();

/** Reads the user's resumes, session and choices. Call once, before mounting. */
export async function startApp(): Promise<void> {
  installTranslations();
  await loadSettings();
  const [, session] = await Promise.all([loadLibrary(), loadSession()]);
  restoreSession(session, (id) => findResume(id) !== undefined);
  ready.set(true);
  // The app's own font loads a moment after it starts in a browser; pages laid
  // out before that are laid out again when it is there.
  void settleFonts();
}
